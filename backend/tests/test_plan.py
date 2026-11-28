import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import plan  # noqa: E402

EXAMPLE = {
    "subject": "Data Structures",
    "hoursLeft": 6,
    "topics": [
        {"name": "Trees", "level": "bad"},
        {"name": "Linked lists", "level": "ok"},
        {"name": "Stacks", "level": "ok"},
        {"name": "Sorting", "level": "bad"},
        {"name": "Hash tables", "level": "ok"},
        {"name": "Graphs", "level": "good"},
    ],
}


class PlanTests(unittest.TestCase):
    def test_example_fits_in_the_time_and_ends_with_review(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            result = plan.make_plan(EXAMPLE)
        total = sum(e["minutes"] for e in result["timetable"])
        self.assertLessEqual(total, 6 * 60)
        self.assertEqual(result["timetable"][-1]["type"], "review")
        self.assertEqual(result["timetable"][-1]["minutes"], 15)

    def test_skipped_topics_are_never_scheduled(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            result = plan.make_plan(EXAMPLE)
        scheduled = {e["topic"] for e in result["timetable"] if e["type"] == "class"}
        self.assertNotIn("Graphs", scheduled)
        self.assertEqual(result["skip"], ["Graphs"])

    def test_long_break_after_every_third_class(self):
        entries = plan.build_timetable(12, ["A", "B", "C", "D"], ["E", "F"])
        classes = [i for i, e in enumerate(entries) if e["type"] == "class"]
        third = entries[classes[2] + 1]
        self.assertEqual(third["type"], "longBreak")
        self.assertEqual(third["minutes"], 15)

    def test_short_deadline_uses_25_and_5_minute_periods(self):
        entries = plan.build_timetable(2, ["A", "B"], [])
        self.assertTrue(all(e["minutes"] == 25 for e in entries if e["type"] == "class"))
        self.assertTrue(all(e["minutes"] == 5 for e in entries if e["type"] == "break"))

    def test_period_names_follow_the_school_pattern(self):
        entries = plan.build_timetable(6, ["A", "B", "C"], [])
        self.assertEqual(entries[0]["period"], "第一节")
        self.assertEqual(entries[1]["period"], "课间")

    def test_criteria_are_kept_when_valid_and_dropped_when_not(self):
        out = plan.validate_plan_request({
            "hoursLeft": 2,
            "topics": [{"name": "A", "level": "ok"}],
            "criteria": {"examType": "final", "goal": "hacker", "style": "focused", "course": "Data Structures"},
        })
        self.assertEqual(out["criteria"], {"examType": "final", "style": "focused", "course": "Data Structures"})
        self.assertEqual(plan.validate_plan_request({"hoursLeft": 2, "topics": [{"name": "A", "level": "ok"}]})["criteria"], {})

    def test_invalid_input_is_rejected(self):
        bad_inputs = [
            {"hoursLeft": 0, "topics": [{"name": "A", "level": "ok"}]},
            {"hoursLeft": 2, "topics": []},
            {"hoursLeft": 2, "topics": [{"name": "A", "level": "meh"}]},
            {"hoursLeft": True, "topics": [{"name": "A", "level": "ok"}]},
            {"hoursLeft": 2, "topics": [{"name": "A", "level": "ok"}, {"name": "A", "level": "bad"}]},
        ]
        for body in bad_inputs:
            with self.assertRaises(plan.PlanInputError, msg=str(body)):
                plan.validate_plan_request(body)

    def test_ai_triage_missing_a_topic_falls_back_to_the_simple_rule(self):
        broken = {"mustStudy": ["Trees"], "quickReview": [], "skip": [], "teacherNote": "x"}
        self.assertIsNone(plan.valid_triage(broken, ["Trees", "Graphs"]))

    def test_ai_triage_is_used_when_it_is_valid(self):
        good = {"mustStudy": ["Trees"], "quickReview": ["Graphs"], "skip": [], "teacherNote": "Focus on trees."}
        with mock.patch.dict(os.environ, {"AI_API_KEY": "x"}), mock.patch.object(plan, "call_ai_json", return_value=good):
            result = plan.make_plan({"hoursLeft": 3, "topics": [{"name": "Trees", "level": "ok"}, {"name": "Graphs", "level": "ok"}]})
        self.assertEqual(result["teacherNote"], "Focus on trees.")
        self.assertEqual(result["mustStudy"], ["Trees"])

    def test_ai_error_falls_back_without_crashing(self):
        with mock.patch.dict(os.environ, {"AI_API_KEY": "x"}), mock.patch.object(plan, "call_ai_json", side_effect=RuntimeError("down")):
            result = plan.make_plan(EXAMPLE)
        self.assertEqual(result["mustStudy"], ["Trees", "Sorting"])


if __name__ == "__main__":
    unittest.main()
