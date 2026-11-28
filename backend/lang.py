"""Language helpers shared by plan, chat and report.

A request may carry lang = "en" | "zh" | "both". If it doesn't, the language is detected from the text.
"both" means every line is shown in English and Chinese, joined with " / ".
"""

LANGS = ("en", "zh", "both")


def detect_language(text: str) -> str:
    """'zh' if the text contains any CJK character, otherwise 'en'."""
    for ch in text or "":
        if "一" <= ch <= "鿿":
            return "zh"
    return "en"


def resolve_lang(explicit: str, text: str = "") -> str:
    """The language the user chose, or the one detected from the text if they chose none."""
    if explicit in LANGS:
        return explicit
    return detect_language(text)


def pick(value, lang: str) -> str:
    """value is a plain string, or a dict {"en": ..., "zh": ...}. Returns the text for lang."""
    if not isinstance(value, dict):
        return value
    if lang == "both":
        return " / ".join(value[k] for k in ("en", "zh") if value.get(k))
    return value.get(lang) or value.get("en", "")


# Written into each prompt so the model answers in the chosen language.
PROMPT_LANGUAGE = {
    "en": "Write everything in English.",
    "zh": "所有内容必须用中文书写。",
    "both": "Write every line twice: first in English, then the same text in Chinese, joined with \" / \".",
}
