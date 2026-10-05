"""Ingest and refit the uploaded dataset into MathGauge SQLite database."""

from __future__ import annotations

import csv
import os
import sqlite3
from datetime import datetime, timezone

from database import DEFAULT_DB_PATH, get_connection, init_db
from evaluators import (
    evaluate_numerical,
    evaluate_reasoning_quality,
    reasoning_quality_to_score,
)
from adaptive_engine import classify_response_tier, determine_session_competency_tier

CSV_PATH = "/home/ubuntu/.cursor/projects/workspace/uploads/responses_completed_stratified_sample_a0cf.csv"

# Pre-defined representative expected reasoning for the 15 unique items in the item bank
EXPECTED_REASONINGS: dict[str, str] = {
    "32835": "Compare the tenths place: 6.2 has 2 tenths (equivalent to 6.200), which is greater than 6.079, 6.0001, and 6.",
    "33472": "Find the lowest common denominator for 3 and 5, which is 15. Convert 1/3 to 5/15 and 2/5 to 6/15, then add numerators to get 11/15.",
    "31772": "There are 9 equal triangles in total and 3 are unshaded, giving the fraction 3/9. Divide numerator and denominator by 3 to simplify to 1/3.",
    "31778": "Simplify 9/15 by dividing by 3 to get 3/5. Find an equivalent fraction with denominator 10 by multiplying numerator and denominator by 2 to get 6/10, so A = 6.",
    "31777": "Find 1/5 of 120 by dividing 120 by 5, which is 24. Then multiply by 3 to find 3/5: 24 × 3 = 72 red counters.",
    "32833": "Multiply the numerator 2 by 5 to get 10/3. Convert 10/3 to a mixed number by dividing 10 by 3: 3 with a remainder of 1, giving 3 1/3.",
    "33474": "Finding a fraction of another fraction requires multiplication: 1/3 of 2/3 is represented by the expression 1/3 × 2/3.",
    "33471": "If 3/8 of the 24 balls are yellow, then 5/8 are green. 1/8 of 24 is 3, so 5/8 is 5 × 3 = 15 green balls (or 24 - 9 = 15).",
    "31774": "Dividing by 6 is equivalent to multiplying by its reciprocal 1/6: 1/2 × 1/6 = 1/12.",
    "76870": "The interior angle is 144 degrees, so the exterior angle is 180 - 144 = 36 degrees. For a regular polygon, the number of sides is 360 / 36 = 10.",
    "32829": "To solve 2y = 24 for y, divide both sides of the equation by 2: y = 24 / 2 = 12.",
    "91695": "The pattern starts at 6 and adds 4 dots each step (rule 4n + 2). For Pattern 6: 4(6) + 2 = 24 + 2 = 26 dots.",
    "109465": "A probability of 0.9 is 90%, which is very close to certainty (1.0), making the event 'Likely'.",
    "104665": "This is an inverse proportion: worker-hours = 3 × 192 = 576 total hours. With 12 people, it takes 576 / 12 = 48 hours (or 192 / 4 = 48).",
    "89443": "Subtracting a negative number is equivalent to adding its positive counterpart: (-8) - (-5) = -8 + 5 = -3.",
}


def ingest_dataset(csv_path: str = CSV_PATH, db_path: str = DEFAULT_DB_PATH) -> dict[str, int]:
    """Read and refit the uploaded CSV dataset and ingest into the SQLite database."""
    init_db(db_path)

    with open(csv_path, mode="r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        raw_rows = list(reader)

    print(f"Read {len(raw_rows)} rows from {csv_path}")

    # 1. Extract and refit unique questions
    questions_dict: dict[str, dict] = {}
    for r in raw_rows:
        qid = r["item_id"]
        if qid not in questions_dict:
            exp_reasoning = EXPECTED_REASONINGS.get(qid, "")
            questions_dict[qid] = {
                "question_id": qid,
                "grade_level": int(r["grade_level"]),
                "main_topic": r["topic"],
                "competency_level": r["competency"],
                "question_text": r["question_text"],
                "correct_answer": r["correct_answer"],
                "expected_reasoning": exp_reasoning,
            }

    # 2. Group student responses by session: (learner_id, topic)
    sessions_dict: dict[str, dict] = {}
    session_responses: dict[str, list[dict]] = {}

    for idx, r in enumerate(raw_rows):
        lid = r["learner_id"]
        topic = r["topic"]
        session_id = f"SESS_{lid}_{topic.replace(' ', '_').replace('&', 'and')}"

        if session_id not in sessions_dict:
            sessions_dict[session_id] = {
                "session_id": session_id,
                "student_id": lid,
                "student_name": f"Student {lid}",
                "main_topic": topic,
                "start_time": f"2026-10-04T08:{idx % 60:02d}:00Z",
                "end_time": f"2026-10-04T08:{(idx % 60) + 15:02d}:00Z",
                "tiers": [],
            }
            session_responses[session_id] = []

        # Evaluate correctness and reasoning score
        stu_ans = r["student_answer"]
        corr_ans = r["correct_answer"]
        eval_res = evaluate_numerical(stu_ans, corr_ans)
        
        # Use existing is_correct from CSV if exact evaluation matches, or fallback
        csv_is_corr = int(r["is_correct"]) if r["is_correct"] in {"0", "1"} else int(eval_res.is_correct)
        numerical_correctness = csv_is_corr

        # Reasoning score: evaluate or map from reasoning_quality label
        csv_reasoning_quality = r.get("reasoning_quality", "")
        if csv_reasoning_quality:
            reasoning_score = reasoning_quality_to_score(csv_reasoning_quality)
        else:
            reasoning_score = evaluate_reasoning_quality(r["student_explanation"])

        # Determine assigned tier
        csv_tier = r.get("competency_level", "")
        if csv_tier in {"Beginning", "Developing", "Proficient"}:
            assigned_tier = csv_tier
        else:
            assigned_tier = classify_response_tier(numerical_correctness, reasoning_score)

        sessions_dict[session_id]["tiers"].append(assigned_tier)

        resp_record = {
            "response_id": r["response_id"],
            "session_id": session_id,
            "question_id": r["item_id"],
            "student_answer": r["student_answer"],
            "student_explanation": r["student_explanation"],
            "numerical_correctness": numerical_correctness,
            "reasoning_quality_score": reasoning_score,
            "assigned_tier": assigned_tier,
            "timestamp": f"2026-10-04T08:{idx % 60:02d}:{idx % 60:02d}Z",
        }
        session_responses[session_id].append(resp_record)

    # Compute final_competency_tier for each session
    test_sessions_list = []
    for sess_id, sess_data in sessions_dict.items():
        final_tier = determine_session_competency_tier(sess_data["tiers"])
        test_sessions_list.append({
            "session_id": sess_id,
            "student_id": sess_data["student_id"],
            "student_name": sess_data["student_name"],
            "main_topic": sess_data["main_topic"],
            "start_time": sess_data["start_time"],
            "end_time": sess_data["end_time"],
            "final_competency_tier": final_tier,
        })

    # Flatten all student responses
    all_responses = []
    for resp_list in session_responses.values():
        all_responses.extend(resp_list)

    # Ingest into SQLite database
    conn = get_connection(db_path)
    with conn:
        # Clear existing data if any to ensure clean ingestion
        conn.execute("DELETE FROM student_responses")
        conn.execute("DELETE FROM test_sessions")
        conn.execute("DELETE FROM questions")

        conn.executemany("""
            INSERT INTO questions (
                question_id, grade_level, main_topic, competency_level,
                question_text, correct_answer, expected_reasoning
            ) VALUES (
                :question_id, :grade_level, :main_topic, :competency_level,
                :question_text, :correct_answer, :expected_reasoning
            )
        """, list(questions_dict.values()))

        conn.executemany("""
            INSERT INTO test_sessions (
                session_id, student_id, student_name, main_topic,
                start_time, end_time, final_competency_tier
            ) VALUES (
                :session_id, :student_id, :student_name, :main_topic,
                :start_time, :end_time, :final_competency_tier
            )
        """, test_sessions_list)

        conn.executemany("""
            INSERT INTO student_responses (
                response_id, session_id, question_id, student_answer,
                student_explanation, numerical_correctness, reasoning_quality_score,
                assigned_tier, timestamp
            ) VALUES (
                :response_id, :session_id, :question_id, :student_answer,
                :student_explanation, :numerical_correctness, :reasoning_quality_score,
                :assigned_tier, :timestamp
            )
        """, all_responses)

    # Verify counts
    q_count = conn.execute("SELECT count(*) FROM questions").fetchone()[0]
    s_count = conn.execute("SELECT count(*) FROM test_sessions").fetchone()[0]
    r_count = conn.execute("SELECT count(*) FROM student_responses").fetchone()[0]
    conn.close()

    print(f"Ingested {q_count} questions, {s_count} sessions, {r_count} responses.")
    return {
        "questions_count": q_count,
        "test_sessions_count": s_count,
        "student_responses_count": r_count,
    }


if __name__ == "__main__":
    ingest_dataset()
