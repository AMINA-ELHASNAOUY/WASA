"""Shared AI helper: asks the model for JSON, parses it safely, retries once if parsing fails.

Works with any OpenAI-compatible provider (DeepSeek, Doubao, ...). Configure with .env:
AI_API_KEY, AI_BASE_URL, AI_MODEL.
"""
import json
import os


def ai_configured() -> bool:
    return bool(os.environ.get("AI_API_KEY"))


def parse_json_object(text: str) -> dict:
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("No JSON object in the AI reply.")
    try:
        data = json.loads(text[start : end + 1])
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid JSON from AI: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError("AI reply JSON is not an object.")
    return data


def call_ai_json(system_prompt: str, user_content: str, retries: int = 1) -> dict:
    from openai import OpenAI  # imported here so the app still starts without the AI setup

    client = OpenAI(api_key=os.environ["AI_API_KEY"], base_url=os.environ.get("AI_BASE_URL") or None)
    model = os.environ.get("AI_MODEL", "")
    last_error = None
    for _ in range(retries + 1):
        response = client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content},
            ],
        )
        text = response.choices[0].message.content or ""
        try:
            return parse_json_object(text)
        except ValueError as exc:
            last_error = exc
    raise last_error
