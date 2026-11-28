"""End-of-session report card from 陈老师. Owned by Teammate 2 (backend-chat). See api-contract.md."""
from typing import List

from fastapi import APIRouter
from pydantic import BaseModel

import ai

router = APIRouter()

MAX_TIPS = 3
FALLBACK_GRADE = "B+"


class ReportRequest(BaseModel):
    playerName: str = "同学"
    subject: str = ""
    topicsDone: List[str] = []
    weakPoints: List[str] = []


SYSTEM_PROMPT = """You are 陈老师, the kind teacher of "抱佛脚自习室" (Last-Minute Study Room). A student just finished a last-minute cram session and you write their report card.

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

Return ONLY a JSON object, with no extra text around it:
{{"grade": "A-", "summary": "...", "teacherMessage": "...", "tips": ["...", "..."]}}
"""


def _user_content(req: ReportRequest) -> str:
    return "Write the report card as the JSON described."


def _ai_reply(req: ReportRequest) -> dict:
    prompt = SYSTEM_PROMPT.format(
        player=req.playerName,
        subject=req.subject or "(none)",
        topics=", ".join(req.topicsDone) or "(none)",
        weak=", ".join(req.weakPoints) or "(none)",
    )
    return ai.call_ai_json(prompt, _user_content(req))


def _clean_report(data: dict):
    if not isinstance(data, dict):
        return None
    grade = str(data.get("grade", "")).strip()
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


def _fallback(req: ReportRequest) -> dict:
    """Offline report card: warm, and the tips point at the real weak points."""
    player = req.playerName or "同学"
    weak = [w.strip() for w in req.weakPoints if w and w.strip()]
    done = [t.strip() for t in req.topicsDone if t and t.strip()]

    if done:
        summary = f"{player}今天稳扎稳打，把 {len(done)} 个知识点都过了一遍，节奏很稳。"
    else:
        summary = f"{player}今天能坐下来复习，本身就已经赢了一半。"
    teacher_message = f"先去喝口水、眯一会儿吧，{player}，你比自己以为的准备得更充分 🌙 考前扫一眼弱点就够啦。"

    if weak:
        tips = [
            f"考前只看没底的地方，比如「{weak[0]}」，用一句话把它讲给自己听，讲得出就是会了。",
            "睡前把公式/规则快速过一遍，然后关灯睡觉，比熬夜刷题更有用。",
        ]
        if len(weak) > 1:
            tips.append(f"顺带把「{weak[1]}」也扫一眼，别留到考场上才慌。")
    else:
        tips = [
            "把今天学的知识点各用一句话复述一遍，能讲出来才是真会了。",
            "睡前扫一眼公式/规则，然后好好睡一觉。",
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
