"""Chat AI: the three characters 陈老师 / 小卷 / 小迷. Owned by Teammate 2 (backend-chat). See api-contract.md."""
import re
from typing import List

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

import ai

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
    phase: str = ""
    topic: str = ""
    playerName: str = "同学"
    messages: List[ChatMessage] = []
    weakPoints: List[str] = []


SYSTEM_PROMPT = """You are the AI study-room engine of "抱佛脚自习室" (Last-Minute Study Room), an app for students cramming for an exam in a few hours.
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
    prompt = SYSTEM_PROMPT.format(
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
# version instead of a bare "that's wrong".
MISCONCEPTION_FIX = {
    "Inorder traversal order": "中序（inorder）是 左 → 根 → 右，根在中间那一步，不是最先。",
    "Preorder traversal order": "前序（preorder）是 根 → 左 → 右，根排在最前，不是先左子树。",
    "Stack is LIFO, not FIFO": "栈（stack）是后进先出：最后放进去的最先出来。",
    "Queue is FIFO, not LIFO": "队列（queue）是先进先出：先排队的先被服务。",
    "Binary search needs a sorted array": "二分查找要求数组先有序，不然砍掉一半可能把答案砍没了。",
    "Recursion needs a base case": "递归一定要有终止条件（base case），不然会一直往下调用。",
}

# Real intuition for common "why" questions, so a why-question never gets a
# vague or circular answer. Each entry: (keywords, real explanation).
WHY_ANSWERS = [
    (("inorder", "in-order", "中序"),
     "中序定义为 左 → 根 → 右，在二叉搜索树上这样读刚好输出从小到大。像 1←2→3 三个节点：先到 1、回 2、再到 3，读出来就是 1、2、3。"),
    (("preorder", "pre-order", "前序"),
     "根 → 左 → 右 是先序的定义：先记根，再往下走。所以它能把整棵树从上到下一层层写下来，重建树时特别顺手。"),
    (("postorder", "post-order", "后序"),
     "左 → 右 → 根 是后序的定义：孩子先处理完，最后才轮到爸爸。所以删掉整棵树、或算表达式时都用它。"),
    (("stack", "栈"),
     "栈是后进先出，像叠盘子——最后放上去的那只，一定最先被拿走。"),
    (("queue", "队列"),
     "队列是先进先出，像排队买奶茶——先到的先被服务，谁也别想插队。"),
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


def _offline_replies(req: ChatRequest) -> list:
    player = req.playerName or "同学"
    topic = req.topic or "今天的内容"
    weak = req.weakPoints[0] if req.weakPoints else topic
    last = _last_student_text(req)
    upper = last.upper()

    if req.phase == "break":
        if _has_any(last, TIRED_MARKERS):
            return [_reply("陈老师", f"那就先把书合上，{player}。趴一会儿、喝口水都行，课间本来就不该学习，回来我们再继续。")]
        return [
            _reply("小迷", "下课啦～ 我要冲小卖部买瓶水，你要带一杯吗？"),
            _reply("陈老师", "课间别看题了，站起来走两步，眼睛看看远处，回来效率反而更高。"),
        ]

    if req.phase == "review":
        if not req.weakPoints:
            return [_reply("小卷", f"没有记录的弱点了？那我随机抽查「{topic}」——你先用自己的话说一遍 😏")]
        return [
            _reply("小卷", f"考前复习开始～ 第一个弱点：「{weak}」。你先用自己的话讲一遍？"),
            _reply("小迷", f"这个我也老记混 😵 {player} 讲给我听听呗！"),
        ]

    # phase == class
    if upper.startswith(CLASS_START):
        return [
            _reply("陈老师", f"上课啦～ 这节课我们只搞定「{topic}」这一个点，别贪多，先抓重点。"),
            _reply("小卷", f"{player}，先热身：用一句话说说「{topic}」是什么？答对了下一题更难哦 😏"),
        ]

    if _has_any(last, TIRED_MARKERS):
        hours = _exam_hours(last)
        when = f"还剩 {hours} 小时" if hours else "时间不多了"
        step = ("我们不刷整套题，就只挑一道最像真题的，弄懂一道算一道。"
                if _has_any(last, KNOWS_NOTHING_MARKERS)
                else "我们一小步一小步来，你能学多少算多少。")
        return [
            _reply("陈老师", f"{player}，{when}，先别急着说「什么都不会」——会一点也是会。{step}"),
            _reply("小迷", "我陪你！你喝口水，我来当学生，你讲给我听，正好复习 😌"),
        ]

    misconception = _detect_misconception(last)
    if misconception:
        fix = MISCONCEPTION_FIX.get(misconception, f"「{topic}」这里顺序要再捋一遍。")
        return [
            _reply("陈老师", f"差一点点 🙂 {fix}把这句记住，后面就顺了。"),
            _reply("小迷", f"哦——原来是这样，我刚才也记反了 😵 那{player}，你再用一句话教教我？"),
        ]

    if _has_any(last, CONFUSED_MARKERS):
        return [
            _reply("小迷", f"{player} 你先用大白话讲给我听嘛，我脑子转得慢，一句话就行 😭"),
            _reply("陈老师", f"卡住很正常，{player}。我们把「{topic}」拆成两小步，先迈第一步：它的关键是什么？"),
        ]

    if last.endswith("?") or last.endswith("？") or _has_any(last, ("why", "为什么", "怎么")):
        answer = _why_answer(last)
        if answer:
            return [
                _reply("陈老师", f"{player} 问到点子上了。{answer}"),
                _reply("小迷", "等等我复述一遍……是不是因为左子树里的数都比根小，所以先走左边读出来才是有序的？"),
            ]
        return [_reply("陈老师", f"好问题。你想问的是它的「定义」，还是「为什么这么定义有用」？说具体一点，我讲得更准。")]

    return [
        _reply("陈老师", f"不错，继续。你刚说的和「{topic}」对上了吗？试着用一句话总结，我来帮你补漏。"),
        _reply("小卷", f"那我加难度咯：换个说法再讲讲「{topic}」，讲得出来才算真会了 😏"),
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
