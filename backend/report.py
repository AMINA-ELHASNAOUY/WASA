"""POST /api/report: the end-of-study report card (see api-contract.md)."""
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from ai import ai_configured, call_ai_json

router = APIRouter()

FALLBACK_REPORT = {
    "grade": "B+",
    "summary": "You covered the key topics and you know where to focus next.",
    "teacherMessage": "Rest well. You are more ready than you think.",
    "tips": ["Review your weak points once more.", "Get some sleep before the exam.", "Do one quick practice question."],
}

SYSTEM_PROMPT = (
    "You are 陈老师 writing a short end-of-study report card for {player_name} before their {subject} exam. "
    "Topics done: {topics_done}. Weak points: {weak_points}. "
    "Give a fun, encouraging grade (like A- or B+), a 2-sentence summary, a warm teacherMessage (1-2 sentences telling them to rest "
    "and that they are more ready than they think), and 2-3 short last-minute tips focused on the weak points. "
    "Address the student as 'you'. Do not use gendered pronouns (he, she, him, her). "
    "Reply in the student's language. "
    'Return ONLY JSON: {{"grade":"","summary":"","teacherMessage":"","tips":[]}}'
)


class ReportInputError(ValueError):
    pass


def validate_report_request(body) -> dict:
    if not isinstance(body, dict):
        raise ReportInputError("The request body must be a JSON object.")
    done = body.get("topicsDone") if isinstance(body.get("topicsDone"), list) else []
    weak = body.get("weakPoints") if isinstance(body.get("weakPoints"), list) else []
    return {
        "playerName": str(body.get("playerName") or "student").strip(),
        "subject": str(body.get("subject") or "").strip(),
        "topicsDone": [str(t) for t in done],
        "weakPoints": [str(w) for w in weak],
    }


def clean_report(raw) -> dict | None:
    if not isinstance(raw, dict):
        return None
    for key in ("grade", "summary", "teacherMessage"):
        if not isinstance(raw.get(key), str) or not raw[key].strip():
            return None
    tips = [t.strip() for t in raw.get("tips", []) if isinstance(t, str) and t.strip()][:3] if isinstance(raw.get("tips"), list) else []
    if not tips:
        return None
    return {"grade": raw["grade"].strip(), "summary": raw["summary"].strip(), "teacherMessage": raw["teacherMessage"].strip(), "tips": tips}


def make_report(data: dict) -> dict:
    if ai_configured():
        prompt = SYSTEM_PROMPT.format(
            player_name=data["playerName"],
            subject=data["subject"] or "your",
            topics_done=", ".join(data["topicsDone"]) or "none",
            weak_points=", ".join(data["weakPoints"]) or "none",
        )
        try:
            cleaned = clean_report(call_ai_json(prompt, "Write the report card."))
            if cleaned:
                return cleaned
        except Exception:
            pass
    return FALLBACK_REPORT


@router.post("/api/report")
async def post_report(request: Request):
    try:
        body = await request.json()
    except ValueError:
        return JSONResponse({"error": "Invalid JSON."}, status_code=400)
    try:
        data = validate_report_request(body)
    except ReportInputError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    return make_report(data)
