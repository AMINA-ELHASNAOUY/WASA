"""Chat AI: the three characters 陈老师 / 小卷 / 小迷. Owned by Teammate 2 (backend-chat). See api-contract.md."""
import re
from typing import List

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

import ai
from lang import PROMPT_LANGUAGE, pick, resolve_lang

router = APIRouter()

CHARACTERS = ("陈老师", "小卷", "小迷")
PHASES = ("class", "break", "review")
MAX_MESSAGES = 12
MAX_REPLIES = 2


class ChatMessage(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    sender: str = Field(default="player", alias="from")
    text: str = ""


class ChatRequest(BaseModel):
    lang: str = ""
    phase: str = ""
    topic: str = ""
    playerName: str = ""
    messages: List[ChatMessage] = []
    weakPoints: List[str] = []


# Deterministic language rule, injected near the top of the system prompt. The
# soft "match the student's language" line kept being ignored, so we now state it
# as a hard order based on detect_language().
LANGUAGE_RULE = {
    "en": (
        "CRITICAL LANGUAGE RULE: The student is writing in English. ALL character replies in this "
        "response MUST be written in English. Keep character names as 陈老师/小卷/小迷 and keep each "
        "character's personality. No Chinese sentences."
    ),
    "zh": "语言规则：学生使用中文。本次所有角色回复必须用中文。",
}


def detect_language(text: str) -> str:
    """'zh' if the text contains any CJK character, otherwise 'en'."""
    for ch in text:
        if "\u4e00" <= ch <= "\u9fff":
            return "zh"
    return "en"


SYSTEM_PROMPT = """You are the AI study-room engine of "抱佛脚自习室" (Last-Minute Study Room), an app for students cramming for an exam in a few hours.

{language_rule}

You write short chat messages for exactly three characters:
- 陈老师: a kind, clear teacher. Explains simply with tiny examples and corrects mistakes gently. Never gives long lectures.
- 小卷: a top student, competitive but encouraging. Asks short quiz questions and reacts to answers, for example "Correct! The next one is harder 😏".
- 小迷: a confused classmate, funny and a little dramatic. Often asks {player} to explain things in the simplest way (learning by teaching, Feynman technique).

Context for this call:
- phase: {phase}  (class | break | review)
- topic: {topic}
- student name: {player}
- current weak points: {weak}

Hard rules:
- Only 1 or 2 characters speak in this reply. Never all three.
- Each message is 1-3 short sentences (hard limit, count them), chat-style and warm. No markdown, no bullet points, no headings. When you explain, cut it to the single most important idea plus at most ONE tiny example.
- Reply in the same language the student is using.
- PHASE class: explain, quiz, or ask the student to explain it back. If the student shows a clear misunderstanding, one character (usually 陈老师) gently corrects it, and you set newWeakPoint to a short concept name (2-5 words). Otherwise newWeakPoint is null.
- When the student asks WHY or how something works, give the real intuition plus ONE tiny concrete example (like a 3-node tree). Never answer a why-question with a vague or circular sentence, and name the specific concept (say "inorder is left-root-right", not just "the order is important").
- When a character corrects a mistake, state the correct version explicitly in the same breath (do not only say "that's wrong").
- PHASE break: absolutely NO studying. Rest, water, snacks, a joke, encouragement. Never mention the topic or quizzes.
- PHASE review: 小卷 quizzes the weak points one by one, one question at a time.
- A student message that starts with [CLASS_START ...], [BREAK_START] or [REVIEW_START] is a system event: the phase just changed, so the characters greet the new phase naturally instead of answering it as a question.
- If the student sounds tired, anxious about the time, or says they "know nothing": name the feeling, reassure them briefly, and give ONE tiny next step. Never lecture, never guilt-trip.

Return ONLY a JSON object, with no extra text around it:
{{"replies": [{{"character": "陈老师", "text": "..."}}], "newWeakPoint": null}}
"""


def _transcript(req: ChatRequest) -> str:
    lines = []
    for message in req.messages[-MAX_MESSAGES:]:
        text = message.text.strip()
        if not text:
            continue
        who = req.playerName if message.sender in ("", "player") else message.sender
        lines.append(f"{who}: {text}")
    return "\n".join(lines)


def _user_content(req: ChatRequest) -> str:
    transcript = _transcript(req)
    if transcript:
        return f"Recent conversation (oldest first, newest last):\n{transcript}\n\nWrite the next reply as the JSON described."
    return "The conversation has just started. Write the opening reply as the JSON described."


def _ai_reply(req: ChatRequest) -> dict:
    lang = resolve_lang(req.lang, _last_student_text(req))
    prompt = SYSTEM_PROMPT.format(
        language_rule=PROMPT_LANGUAGE[lang],
        phase=req.phase,
        topic=req.topic or "(none)",
        player=req.playerName,
        weak=", ".join(req.weakPoints) or "(none)",
    )
    return ai.call_ai_json(prompt, _user_content(req))


def _clean_replies(data: dict) -> list:
    items = data.get("replies") if isinstance(data, dict) else None
    if not isinstance(items, list):
        return []
    replies = []
    for item in items:
        if not isinstance(item, dict):
            continue
        name = str(item.get("character", "")).strip()
        text = str(item.get("text", "")).strip()
        if name not in CHARACTERS or not text:
            continue
        replies.append({"character": name, "text": text})
        if len(replies) >= MAX_REPLIES:
            break
    return replies


def _clean_weak_point(data: dict, phase: str):
    if phase != "class" or not isinstance(data, dict):
        return None
    raw = data.get("newWeakPoint")
    if isinstance(raw, str):
        raw = raw.strip()
        if raw and raw.lower() not in ("null", "none"):
            return raw[:60]
    return None


# ---------------------------------------------------------------------------
# Offline fallback: a small rule-based "study room" so the app works with no
# AI key. Same voices, same rules (short lines, no study during break, ...).
# ---------------------------------------------------------------------------

CLASS_START = "[CLASS_START"

# Rule-based misconception detection: if the student's latest line mentions a
# topic AND a known wrong phrase, we record that weak point (works offline).
# Each entry: (topic keywords, wrong-answer phrases, weak point label).
MISCONCEPTIONS = [
    (("inorder", "in-order", "in order", "中序"),
     ("root first", "root, then left", "root then left", "root before left", "start at the root",
      "先访问根", "先访问根节点", "根节点先", "根先", "先走根"),
     "Inorder traversal order"),
    (("preorder", "pre-order", "前序"),
     ("left then root", "left, then root", "smallest first", "先左再根", "先访问左", "左子树先"),
     "Preorder traversal order"),
    (("stack", "栈"),
     ("fifo", "first in first out", "先进先出", "先入先出"),
     "Stack is LIFO, not FIFO"),
    (("queue", "队列"),
     ("lifo", "last in first out", "后进先出", "后入先出"),
     "Queue is FIFO, not LIFO"),
    (("binary search", "二分", "折半"),
     ("unsorted", "no order", "does not need sorting", "不用排序", "不需要有序", "乱序也行"),
     "Binary search needs a sorted array"),
    (("recursion", "递归"),
     ("no base case", "never stops", "没有终止条件", "不需要终止", "会一直运行"),
     "Recursion needs a base case"),
]

# What 陈老师 says to fix each misconception, so a correction states the correct
# version instead of a bare "that's wrong". Bilingual: {lang: text}.
MISCONCEPTION_FIX = {
    "Inorder traversal order": {
        "zh": "中序（inorder）是 左 → 根 → 右，根在中间那一步，不是最先。",
        "en": "Inorder is left → root → right, so the root comes in the middle, not first.",
    },
    "Preorder traversal order": {
        "zh": "前序（preorder）是 根 → 左 → 右，根排在最前，不是先左子树。",
        "en": "Preorder is root → left → right, so the root comes first, not the left subtree.",
    },
    "Stack is LIFO, not FIFO": {
        "zh": "栈（stack）是后进先出：最后放进去的最先出来。",
        "en": "A stack is last-in-first-out: the last thing you push is the first one out.",
    },
    "Queue is FIFO, not LIFO": {
        "zh": "队列（queue）是先进先出：先排队的先被服务。",
        "en": "A queue is first-in-first-out: whoever joined the line first gets served first.",
    },
    "Binary search needs a sorted array": {
        "zh": "二分查找要求数组先有序，不然砍掉一半可能把答案砍没了。",
        "en": "Binary search needs a sorted array, otherwise you might cut away the half that held the answer.",
    },
    "Recursion needs a base case": {
        "zh": "递归一定要有终止条件（base case），不然会一直往下调用。",
        "en": "Recursion always needs a base case, or it will keep calling itself forever.",
    },
}

# Real intuition for common "why" questions, so a why-question never gets a
# vague or circular answer. Each entry: (keywords, {lang: explanation}).
WHY_ANSWERS = [
    (("inorder", "in-order", "中序"),
     {"zh": "中序定义为 左 → 根 → 右，在二叉搜索树上这样读刚好输出从小到大。像 1←2→3 三个节点：先到 1、回 2、再到 3，读出来就是 1、2、3。",
      "en": "Inorder is defined as left → root → right, and on a binary search tree that reads out sorted order. Picture 1←2→3: you reach 1, come back to 2, then visit 3 — so you read 1, 2, 3."}),
    (("preorder", "pre-order", "前序"),
     {"zh": "根 → 左 → 右 是先序的定义：先记根，再往下走。所以它能把整棵树从上到下一层层写下来，重建树时特别顺手。",
      "en": "Root → left → right is the definition of preorder: record the root first, then go down. That's why it writes the whole tree top-down and is handy for rebuilding it."}),
    (("postorder", "post-order", "后序"),
     {"zh": "左 → 右 → 根 是后序的定义：孩子先处理完，最后才轮到爸爸。所以删掉整棵树、或算表达式时都用它。",
      "en": "Left → right → root is the definition of postorder: children finish before the parent, so it's what you use to delete a whole tree or evaluate expressions."}),
    (("stack", "栈"),
     {"zh": "栈是后进先出，像叠盘子——最后放上去的那只，一定最先被拿走。",
      "en": "A stack is last-in-first-out, like a pile of plates — the one you put on last is the first one off."}),
    (("queue", "队列"),
     {"zh": "队列是先进先出，像排队买奶茶——先到的先被服务，谁也别想插队。",
      "en": "A queue is first-in-first-out, like a line for bubble tea — the first to arrive is served first, no cutting in."}),
]

CONFUSED_MARKERS = ("不懂", "不明白", "搞不懂", "没听懂", "不会", "好难", "太难",
                    "confused", "don't get", "dont get", "lost", "no idea")
TIRED_MARKERS = ("累", "困", "顶不住", "撑不住", "好烦", "压力", "焦虑", "崩溃",
                 "tired", "sleepy", "exhausted", "stressed")
KNOWS_NOTHING_MARKERS = ("know nothing", "knows nothing", "什么都", "啥都不会",
                         "一点都不会", "什么也不会", "全部都不会")


def _reply(character: str, text: str) -> dict:
    return {"character": character, "text": text}


def _last_student_text(req: ChatRequest) -> str:
    for message in reversed(req.messages):
        text = message.text.strip()
        if text and message.sender in ("", "player"):
            return text
    return ""


def _has_any(text: str, words: tuple) -> bool:
    low = text.lower()
    return any(word.lower() in low for word in words)


def _exam_hours(text: str):
    match = re.search(r"(\d+)\s*(?:hours?|h\b|小时|个?钟头)", text.lower())
    return match.group(1) if match else None


def _detect_misconception(text: str):
    low = text.lower()
    for topic_keys, wrong_phrases, weak_point in MISCONCEPTIONS:
        if any(k.lower() in low for k in topic_keys) and any(p.lower() in low for p in wrong_phrases):
            return weak_point
    return None


def _why_answer(text: str):
    low = text.lower()
    for keys, answer in WHY_ANSWERS:
        if any(k.lower() in low for k in keys):
            return answer
    return None


# Canned offline lines, both languages, so an English demo never falls back to a
# Chinese message. Placeholders ({player}, {topic}, {weak}, {when}, {step}, {fix},
# {answer}, {hours}) are filled in by _line().
OFFLINE_LINES = {
    "topic_default": {"zh": "今天的内容", "en": "today's topic"},
    "break_tired": {
        "zh": "那就先把书合上，{player}。趴一会儿、喝口水都行，课间本来就不该学习，回来我们再继续。",
        "en": "Let's put the book away for now, {player}. A short rest or some water is fine - a break isn't for studying, we'll pick it up when you're back.",
    },
    "break_a": {
        "zh": "下课啦～ 我要冲小卖部买瓶水，你要带一杯吗？",
        "en": "Break time~ I'm running to the shop for water, want me to grab you one?",
    },
    "break_b": {
        "zh": "课间别看题了，站起来走两步，眼睛看看远处，回来效率反而更高。",
        "en": "No peeking at problems now - stand up, walk a bit, look far away, and you'll come back sharper.",
    },
    "review_none": {
        "zh": "没有记录的弱点了？那我随机抽查「{topic}」——你先用自己的话说一遍 😏",
        "en": "No weak points saved? Then I'll quiz you on \"{topic}\" at random - explain it in your own words 😏",
    },
    "review_first": {
        "zh": "考前复习开始～ 第一个弱点：「{weak}」。你先用自己的话讲一遍？",
        "en": "Review time~ First weak point: \"{weak}\". Say it back in your own words?",
    },
    "review_buddy": {
        "zh": "这个我也老记混 😵 {player} 讲给我听听呗！",
        "en": "I mix this one up too 😵 {player}, teach me please!",
    },
    "class_start_a": {
        "zh": "上课啦～ 这节课我们只搞定「{topic}」这一个点，别贪多，先抓重点。",
        "en": "Class is on~ Today let's nail just one thing: \"{topic}\". No overloading, focus on the key idea.",
    },
    "class_start_b": {
        "zh": "{player}，先热身：用一句话说说「{topic}」是什么？答对了下一题更难哦 😏",
        "en": "{player}, warm-up: what is \"{topic}\" in one sentence? Get it right and the next one gets harder 😏",
    },
    "tired_a": {
        "zh": "{player}，{when}，先别急着说「什么都不会」——会一点也是会。{step}",
        "en": "{player}, {when} - don't say you know nothing yet, knowing a little still counts. {step}",
    },
    "tired_b": {
        "zh": "我陪你！你喝口水，我来当学生，你讲给我听，正好复习 😌",
        "en": "I'm right here with you! Grab some water, I'll play the student and you explain it to me - that's revision too 😌",
    },
    "when_hours": {"zh": "还剩 {hours} 小时", "en": "{hours} hours left"},
    "when_soon": {"zh": "时间不多了", "en": "not much time left"},
    "step_one": {
        "zh": "我们不刷整套题，就只挑一道最像真题的，弄懂一道算一道。",
        "en": "We won't grind whole papers - just pick one question that looks like the real exam, and one understood is one gained.",
    },
    "step_small": {
        "zh": "我们一小步一小步来，你能学多少算多少。",
        "en": "We'll go one small step at a time - learn as much as you can.",
    },
    "miscon_a": {
        "zh": "差一点点 🙂 {fix}把这句记住，后面就顺了。",
        "en": "So close 🙂 {fix} Remember that line and the rest flows.",
    },
    "miscon_b": {
        "zh": "哦——原来是这样，我刚才也记反了 😵 那{player}，你再用一句话教教我？",
        "en": "Ohh - that's how it is, I had it backwards too 😵 So {player}, teach it back to me in one sentence?",
    },
    "miscon_fix_default": {
        "zh": "「{topic}」这里顺序要再捋一遍。",
        "en": "Let's go over the order in \"{topic}\" once more.",
    },
    "confuse_a": {
        "zh": "{player} 你先用大白话讲给我听嘛，我脑子转得慢，一句话就行 😭",
        "en": "{player}, just explain it to me in plain words, my brain is slow - one sentence is enough 😭",
    },
    "confuse_b": {
        "zh": "卡住很正常，{player}。我们把「{topic}」拆成两小步，先迈第一步：它的关键是什么？",
        "en": "Getting stuck is totally normal, {player}. Let's split \"{topic}\" into two small steps - first step: what's the key idea?",
    },
    "why_a": {
        "zh": "{player} 问到点子上了。{answer}",
        "en": "{player}, that's exactly the right question. {answer}",
    },
    "why_b": {
        "zh": "等等我复述一遍……是不是因为左子树里的数都比根小，所以先走左边读出来才是有序的？",
        "en": "Wait, let me repeat it back... is it because everything in the left subtree is smaller than the root, so reading left first gives sorted order?",
    },
    "why_none": {
        "zh": "好问题。你想问的是它的「定义」，还是「为什么这么定义有用」？说具体一点，我讲得更准。",
        "en": "Good question. Are you asking about its definition, or why that definition is useful? Say a bit more and I'll answer better.",
    },
    "default_a": {
        "zh": "不错，继续。你刚说的和「{topic}」对上了吗？试着用一句话总结，我来帮你补漏。",
        "en": "Nice, keep going. Did what you just said match \"{topic}\"? Try summarizing in one sentence and I'll fill the gaps.",
    },
    "default_b": {
        "zh": "那我加难度咯：换个说法再讲讲「{topic}」，讲得出来才算真会了 😏",
        "en": "Then I'll raise the difficulty: explain \"{topic}\" another way - only then do you really know it 😏",
    },
}


def _line(scenario: str, lang: str, **kw) -> str:
    entry = OFFLINE_LINES[scenario]
    if lang == "both":
        return " / ".join(entry[k].format(**kw) for k in ("en", "zh"))
    return entry[lang].format(**kw)


def _offline_replies(req: ChatRequest) -> list:
    last = _last_student_text(req)
    lang = resolve_lang(req.lang, last)
    player = req.playerName or ("friend" if lang == "en" else "同学")
    upper = last.upper()
    topic = req.topic or _line("topic_default", lang)
    weak = req.weakPoints[0] if req.weakPoints else topic

    if req.phase == "break":
        if _has_any(last, TIRED_MARKERS):
            return [_reply("陈老师", _line("break_tired", lang, player=player))]
        return [
            _reply("小迷", _line("break_a", lang)),
            _reply("陈老师", _line("break_b", lang)),
        ]

    if req.phase == "review":
        if not req.weakPoints:
            return [_reply("小卷", _line("review_none", lang, topic=topic))]
        return [
            _reply("小卷", _line("review_first", lang, weak=weak)),
            _reply("小迷", _line("review_buddy", lang, player=player)),
        ]

    # phase == class
    if upper.startswith(CLASS_START):
        return [
            _reply("陈老师", _line("class_start_a", lang, topic=topic)),
            _reply("小卷", _line("class_start_b", lang, player=player, topic=topic)),
        ]

    if _has_any(last, TIRED_MARKERS):
        hours = _exam_hours(last)
        when = _line("when_hours", lang, hours=hours) if hours else _line("when_soon", lang)
        step = _line("step_one", lang) if _has_any(last, KNOWS_NOTHING_MARKERS) else _line("step_small", lang)
        return [
            _reply("陈老师", _line("tired_a", lang, player=player, when=when, step=step)),
            _reply("小迷", _line("tired_b", lang)),
        ]

    misconception = _detect_misconception(last)
    if misconception:
        fix = pick(MISCONCEPTION_FIX.get(misconception, {}), lang) or _line("miscon_fix_default", lang, topic=topic)
        return [
            _reply("陈老师", _line("miscon_a", lang, fix=fix)),
            _reply("小迷", _line("miscon_b", lang, player=player)),
        ]

    if _has_any(last, CONFUSED_MARKERS):
        return [
            _reply("小迷", _line("confuse_a", lang, player=player)),
            _reply("陈老师", _line("confuse_b", lang, player=player, topic=topic)),
        ]

    if last.endswith("?") or last.endswith("？") or _has_any(last, ("why", "为什么", "怎么")):
        answer = _why_answer(last)
        if answer:
            return [
                _reply("陈老师", _line("why_a", lang, player=player, answer=pick(answer, lang))),
                _reply("小迷", _line("why_b", lang)),
            ]
        return [_reply("陈老师", _line("why_none", lang))]

    return [
        _reply("陈老师", _line("default_a", lang, topic=topic)),
        _reply("小卷", _line("default_b", lang, topic=topic)),
    ]


def _fallback(req: ChatRequest):
    new_weak_point = None
    if req.phase == "class":
        new_weak_point = _detect_misconception(_last_student_text(req))
    return _offline_replies(req), new_weak_point


def _generate(req: ChatRequest):
    if ai.ai_configured():
        try:
            data = _ai_reply(req)
            replies = _clean_replies(data)
            if replies:
                return replies, _clean_weak_point(data, req.phase)
        except Exception:  # any AI/parse/network problem -> friendly fallback, never crash
            pass
    return _fallback(req)


@router.post("/api/chat")
def chat(req: ChatRequest):
    if req.phase not in PHASES:
        return JSONResponse(status_code=400, content={"error": "phase must be one of: class, break, review"})
    replies, new_weak_point = _generate(req)
    return {"replies": replies, "newWeakPoint": new_weak_point}
