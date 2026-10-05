"""Unit and regression tests for MathGauge pipeline modules."""

import os
import unittest
import tempfile

from database import (
    init_db,
    seed_questions,
    get_available_topics,
    get_questions_by_topic_and_tier,
    create_test_session,
    record_student_response,
    finalize_test_session,
    get_session_responses,
)
from evaluators import (
    clean_numerical_string,
    parse_numerical_value,
    evaluate_numerical_answer,
    evaluate_student_reasoning,
)
from adaptive_engine import (
    AdaptiveSessionState,
    evaluate_and_adapt,
    get_next_question,
    MAX_QUESTIONS_PER_SESSION,
)


class TestEvaluators(unittest.TestCase):
    def test_clean_numerical_string(self):
        self.assertEqual(clean_numerical_string("45 pesos"), "45")
        self.assertEqual(clean_numerical_string("26 cm"), "26")
        self.assertEqual(clean_numerical_string("Php 1,250"), "1250")
        self.assertEqual(clean_numerical_string("90 degrees"), "90")
        self.assertEqual(clean_numerical_string("3.5 L"), "3.5")

    def test_parse_numerical_value(self):
        self.assertAlmostEqual(parse_numerical_value("3/4"), 0.75)
        self.assertAlmostEqual(parse_numerical_value("0.75"), 0.75)
        self.assertAlmostEqual(parse_numerical_value("1 1/2"), 1.5)
        self.assertAlmostEqual(parse_numerical_value("15/4"), 3.75)
        self.assertAlmostEqual(parse_numerical_value("288 markers"), 288.0)
        self.assertIsNone(parse_numerical_value(""))
        self.assertIsNone(parse_numerical_value("invalid"))

    def test_evaluate_numerical_answer(self):
        res1 = evaluate_numerical_answer("3/4", "0.75")
        self.assertTrue(res1.is_correct)

        res2 = evaluate_numerical_answer("62", "62")
        self.assertTrue(res2.is_correct)

        res3 = evaluate_numerical_answer("100", "62")
        self.assertFalse(res3.is_correct)

    def test_evaluate_student_reasoning(self):
        reasoning = "First I added the ones 4+8=12, carried 1 ten, then added 2+3+1=6 to get 62."
        expected = "Add ones first: 4+8=12, carry 1 ten. Add tens: 2+3+1=6. Total is 62."
        res = evaluate_student_reasoning(reasoning, expected)
        self.assertTrue(res.is_valid_reasoning)
        self.assertGreaterEqual(res.score, 0.5)


class TestDatabaseAndAdaptiveEngine(unittest.TestCase):
    def setUp(self):
        self.temp_db_fd, self.temp_db_path = tempfile.mkstemp(suffix=".db")
        init_db(self.temp_db_path)
        seed_questions(self.temp_db_path)

    def tearDown(self):
        os.close(self.temp_db_fd)
        if os.path.exists(self.temp_db_path):
            os.remove(self.temp_db_path)

    def test_database_topics(self):
        topics = get_available_topics(self.temp_db_path)
        self.assertIn("Whole Numbers & Operations", topics)
        self.assertIn("Fractions", topics)
        self.assertIn("Decimals", topics)

    def test_ladder_adaptation_promotion(self):
        state = AdaptiveSessionState(
            session_id="test_sess_01",
            student_id="LRN-1001",
            student_name="Test Student",
            main_topic="Whole Numbers & Operations",
            current_tier="Beginning",
        )

        q1 = get_next_question(state, db_path=self.temp_db_path)
        self.assertIsNotNone(q1)
        self.assertEqual(q1["competency_level"], "Beginning")

        # 1st correct answer
        eval1 = evaluate_and_adapt(
            state,
            q1,
            student_answer=q1["correct_answer"],
            student_explanation=q1["expected_reasoning"],
        )
        self.assertTrue(eval1.is_fully_correct)
        self.assertEqual(state.consecutive_correct, 1)
        self.assertEqual(state.current_tier, "Beginning")

        # 2nd correct answer -> Promotion to Developing!
        q2 = get_next_question(state, db_path=self.temp_db_path)
        self.assertIsNotNone(q2)
        eval2 = evaluate_and_adapt(
            state,
            q2,
            student_answer=q2["correct_answer"],
            student_explanation=q2["expected_reasoning"],
        )
        self.assertTrue(eval2.is_fully_correct)
        self.assertEqual(eval2.action_taken, "PROMOTED")
        self.assertEqual(state.current_tier, "Developing")

    def test_ladder_adaptation_demotion(self):
        state = AdaptiveSessionState(
            session_id="test_sess_02",
            student_id="LRN-1002",
            student_name="Test Student 2",
            main_topic="Whole Numbers & Operations",
            current_tier="Developing",
        )

        q1 = get_next_question(state, db_path=self.temp_db_path)
        self.assertIsNotNone(q1)

        # 1st incorrect answer
        eval1 = evaluate_and_adapt(
            state,
            q1,
            student_answer="999999",
            student_explanation="wrong explanation",
        )
        self.assertFalse(eval1.is_fully_correct)
        self.assertEqual(state.consecutive_incorrect, 1)
        self.assertEqual(state.current_tier, "Developing")

        # 2nd incorrect answer -> Demotion to Beginning!
        q2 = get_next_question(state, db_path=self.temp_db_path)
        self.assertIsNotNone(q2)
        eval2 = evaluate_and_adapt(
            state,
            q2,
            student_answer="999999",
            student_explanation="still wrong",
        )
        self.assertFalse(eval2.is_fully_correct)
        self.assertEqual(eval2.action_taken, "DEMOTED")
        self.assertEqual(state.current_tier, "Beginning")

    def test_max_questions_cap_ends_assessment(self):
        """Verify that assessment halts when reaching max_questions (10)."""
        state = AdaptiveSessionState(
            session_id="test_sess_cap",
            student_id="LRN-CAP",
            student_name="Test Cap",
            main_topic="Whole Numbers & Operations",
            max_questions=10,
        )
        self.assertEqual(state.max_questions, 10)

        # Simulate answering 10 questions
        for i in range(10):
            q = get_next_question(state, db_path=self.temp_db_path)
            self.assertIsNotNone(q, f"Expected question at index {i}")
            evaluate_and_adapt(
                state,
                q,
                student_answer=q["correct_answer"],
                student_explanation=q["expected_reasoning"],
            )

        self.assertEqual(len(state.answered_question_ids), 10)
        # 11th question should be None because cap is reached
        q_next = get_next_question(state, db_path=self.temp_db_path)
        self.assertIsNone(q_next)


if __name__ == "__main__":
    unittest.main()
