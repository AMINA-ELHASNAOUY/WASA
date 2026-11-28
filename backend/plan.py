"""POST /api/plan. The AI only sorts topics into must / quick / skip and writes the teacher note.
Python builds the timetable itself, so the times are always correct (see api-contract.md)."""
import json

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from lang import PROMPT_LANGUAGE, pick, resolve_lang
from ai import ai_configured, call_ai_json

router = APIRouter()

LEVELS = {"bad", "ok", "good"}
PERIOD_NAMES = ["第一节", "第二节", "第三节", "第四节", "第五节", "第六节", "第七节", "第八节", "第九节", "第十节"]
REVIEW_MINUTES = 15
FALLBACK_NOTE = {
    "en": "Start with what you're weakest at; it's okay not to learn everything.",
    "zh": "先把最不会的内容学好，来不及的可以先跳过。",
}

SYSTEM_PROMPT = (
    "You are 陈老师, a kind but realistic university teacher helping a student who has very little time before an exam. "
    "Given the subject, hours left and topics with self-ratings (bad/ok/good): "
    "- Put important topics the student is weak in into mustStudy (most important first). "
    "- Put half-known topics into quickReview. "
    "- Put topics that are low-value or impossible in the time into skip. Be honest: with little time, skipping is necessary. "
    "- Write teacherNote: 1-2 short, warm, honest sentences telling them what to focus on and that it's okay not to learn everything. "
    "Use the criteria you are given: a pass goal means focus on the core topics, a good or excellent goal means cover more, "
    "a focused style means fewer, deeper topics, a steady style means spread the time. "
    'Return ONLY JSON: {"mustStudy":[],"quickReview":[],"skip":[],"teacherNote":""}. Every topic must appear exactly once.'
)


# Topic names must come back exactly as they were sent (the check matches them), so the
# language rule only applies to the teacher note.
PLAN_LANGUAGE = {
    "en": PROMPT_LANGUAGE["en"],
    "zh": PROMPT_LANGUAGE["zh"],
    "both": ("Copy every topic name exactly as given, with no translation and nothing added. "
             "Write only teacherNote twice: first in English, then the same text in Chinese, joined with \" / \"."),
}


class PlanInputError(ValueError):
    pass


def validate_plan_request(body) -> dict:
    if not isinstance(body, dict):
        raise PlanInputError("The request body must be a JSON object.")
    hours = body.get("hoursLeft")
    if isinstance(hours, bool) or not isinstance(hours, (int, float)) or hours <= 0:
        raise PlanInputError("hoursLeft must be a number greater than 0.")
    topics = body.get("topics")
    if not isinstance(topics, list) or not topics:
        raise PlanInputError("Add at least one topic.")
    clean = []
    for topic in topics:
        name = topic.get("name") if isinstance(topic, dict) else None
        level = topic.get("level") if isinstance(topic, dict) else None
        if not isinstance(name, str) or not name.strip():
            raise PlanInputError("Each topic needs a name.")
        if level not in LEVELS:
            raise PlanInputError("Each topic level must be bad, ok or good.")
        clean.append({"name": name.strip(), "level": level})
    names = [t["name"] for t in clean]
    if len(set(names)) != len(names):
        raise PlanInputError("Topic names must be unique.")
    subject = body.get("subject") if isinstance(body.get("subject"), str) else ""
    lang = body.get("lang") if body.get("lang") in ("en", "zh", "both") else ""
    return {"subject": subject.strip(), "hoursLeft": float(hours), "topics": clean, "criteria": clean_criteria(body.get("criteria")), "lang": lang}


EXAM_TYPES = {"quiz", "midterm", "final", "other"}
GOALS = {"pass", "good", "excellent"}
STYLES = {"focused", "steady"}


def clean_criteria(raw) -> dict:
    """Optional course criteria the AI uses when it plans. Unknown values are dropped, never an error."""
    if not isinstance(raw, dict):
        return {}
    out = {}
    if raw.get("examType") in EXAM_TYPES:
        out["examType"] = raw["examType"]
    if raw.get("goal") in GOALS:
        out["goal"] = raw["goal"]
    if raw.get("style") in STYLES:
        out["style"] = raw["style"]
    if isinstance(raw.get("course"), str) and raw["course"].strip():
        out["course"] = raw["course"].strip()[:80]
    return out


def triage_fallback(topics: list) -> tuple:
    """Simple rule used when the AI is missing or fails: bad -> must, ok -> quick, good -> skip."""
    must = [t["name"] for t in topics if t["level"] == "bad"]
    quick = [t["name"] for t in topics if t["level"] == "ok"]
    skip = [t["name"] for t in topics if t["level"] == "good"]
    return must, quick, skip


def valid_triage(ai: dict | None, names: list) -> dict | None:
    """Accept the AI's triage only if every topic appears exactly once."""
    if not isinstance(ai, dict):
        return None
    buckets = [ai.get("mustStudy"), ai.get("quickReview"), ai.get("skip")]
    if not all(isinstance(b, list) and all(isinstance(x, str) for x in b) for b in buckets):
        return None
    if sorted(x for b in buckets for x in b) != sorted(names):
        return None
    note = ai.get("teacherNote") if isinstance(ai.get("teacherNote"), str) and ai.get("teacherNote").strip() else FALLBACK_NOTE["en"]
    return {"mustStudy": buckets[0], "quickReview": buckets[1], "skip": buckets[2], "teacherNote": note}


def period_name(n: int) -> str:
    return PERIOD_NAMES[n - 1] if n <= len(PERIOD_NAMES) else f"第{n}节"


def build_timetable(hours_left: float, must: list, quick: list) -> list:
    """Real school rhythm, built in Python:
    - classes of 25 min and breaks of 5 min when hours_left <= 4, otherwise 45 and 10
    - a 15-minute 大课间 after every 3rd class
    - must-study topics first, then quick review, then a second pass over must-study if time allows
    - 15 minutes reserved at the end for 考前复习, and nothing ever goes past the time left
    """
    class_len, break_len = (25, 5) if hours_left <= 4 else (45, 10)
    budget = round(hours_left * 60) - REVIEW_MINUTES
    queue = list(must) + list(quick) + list(must)
    entries, used, classes = [], 0, 0

    while queue and used + class_len <= budget:
        topic = queue.pop(0)
        classes += 1
        entries.append({"period": period_name(classes), "type": "class", "topic": topic, "minutes": class_len})
        used += class_len
        if classes % 3 == 0:
            brk = {"period": "大课间", "type": "longBreak", "topic": "", "minutes": 15}
        else:
            brk = {"period": "课间", "type": "break", "topic": "", "minutes": break_len}
        if queue and used + brk["minutes"] <= budget:
            entries.append(brk)
            used += brk["minutes"]

    # Never end the study block with a break.
    while entries and entries[-1]["type"] != "class":
        used -= entries.pop()["minutes"]

    entries.append({"period": "考前复习", "type": "review", "topic": "Weak points", "minutes": REVIEW_MINUTES})
    return entries


def make_plan(body) -> dict:
    data = validate_plan_request(body)
    names = [t["name"] for t in data["topics"]]
    lang = resolve_lang(data["lang"], " ".join(names))

    triage = None
    if ai_configured():
        user_content = json.dumps(
            {
                "course": data["criteria"].get("course") or data["subject"],
                "subject": data["subject"],
                "hoursLeft": data["hoursLeft"],
                "topics": data["topics"],
                "criteria": {
                    "examType": data["criteria"].get("examType", "unspecified"),
                    "goal": data["criteria"].get("goal", "pass"),
                    "style": data["criteria"].get("style", "steady"),
                },
            },
            ensure_ascii=False,
        )
        try:
            triage = valid_triage(call_ai_json(SYSTEM_PROMPT + " " + PLAN_LANGUAGE[lang], user_content), names)
        except Exception:
            triage = None  # any AI problem falls back to the simple rule

    if triage is None:
        must, quick, skip = triage_fallback(data["topics"])
        note = pick(FALLBACK_NOTE, lang)
    else:
        must, quick, skip, note = triage["mustStudy"], triage["quickReview"], triage["skip"], triage["teacherNote"]

    return {
        "mustStudy": must,
        "quickReview": quick,
        "skip": skip,
        "timetable": build_timetable(data["hoursLeft"], must, quick),
        "teacherNote": note,
    }


@router.post("/api/plan")
async def post_plan(request: Request):
    try:
        body = await request.json()
    except ValueError:
        return JSONResponse({"error": "Invalid JSON."}, status_code=400)
    try:
        return make_plan(body)
    except PlanInputError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
