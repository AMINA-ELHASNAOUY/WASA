"""End-of-session report card from 陈老师. Owned by Teammate 2 (backend-chat). See api-contract.md."""
from typing import List

from fastapi import APIRouter
from pydantic import BaseModel

import ai
from lang import PROMPT_LANGUAGE, pick, resolve_lang

router = APIRouter()

MAX_TIPS = 3
FALLBACK_GRADE = "B+"


class ReportRequest(BaseModel):
    lang: str = ""
    playerName: str = ""
    subject: str = ""
    topicsDone: List[str] = []
    weakPoints: List[str] = []


# Same idea as chat.py: the report request has no student message, so the model
# can't infer the language. We detect it from the text we do have (subject +
# topicsDone + weakPoints) and inject a hard rule near the top of the prompt.
LANGUAGE_RULE = {
    "en": "CRITICAL: Write the entire report card in English.",
    "zh": "语言规则：整张成绩单必须用中文。",
}


def detect_language(text: str) -> str:
    """'zh' if the text contains any CJK character, otherwise 'en'."""
    for ch in text:
        if "\u4e00" <= ch <= "\u9fff":
            return "zh"
    return "en"


def _language_source(req: ReportRequest) -> str:
    """subject + topicsDone + weakPoints joined together, used to detect the language."""
    return " ".join([req.subject, *req.topicsDone, *req.weakPoints])


SYSTEM_PROMPT = """You are 陈老师, the kind teacher of "抱佛脚自习室" (Last-Minute Study Room). A student just finished a last-minute cram session and you write their report card.

{language_rule}

Context:
- student: {player}
- subject: {subject}
- topics finished: {topics}
- remaining weak points: {weak}

Write in the same language the student used. Be encouraging and a little fun. Follow these rules exactly:
- "grade": one short, generous but believable grade with a +/- (for example "A-", "B+"). Never below "B-".
- "summary": exactly 2 short sentences about how the session went.
- "teacherMessage": a warm 1-2 sentence personal note. Remind them to rest and that they are more ready than they think.
- "tips": 2 or 3 very short last-minute tips that directly target the weak points.
- Address the student as "you". Do not use gendered pronouns (he, she, him, her).

Return ONLY a JSON object, with no extra text around it:
{{"grade": "A-", "summary": "...", "teacherMessage": "...", "tips": ["...", "..."]}}
"""


def _user_content(req: ReportRequest) -> str:
    return "Write the report card as the JSON described."


def _ai_reply(req: ReportRequest) -> dict:
    lang = resolve_lang(req.lang, _language_source(req))
    prompt = SYSTEM_PROMPT.format(
        language_rule=PROMPT_LANGUAGE[lang],
        player=req.playerName,
        subject=req.subject or "(none)",
        topics=", ".join(req.topicsDone) or "(none)",
        weak=", ".join(req.weakPoints) or "(none)",
    )
    return ai.call_ai_json(prompt, _user_content(req))


def _clean_report(data: dict):
    if not isinstance(data, dict):
        return None
    # A grade is one letter grade. If the model repeats it for both languages ("B+ / B+"), keep one.
    grade = str(data.get("grade", "")).strip().split(" / ")[0].strip()
    summary = str(data.get("summary", "")).strip()
    teacher_message = str(data.get("teacherMessage", "")).strip()
    if not grade or not summary or not teacher_message:
        return None
    tips = []
    raw_tips = data.get("tips")
    if isinstance(raw_tips, list):
        for tip in raw_tips:
            if isinstance(tip, str) and tip.strip():
                tips.append(tip.strip())
            if len(tips) >= MAX_TIPS:
                break
    if not tips:
        return None
    return {"grade": grade, "summary": summary, "teacherMessage": teacher_message, "tips": tips}


# Canned offline report lines, both languages, chosen by detect_language() so an
# English demo never gets a Chinese report card.
FALLBACK_LINES = {
    "summary_done": {
        "zh": "{player}今天稳扎稳打，把 {count} 个知识点都过了一遍，节奏很稳。",
        "en": "{player}, you worked steadily today and got through {count} topics at a solid pace.",
    },
    "summary_none": {
        "zh": "{player}今天能坐下来复习，本身就已经赢了一半。",
        "en": "{player}, just sitting down to revise today already puts you ahead of the game.",
    },
    "teacher": {
        "zh": "先去喝口水、眯一会儿吧，{player}，你比自己以为的准备得更充分 🌙 考前扫一眼弱点就够啦。",
        "en": "Go grab some water and take a short rest, {player} - you're more prepared than you think 🌙 A quick glance at the weak spots before the exam is all you need.",
    },
    "tip_weak0": {
        "zh": "考前只看没底的地方，比如「{weak0}」，用一句话把它讲给自己听，讲得出就是会了。",
        "en": "Before the exam, review only the shaky spots, like \"{weak0}\" - explain it to yourself in one sentence; if you can, you know it.",
    },
    "tip_sleep": {
        "zh": "睡前把公式/规则快速过一遍，然后关灯睡觉，比熬夜刷题更有用。",
        "en": "Do a quick pass over the formulas/rules before bed, then lights out - that beats cramming all night.",
    },
    "tip_weak1": {
        "zh": "顺带把「{weak1}」也扫一眼，别留到考场上才慌。",
        "en": "Also give \"{weak1}\" a quick look so it doesn't catch you off guard in the exam.",
    },
    "tip_recap": {
        "zh": "把今天学的知识点各用一句话复述一遍，能讲出来才是真会了。",
        "en": "Recap each topic you studied today in one sentence - being able to say it means you really know it.",
    },
    "tip_sleep2": {
        "zh": "睡前扫一眼公式/规则，然后好好睡一觉。",
        "en": "Glance over the formulas/rules before bed, then get a good sleep.",
    },
}


def _fallback(req: ReportRequest) -> dict:
    """Offline report card: warm, tips point at the real weak points, in the detected language."""
    lang = resolve_lang(req.lang, _language_source(req))
    player = req.playerName or ("friend" if lang == "en" else "同学")
    weak = [w.strip() for w in req.weakPoints if w and w.strip()]
    done = [t.strip() for t in req.topicsDone if t and t.strip()]

    if done:
        summary = pick(FALLBACK_LINES["summary_done"], lang).format(player=player, count=len(done))
    else:
        summary = pick(FALLBACK_LINES["summary_none"], lang).format(player=player)
    teacher_message = pick(FALLBACK_LINES["teacher"], lang).format(player=player)

    if weak:
        tips = [
            pick(FALLBACK_LINES["tip_weak0"], lang).format(weak0=weak[0]),
            pick(FALLBACK_LINES["tip_sleep"], lang),
        ]
        if len(weak) > 1:
            tips.append(pick(FALLBACK_LINES["tip_weak1"], lang).format(weak1=weak[1]))
    else:
        tips = [
            pick(FALLBACK_LINES["tip_recap"], lang),
            pick(FALLBACK_LINES["tip_sleep2"], lang),
        ]

    return {"grade": FALLBACK_GRADE, "summary": summary, "teacherMessage": teacher_message, "tips": tips[:MAX_TIPS]}


def _generate(req: ReportRequest) -> dict:
    if ai.ai_configured():
        try:
            report = _clean_report(_ai_reply(req))
            if report:
                return report
        except Exception:  # any AI/parse/network problem -> friendly fallback, never crash
            pass
    return _fallback(req)


@router.post("/api/report")
def report(req: ReportRequest):
    return _generate(req)
