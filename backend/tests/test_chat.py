import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import chat  # noqa: E402
import report  # noqa: E402


class ChatTests(unittest.TestCase):
    def test_validation_rejects_unknown_phase(self):
        with self.assertRaises(chat.ChatInputError):
            chat.validate_chat_request({"phase": "lunch"})

    def test_validation_keeps_only_last_12_messages(self):
        msgs = [{"from": "player", "text": str(i)} for i in range(20)]
        data = chat.validate_chat_request({"phase": "class", "messages": msgs})
        self.assertEqual(len(data["messages"]), 12)
        self.assertEqual(data["messages"][-1]["text"], "19")

    def test_only_known_characters_and_max_two_replies(self):
        raw = {
            "replies": [
                {"character": "陈老师", "text": "Hi"},
                {"character": "Bob", "text": "not a character"},
                {"character": "小卷", "text": "Quiz time"},
                {"character": "小迷", "text": "Third reply"},
            ],
            "newWeakPoint": None,
        }
        cleaned = chat.clean_chat_result(raw)
        self.assertEqual([r["character"] for r in cleaned["replies"]], ["陈老师", "小卷"])

    def test_weak_point_is_passed_through(self):
        raw = {"replies": [{"character": "陈老师", "text": "Close. Inorder is left, root, right."}], "newWeakPoint": "Inorder traversal"}
        self.assertEqual(chat.clean_chat_result(raw)["newWeakPoint"], "Inorder traversal")

    def test_empty_ai_result_falls_back(self):
        self.assertIsNone(chat.clean_chat_result({"replies": []}))
        with mock.patch.dict(os.environ, {}, clear=True):
            out = chat.chat_reply(chat.validate_chat_request({"phase": "break"}))
        self.assertEqual(out["replies"][0]["character"], "小迷")

    def test_scripted_lines_follow_the_phase_and_message(self):
        start = chat.scripted_reply(chat.validate_chat_request({"phase": "class", "topic": "Trees", "messages": [{"from": "system", "text": "[CLASS_START topic=Trees]"}]}))
        self.assertIn("Trees", start["replies"][0]["text"])
        quiz = chat.scripted_reply(chat.validate_chat_request({"phase": "class", "topic": "Trees", "messages": [{"from": "player", "text": "Quiz me"}]}))
        self.assertEqual(quiz["replies"][0]["character"], "小卷")
        tired = chat.scripted_reply(chat.validate_chat_request({"phase": "class", "messages": [{"from": "player", "text": "I am so tired"}]}))
        self.assertEqual(tired["replies"][0]["character"], "陈老师")

    def test_break_prompt_forbids_studying(self):
        prompt = chat.build_system_prompt(chat.validate_chat_request({"phase": "break", "playerName": "Salma"}))
        self.assertIn("PHASE break: NO studying", prompt)
        self.assertIn("Salma", prompt)


class ReportTests(unittest.TestCase):
    def test_fallback_report_without_key(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            out = report.make_report(report.validate_report_request({"playerName": "Salma"}))
        self.assertEqual(out["grade"], "B+")
        self.assertEqual(len(out["tips"]), 3)

    def test_invalid_ai_report_falls_back(self):
        self.assertIsNone(report.clean_report({"grade": "A-", "summary": "", "teacherMessage": "x", "tips": ["a"]}))
        with mock.patch.dict(os.environ, {"AI_API_KEY": "x"}), mock.patch.object(report, "call_ai_json", return_value={"grade": "A-"}):
            out = report.make_report(report.validate_report_request({}))
        self.assertEqual(out, report.FALLBACK_REPORT)


if __name__ == "__main__":
    unittest.main()
