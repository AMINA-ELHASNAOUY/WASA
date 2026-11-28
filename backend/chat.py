"""POST /api/chat: the three characters in the group chat (see api-contract.md)."""
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from ai import ai_configured, call_ai_json

router = APIRouter()

CHARACTERS = {"陈老师", "小卷", "小迷"}
PHASES = {"class", "break", "review"}
MAX_REPLIES = 2
MAX_MESSAGES = 12

SYSTEM_PROMPT = (
    "You are writing the next messages in a group chat in a cozy study room. "
    "The student {player_name} has an exam very soon. Current topic: {topic}. Current phase: {phase}. "
    "Known weak points: {weak_points}. "
    "There are 3 characters: "
    "- 陈老师: a kind, clear teacher. Explains simply with small examples, corrects mistakes gently. Never long lectures. "
    "- 小卷: the top student. Competitive but encouraging. Asks short quiz questions and reacts to answers. "
    "- 小迷: a confused classmate. Often asks {player_name} to explain things simply, so the student learns by teaching. Funny, a bit dramatic. "
    "RULES: "
    "- Only 1-2 characters reply each time. Each message is 1-3 short sentences, natural like real classmates. "
    "- PHASE class: focus on the topic. Explain, quiz, or ask the student to explain. If the student answers a quiz wrong or shows a clear misunderstanding, "
    "陈老师 corrects it and sets newWeakPoint to a short name of the concept (e.g. 'Inorder traversal'). Otherwise newWeakPoint = null. "
    "- PHASE break: NO studying. Talk about rest, stretching, water, snacks, light jokes, encouragement. Keep it short. "
    "- PHASE review: focus only on weak points; 小卷 quizzes them one by one. "
    "- If a message starts with [CLASS_START ...], [BREAK_START] or [REVIEW_START], the characters greet the new phase naturally. "
    "- If the student says they are tired or stressed: be warm, suggest a tiny step, never guilt-trip. "
    "- Reply in the language the student uses. "
    'Return ONLY JSON: {{"replies":[{{"character":"","text":""}}],"newWeakPoint":null}}'
)


class ChatInputError(ValueError):
    pass


def validate_chat_request(body) -> dict:
    if not isinstance(body, dict):
        raise ChatInputError("The request body must be a JSON object.")
    phase = body.get("phase")
    if phase not in PHASES:
        raise ChatInputError("phase must be class, break or review.")
    topic = body.get("topic") if isinstance(body.get("topic"), str) else ""
    player = body.get("playerName") if isinstance(body.get("playerName"), str) else ""
    messages = body.get("messages") if isinstance(body.get("messages"), list) else []
    weak = body.get("weakPoints") if isinstance(body.get("weakPoints"), list) else []
    clean_messages = [
        {"from": str(m.get("from", "")), "text": str(m.get("text", ""))}
        for m in messages[-MAX_MESSAGES:]
        if isinstance(m, dict)
    ]
    return {
        "phase": phase,
        "topic": topic.strip(),
        "playerName": player.strip() or "student",
        "messages": clean_messages,
        "weakPoints": [str(w) for w in weak],
    }


def build_system_prompt(data: dict) -> str:
    weak = ", ".join(data["weakPoints"]) or "none yet"
    return SYSTEM_PROMPT.format(player_name=data["playerName"], topic=data["topic"] or "today's topic", phase=data["phase"], weak_points=weak)


def clean_chat_result(raw) -> dict | None:
    """Keep only valid replies from the 3 characters, max 2. Return None if nothing usable is left."""
    if not isinstance(raw, dict) or not isinstance(raw.get("replies"), list):
        return None
    replies = []
    for item in raw["replies"]:
        if isinstance(item, dict) and item.get("character") in CHARACTERS and isinstance(item.get("text"), str) and item["text"].strip():
            replies.append({"character": item["character"], "text": item["text"].strip()})
        if len(replies) == MAX_REPLIES:
            break
    if not replies:
        return None
    weak = raw.get("newWeakPoint")
    return {"replies": replies, "newWeakPoint": weak.strip() if isinstance(weak, str) and weak.strip() else None}


# Scripted lines used when there is no AI key or the AI fails. They still follow the phase and the message.
SCRIPTED = {
    "class_start": ("陈老师", "Today's topic is {topic}. Let's start with the basics: what is it, and why does it matter for the exam?"),
    "break": ("小迷", "Stretch! Drink some water. Five minutes is plenty."),
    "review": ("小卷", "Weak points round. Ready for question one?"),
    "tired": ("陈老师", "Take a breath. Just do one tiny step: read one page, then rest."),
    "quiz": ("小卷", "Quick one: explain {topic} in one sentence."),
    "explain": ("小迷", "Wait, I don't get it. Can you explain {topic} simply?"),
    "default": ("陈老师", "Good question. Tell me what you already know about {topic}, and we'll build from there."),
}


def scripted_reply(data: dict) -> dict:
    last = data["messages"][-1]["text"] if data["messages"] else ""
    lower = last.lower()
    if last.startswith("[CLASS_START"):
        key = "class_start"
    elif last.startswith("[BREAK_START") or data["phase"] == "break":
        key = "break"
    elif last.startswith("[REVIEW_START") or data["phase"] == "review":
        key = "review"
    elif any(w in lower for w in ("tired", "stress", "累", "困")):
        key = "tired"
    elif any(w in lower for w in ("quiz", "question", "考我")):
        key = "quiz"
    elif any(w in lower for w in ("explain", "小迷", "解释")):
        key = "explain"
    else:
        key = "default"
    character, text = SCRIPTED[key]
    return {"replies": [{"character": character, "text": text.format(topic=data["topic"] or "this topic")}], "newWeakPoint": None}


def chat_reply(data: dict) -> dict:
    if ai_configured():
        user_content = "\n".join(f"{m['from']}: {m['text']}" for m in data["messages"]) or "[CLASS_START]"
        try:
            cleaned = clean_chat_result(call_ai_json(build_system_prompt(data), user_content))
            if cleaned:
                return cleaned
        except Exception:
            pass
    return scripted_reply(data)


@router.post("/api/chat")
async def post_chat(request: Request):
    try:
        body = await request.json()
    except ValueError:
        return JSONResponse({"error": "Invalid JSON."}, status_code=400)
    try:
        data = validate_chat_request(body)
    except ChatInputError as exc:
        return JSONResponse({"error": str(exc)}, status_code=400)
    return chat_reply(data)
