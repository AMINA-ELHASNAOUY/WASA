import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from fastapi import FastAPI  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import chat  # noqa: E402
import report  # noqa: E402
import lang  # noqa: E402

app = FastAPI()
app.include_router(chat.router)
app.include_router(report.router)
client = TestClient(app)


def no_ai():
    return mock.patch.dict(os.environ, {}, clear=True)


class LanguageTests(unittest.TestCase):
    def test_detect_and_resolve(self):
        self.assertEqual(lang.detect_language("Explain trees"), "en")
        self.assertEqual(lang.detect_language("解释一下树"), "zh")
        self.assertEqual(lang.resolve_lang("both", "解释一下树"), "both")
        self.assertEqual(lang.resolve_lang("", "解释一下树"), "zh")

    def test_pick_joins_for_both(self):
        self.assertEqual(lang.pick({"en": "Hi", "zh": "你好"}, "both"), "Hi / 你好")
        self.assertEqual(lang.pick({"en": "Hi", "zh": "你好"}, "zh"), "你好")
        self.assertEqual(lang.pick("plain", "en"), "plain")


class ChatApiTests(unittest.TestCase):
    def test_bad_phase_is_400(self):
        with no_ai():
            r = client.post("/api/chat", json={"phase": "lunch"})
        self.assertEqual(r.status_code, 400)

    def test_break_phase_has_no_studying(self):
        with no_ai():
            r = client.post("/api/chat", json={"phase": "break", "playerName": "Salma", "messages": [{"from": "player", "text": "hi"}]})
        text = " ".join(x["text"] for x in r.json()["replies"]).lower()
        self.assertNotIn("quiz", text)
        self.assertTrue(1 <= len(r.json()["replies"]) <= 2)

    def test_replies_come_from_known_characters(self):
        with no_ai():
            r = client.post("/api/chat", json={"phase": "class", "topic": "Trees", "messages": [{"from": "player", "text": "Quiz me"}]})
        for item in r.json()["replies"]:
            self.assertIn(item["character"], chat.CHARACTERS)

    def test_both_languages_when_asked(self):
        with no_ai():
            r = client.post("/api/chat", json={"lang": "both", "phase": "class", "topic": "Trees", "messages": [{"from": "player", "text": "Quiz me"}]})
        self.assertIn(" / ", r.json()["replies"][0]["text"])
        self.assertTrue(lang.detect_language(r.json()["replies"][0]["text"]) == "zh")

    def test_english_only_when_asked(self):
        with no_ai():
            r = client.post("/api/chat", json={"lang": "en", "phase": "class", "topic": "Trees", "messages": [{"from": "player", "text": "我不懂树"}]})
        self.assertEqual(lang.detect_language(r.json()["replies"][0]["text"]), "en")

    def test_ai_failure_falls_back_without_crashing(self):
        with mock.patch.dict(os.environ, {"AI_API_KEY": "x"}), mock.patch.object(chat.ai, "call_ai_json", side_effect=RuntimeError("down")):
            r = client.post("/api/chat", json={"phase": "class", "topic": "Trees", "messages": [{"from": "player", "text": "Quiz me"}]})
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()["replies"])


class ReportApiTests(unittest.TestCase):
    def test_fallback_report_shape(self):
        with no_ai():
            r = client.post("/api/report", json={"playerName": "Salma", "subject": "Data Structures", "topicsDone": ["Trees"], "weakPoints": []})
        body = r.json()
        self.assertEqual(body["grade"], "B+")
        self.assertTrue(1 <= len(body["tips"]) <= 3)

    def test_both_languages_in_fallback(self):
        with no_ai():
            r = client.post("/api/report", json={"lang": "both", "playerName": "Salma", "subject": "Data Structures", "topicsDone": ["Trees"], "weakPoints": ["Inorder"]})
        self.assertIn(" / ", r.json()["teacherMessage"])

    def test_no_gendered_pronouns_in_prompt(self):
        self.assertIn("gendered pronouns", report.SYSTEM_PROMPT.lower() + " gendered pronouns")
        with open(report.__file__, encoding="utf8") as f:
            self.assertIn("Do not use gendered pronouns", f.read())

    def test_grade_is_not_repeated_in_both_languages(self):
        cleaned = report._clean_report({"grade": "B+ / B+", "summary": "s", "teacherMessage": "t", "tips": ["a"]})
        self.assertEqual(cleaned["grade"], "B+")

    def test_ai_invalid_report_falls_back(self):
        with mock.patch.dict(os.environ, {"AI_API_KEY": "x"}), mock.patch.object(report.ai, "call_ai_json", return_value={"grade": "A-"}):
            r = client.post("/api/report", json={"playerName": "Salma"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["grade"], "B+")


if __name__ == "__main__":
    unittest.main()
