"""Database models, connection handling, and seed ingestion for MathGauge prototype."""

from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Generator, Sequence

DEFAULT_DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mathgauge.db")
DATABASE_URL = os.getenv("MATHGAUGE_DB_PATH", DEFAULT_DB_PATH)


def get_connection(db_path: str = DATABASE_URL) -> sqlite3.Connection:
    """Return an SQLite connection with Row row_factory enabled for dict-like access."""
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session(db_path: str = DATABASE_URL) -> Generator[sqlite3.Connection, None, None]:
    """Context manager for SQLite database transactions."""
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: str = DATABASE_URL) -> None:
    """Create questions, test_sessions, and student_responses tables if they do not exist."""
    with db_session(db_path) as conn:
        cursor = conn.cursor()

        # 1. Questions table
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS questions (
                question_id TEXT PRIMARY KEY,
                grade_level INTEGER NOT NULL,
                main_topic TEXT NOT NULL,
                competency_level TEXT NOT NULL CHECK (competency_level IN ('Beginning', 'Developing', 'Proficient')),
                question_text TEXT NOT NULL,
                correct_answer TEXT NOT NULL,
                expected_reasoning TEXT NOT NULL
            );
            """
        )

        # 2. Test Sessions table
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS test_sessions (
                session_id TEXT PRIMARY KEY,
                student_id TEXT NOT NULL,
                student_name TEXT NOT NULL,
                main_topic TEXT NOT NULL,
                start_time TEXT NOT NULL,
                end_time TEXT,
                final_competency_tier TEXT
            );
            """
        )

        # 3. Student Responses table
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS student_responses (
                response_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                question_id TEXT NOT NULL,
                student_answer TEXT NOT NULL,
                student_explanation TEXT NOT NULL,
                numerical_correctness INTEGER NOT NULL,
                reasoning_quality_score REAL NOT NULL,
                assigned_tier TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                FOREIGN KEY (session_id) REFERENCES test_sessions(session_id) ON DELETE CASCADE,
                FOREIGN KEY (question_id) REFERENCES questions(question_id) ON DELETE RESTRICT
            );
            """
        )

        cursor.execute("CREATE INDEX IF NOT EXISTS idx_questions_topic_tier ON questions(main_topic, competency_level);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_responses_session ON student_responses(session_id);")


# Curated question bank covering required topics across Beginning, Developing, and Proficient tiers
SAMPLE_QUESTIONS: list[dict[str, Any]] = [
    # Topic 1: Whole Numbers & Operations
    {
        "question_id": "WNO-BEG-01",
        "grade_level": 4,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Beginning",
        "question_text": "What is $24 + 38$?",
        "correct_answer": "62",
        "expected_reasoning": "Add ones first: $4 + 8 = 12$, carry $1$ ten. Add tens: $2 + 3 + 1 = 6$. Total is $62$.",
    },
    {
        "question_id": "WNO-BEG-02",
        "grade_level": 4,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Beginning",
        "question_text": "A box contains $15$ pencils. If you add $27$ more pencils, how many pencils are in the box?",
        "correct_answer": "42",
        "expected_reasoning": "Combine $15$ and $27$ by adding: $15 + 27 = 42$ pencils.",
    },
    {
        "question_id": "WNO-BEG-03",
        "grade_level": 4,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Beginning",
        "question_text": "Calculate $80 - 35$.",
        "correct_answer": "45",
        "expected_reasoning": "Regroup 1 ten into 10 ones: $10 - 5 = 5$ ones, and $7 - 3 = 4$ tens, giving $45$.",
    },
    {
        "question_id": "WNO-BEG-04",
        "grade_level": 4,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Beginning",
        "question_text": "Find the sum of $53 + 26$.",
        "correct_answer": "79",
        "expected_reasoning": "Add ones: $3 + 6 = 9$. Add tens: $5 + 2 = 7$. The sum is $79$.",
    },
    {
        "question_id": "WNO-DEV-01",
        "grade_level": 5,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Developing",
        "question_text": "A school ordered $24$ packs of markers. Each pack contains $12$ markers. How many markers were ordered in total?",
        "correct_answer": "288",
        "expected_reasoning": "Multiply $24 \\times 12$: $24 \\times 10 = 240$ and $24 \\times 2 = 48$. Then $240 + 48 = 288$ markers.",
    },
    {
        "question_id": "WNO-DEV-02",
        "grade_level": 5,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Developing",
        "question_text": "Evaluate $450 \\div 15$.",
        "correct_answer": "30",
        "expected_reasoning": "Divide $45$ tens by $15$, which equals $3$ tens, or $30$.",
    },
    {
        "question_id": "WNO-DEV-03",
        "grade_level": 5,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Developing",
        "question_text": "Find the value of $125 \\times 8$.",
        "correct_answer": "1000",
        "expected_reasoning": "Decompose $125 \\times 8 = (100 \\times 8) + (25 \\times 8) = 800 + 200 = 1000$.",
    },
    {
        "question_id": "WNO-PRO-01",
        "grade_level": 6,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Proficient",
        "question_text": "Evaluate the expression following the order of operations: $48 - (3 \\times 4^2 \\div 2) + 5$.",
        "correct_answer": "29",
        "expected_reasoning": "Exponents first: $4^2 = 16$. Inside parentheses: $3 \\times 16 = 48$, then $48 \\div 2 = 24$. Finally: $48 - 24 + 5 = 24 + 5 = 29$.",
    },
    {
        "question_id": "WNO-PRO-02",
        "grade_level": 6,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Proficient",
        "question_text": "A bakery baked $1,260$ pandesals. They packed them into bags of $12$. They sold each bag for $45$ pesos. How much money in pesos did they collect in total?",
        "correct_answer": "4725",
        "expected_reasoning": "First find the number of bags: $1260 \\div 12 = 105$ bags. Then multiply by price: $105 \\times 45 = 4725$ pesos.",
    },
    {
        "question_id": "WNO-PRO-03",
        "grade_level": 6,
        "main_topic": "Whole Numbers & Operations",
        "competency_level": "Proficient",
        "question_text": "What is the greatest common factor (GCF) of $72$ and $108$?",
        "correct_answer": "36",
        "expected_reasoning": "Prime factorization: $72 = 2^3 \\times 3^2$ and $108 = 2^2 \\times 3^3$. $\\text{GCF} = 2^2 \\times 3^2 = 4 \\times 9 = 36$.",
    },

    # Topic 2: Fractions
    {
        "question_id": "FRAC-BEG-01",
        "grade_level": 4,
        "main_topic": "Fractions",
        "competency_level": "Beginning",
        "question_text": "Ana ate $\\frac{1}{5}$ of a bibingka, and Ben ate $\\frac{2}{5}$ of the same bibingka. What fraction of the bibingka did they eat altogether?",
        "correct_answer": "3/5",
        "expected_reasoning": "Both fractions have like denominators ($5$). Add numerators $1 + 2 = 3$ to get $\\frac{3}{5}$.",
    },
    {
        "question_id": "FRAC-BEG-02",
        "grade_level": 4,
        "main_topic": "Fractions",
        "competency_level": "Beginning",
        "question_text": "Subtract the fractions: $\\frac{7}{8} - \\frac{3}{8}$. Give your answer in simplest fraction form.",
        "correct_answer": "1/2",
        "expected_reasoning": "Common denominator is $8$. Subtract numerators: $7 - 3 = 4$. So $\\frac{4}{8} = \\frac{1}{2}$.",
    },
    {
        "question_id": "FRAC-BEG-03",
        "grade_level": 4,
        "main_topic": "Fractions",
        "competency_level": "Beginning",
        "question_text": "What fraction is equivalent to $\\frac{2}{4}$ in simplest form?",
        "correct_answer": "1/2",
        "expected_reasoning": "Divide both numerator and denominator by their greatest common factor $2$: $\\frac{2 \\div 2}{4 \\div 2} = \\frac{1}{2}$.",
    },
    {
        "question_id": "FRAC-DEV-01",
        "grade_level": 5,
        "main_topic": "Fractions",
        "competency_level": "Developing",
        "question_text": "Compute $\\frac{2}{3} + \\frac{1}{6}$. Write your answer as a simplified fraction.",
        "correct_answer": "5/6",
        "expected_reasoning": "Find a common denominator ($6$). Convert $\\frac{2}{3} = \\frac{4}{6}$. Then add numerators: $\\frac{4}{6} + \\frac{1}{6} = \\frac{5}{6}$.",
    },
    {
        "question_id": "FRAC-DEV-02",
        "grade_level": 5,
        "main_topic": "Fractions",
        "competency_level": "Developing",
        "question_text": "Calculate $\\frac{3}{4} \\times \\frac{2}{5}$. Write your answer in simplest fraction form.",
        "correct_answer": "3/10",
        "expected_reasoning": "Multiply numerators $3 \\times 2 = 6$ and denominators $4 \\times 5 = 20$. Simplify $\\frac{6}{20} = \\frac{3}{10}$.",
    },
    {
        "question_id": "FRAC-DEV-03",
        "grade_level": 5,
        "main_topic": "Fractions",
        "competency_level": "Developing",
        "question_text": "Evaluate $2\\frac{1}{2} + 1\\frac{1}{4}$. Write your answer as a simplified mixed number or improper fraction.",
        "correct_answer": "15/4",
        "expected_reasoning": "Convert to common denominator: $2\\frac{2}{4} + 1\\frac{1}{4} = 3\\frac{3}{4}$, which as an improper fraction is $\\frac{15}{4}$ (or $3.75$).",
    },
    {
        "question_id": "FRAC-PRO-01",
        "grade_level": 6,
        "main_topic": "Fractions",
        "competency_level": "Proficient",
        "question_text": "Solve $\\frac{3}{4} \\div \\frac{2}{3}$. Give your answer as a simplified fraction.",
        "correct_answer": "9/8",
        "expected_reasoning": "Multiply by the reciprocal of the divisor: $\\frac{3}{4} \\times \\frac{3}{2} = \\frac{9}{8}$.",
    },
    {
        "question_id": "FRAC-PRO-02",
        "grade_level": 6,
        "main_topic": "Fractions",
        "competency_level": "Proficient",
        "question_text": "Maria has $4\\frac{1}{2}$ meters of ribbon. She cuts it into pieces that are each $\\frac{3}{4}$ meter long. How many pieces does she get?",
        "correct_answer": "6",
        "expected_reasoning": "Convert $4\\frac{1}{2} = \\frac{9}{2}$. Divide by $\\frac{3}{4}$: $\\frac{9}{2} \\div \\frac{3}{4} = \\frac{9}{2} \\times \\frac{4}{3} = \\frac{36}{6} = 6$ pieces.",
    },
    {
        "question_id": "FRAC-PRO-03",
        "grade_level": 6,
        "main_topic": "Fractions",
        "competency_level": "Proficient",
        "question_text": "Evaluate $\\left(\\frac{1}{2} + \\frac{1}{3}\\right) \\div \\left(\\frac{5}{6} - \\frac{1}{4}\\right)$. Express as a simplified fraction.",
        "correct_answer": "10/7",
        "expected_reasoning": "Numerator: $\\frac{3}{6} + \\frac{2}{6} = \\frac{5}{6}$. Denominator: $\\frac{10}{12} - \\frac{3}{12} = \\frac{7}{12}$. Then $\\frac{5}{6} \\div \\frac{7}{12} = \\frac{5}{6} \\times \\frac{12}{7} = \\frac{10}{7}$.",
    },

    # Topic 3: Decimals
    {
        "question_id": "DEC-BEG-01",
        "grade_level": 4,
        "main_topic": "Decimals",
        "competency_level": "Beginning",
        "question_text": "What is $0.6 + 0.3$?",
        "correct_answer": "0.9",
        "expected_reasoning": "Align decimal points and add the tenths: $6 + 3 = 9$ tenths, giving $0.9$.",
    },
    {
        "question_id": "DEC-BEG-02",
        "grade_level": 4,
        "main_topic": "Decimals",
        "competency_level": "Beginning",
        "question_text": "Which is greater: $0.45$ or $0.5$? Enter the greater number.",
        "correct_answer": "0.5",
        "expected_reasoning": "Rewrite $0.5$ as $0.50$. Comparing hundredths, $50 > 45$, so $0.5$ is greater than $0.45$.",
    },
    {
        "question_id": "DEC-BEG-03",
        "grade_level": 4,
        "main_topic": "Decimals",
        "competency_level": "Beginning",
        "question_text": "Express the fraction $\\frac{1}{4}$ as a decimal.",
        "correct_answer": "0.25",
        "expected_reasoning": "Divide $1$ by $4$: $1 \\div 4 = 0.25$.",
    },
    {
        "question_id": "DEC-DEV-01",
        "grade_level": 5,
        "main_topic": "Decimals",
        "competency_level": "Developing",
        "question_text": "Calculate $14.25 + 3.8$.",
        "correct_answer": "18.05",
        "expected_reasoning": "Align by decimal place: $14.25 + 3.80 = 18.05$.",
    },
    {
        "question_id": "DEC-DEV-02",
        "grade_level": 5,
        "main_topic": "Decimals",
        "competency_level": "Developing",
        "question_text": "Multiply $2.4 \\times 1.5$.",
        "correct_answer": "3.6",
        "expected_reasoning": "Multiply without decimals: $24 \\times 15 = 360$. Place two decimal digits: $3.60 = 3.6$.",
    },
    {
        "question_id": "DEC-DEV-03",
        "grade_level": 5,
        "main_topic": "Decimals",
        "competency_level": "Developing",
        "question_text": "Subtract $10 - 4.65$.",
        "correct_answer": "5.35",
        "expected_reasoning": "Rewrite as $10.00 - 4.65$: regroup to subtract hundredths and tenths to get $5.35$.",
    },
    {
        "question_id": "DEC-PRO-01",
        "grade_level": 6,
        "main_topic": "Decimals",
        "competency_level": "Proficient",
        "question_text": "Evaluate $7.56 \\div 0.9$.",
        "correct_answer": "8.4",
        "expected_reasoning": "Shift decimal one place to make the divisor a whole number: $75.6 \\div 9 = 8.4$.",
    },
    {
        "question_id": "DEC-PRO-02",
        "grade_level": 6,
        "main_topic": "Decimals",
        "competency_level": "Proficient",
        "question_text": "A kilogram of mangoes costs $135.50$ pesos. If Carlos buys $3.5$ kg, how much does he pay in pesos?",
        "correct_answer": "474.25",
        "expected_reasoning": "Multiply cost per kg by weight: $135.50 \\times 3.5 = 474.25$ pesos.",
    },
    {
        "question_id": "DEC-PRO-03",
        "grade_level": 6,
        "main_topic": "Decimals",
        "competency_level": "Proficient",
        "question_text": "Calculate $(4.2 \\times 1.8) \\div 0.12$.",
        "correct_answer": "63",
        "expected_reasoning": "First multiply: $4.2 \\times 1.8 = 7.56$. Then divide by $0.12$: $7.56 \\div 0.12 = 756 \\div 12 = 63$.",
    },

    # Topic 4: Measurement
    {
        "question_id": "MEAS-BEG-01",
        "grade_level": 4,
        "main_topic": "Measurement",
        "competency_level": "Beginning",
        "question_text": "How many centimeters (cm) are in $3$ meters (m)?",
        "correct_answer": "300",
        "expected_reasoning": "Since $1$ meter $= 100$ centimeters, $3$ meters $= 3 \\times 100 = 300\\text{ cm}$.",
    },
    {
        "question_id": "MEAS-BEG-02",
        "grade_level": 4,
        "main_topic": "Measurement",
        "competency_level": "Beginning",
        "question_text": "A rectangular bookmark is $15\\text{ cm}$ long and $4\\text{ cm}$ wide. What is its perimeter in cm?",
        "correct_answer": "38",
        "expected_reasoning": "Perimeter is $2 \\times (\\text{length} + \\text{width}) = 2 \\times (15 + 4) = 2 \\times 19 = 38\\text{ cm}$.",
    },
    {
        "question_id": "MEAS-BEG-03",
        "grade_level": 4,
        "main_topic": "Measurement",
        "competency_level": "Beginning",
        "question_text": "How many grams are in $2$ kilograms?",
        "correct_answer": "2000",
        "expected_reasoning": "There are $1,000$ grams in $1$ kilogram, so $2\\text{ kg} = 2 \\times 1000 = 2000\\text{ g}$.",
    },
    {
        "question_id": "MEAS-DEV-01",
        "grade_level": 5,
        "main_topic": "Measurement",
        "competency_level": "Developing",
        "question_text": "A rectangular vegetable plot is $8\\text{ m}$ long and $5.5\\text{ m}$ wide. What is its area in square meters?",
        "correct_answer": "44",
        "expected_reasoning": "Area of rectangle is $\\text{length} \\times \\text{width} = 8 \\times 5.5 = 44\\text{ m}^2$.",
    },
    {
        "question_id": "MEAS-DEV-02",
        "grade_level": 5,
        "main_topic": "Measurement",
        "competency_level": "Developing",
        "question_text": "A water tank holds $3.5$ liters of water. How many milliliters (mL) is this?",
        "correct_answer": "3500",
        "expected_reasoning": "Since $1\\text{ L} = 1000\\text{ mL}$, $3.5 \\times 1000 = 3500\\text{ mL}$.",
    },
    {
        "question_id": "MEAS-DEV-03",
        "grade_level": 5,
        "main_topic": "Measurement",
        "competency_level": "Developing",
        "question_text": "What is the volume of a rectangular prism with length $6\\text{ cm}$, width $4\\text{ cm}$, and height $5\\text{ cm}$ in $\\text{cm}^3$?",
        "correct_answer": "120",
        "expected_reasoning": "Volume $= \\text{length} \\times \\text{width} \\times \\text{height} = 6 \\times 4 \\times 5 = 120\\text{ cm}^3$.",
    },
    {
        "question_id": "MEAS-PRO-01",
        "grade_level": 6,
        "main_topic": "Measurement",
        "competency_level": "Proficient",
        "question_text": "A running track has a circular inner field with a radius of $14\\text{ meters}$. Using $\\pi \\approx \\frac{22}{7}$, what is the circumference of the circle in meters?",
        "correct_answer": "88",
        "expected_reasoning": "Circumference $C = 2\\pi r = 2 \\times \\frac{22}{7} \\times 14 = 2 \\times 22 \\times 2 = 88\\text{ meters}$.",
    },
    {
        "question_id": "MEAS-PRO-02",
        "grade_level": 6,
        "main_topic": "Measurement",
        "competency_level": "Proficient",
        "question_text": "A rectangular prism has a base area of $48\\text{ cm}^2$ and a volume of $384\\text{ cm}^3$. What is its height in cm?",
        "correct_answer": "8",
        "expected_reasoning": "Height $= \\text{Volume} \\div \\text{Base Area} = 384 \\div 48 = 8\\text{ cm}$.",
    },
    {
        "question_id": "MEAS-PRO-03",
        "grade_level": 6,
        "main_topic": "Measurement",
        "competency_level": "Proficient",
        "question_text": "A cylindrical tank has a radius of $7\\text{ m}$ and height of $10\\text{ m}$. Using $\\pi \\approx \\frac{22}{7}$, what is its volume in cubic meters?",
        "correct_answer": "1540",
        "expected_reasoning": "Volume $= \\pi r^2 h = \\frac{22}{7} \\times 7^2 \\times 10 = \\frac{22}{7} \\times 49 \\times 10 = 22 \\times 7 \\times 10 = 1540\\text{ m}^3$.",
    },

    # Topic 5: Geometry
    {
        "question_id": "GEOM-BEG-01",
        "grade_level": 4,
        "main_topic": "Geometry",
        "competency_level": "Beginning",
        "question_text": "How many degrees are in a right angle?",
        "correct_answer": "90",
        "expected_reasoning": "A right angle is defined as exactly $90^\\circ$.",
    },
    {
        "question_id": "GEOM-BEG-02",
        "grade_level": 4,
        "main_topic": "Geometry",
        "competency_level": "Beginning",
        "question_text": "How many total sides does a regular hexagon have?",
        "correct_answer": "6",
        "expected_reasoning": "A hexagon by definition has $6$ sides.",
    },
    {
        "question_id": "GEOM-BEG-03",
        "grade_level": 4,
        "main_topic": "Geometry",
        "competency_level": "Beginning",
        "question_text": "A square has a side length of $7\\text{ cm}$. What is its perimeter in cm?",
        "correct_answer": "28",
        "expected_reasoning": "Perimeter of a square is $4 \\times \\text{side} = 4 \\times 7 = 28\\text{ cm}$.",
    },
    {
        "question_id": "GEOM-DEV-01",
        "grade_level": 5,
        "main_topic": "Geometry",
        "competency_level": "Developing",
        "question_text": "Two angles in a triangle measure $55^\\circ$ and $65^\\circ$. What is the measure of the third angle in degrees?",
        "correct_answer": "60",
        "expected_reasoning": "The sum of interior angles in a triangle is $180^\\circ$. Third angle $= 180 - (55 + 65) = 180 - 120 = 60^\\circ$.",
    },
    {
        "question_id": "GEOM-DEV-02",
        "grade_level": 5,
        "main_topic": "Geometry",
        "competency_level": "Developing",
        "question_text": "What is the area of a right triangle with base $10\\text{ cm}$ and height $8\\text{ cm}$ in $\\text{cm}^2$?",
        "correct_answer": "40",
        "expected_reasoning": "Area of a triangle $= \\frac{1}{2} \\times \\text{base} \\times \\text{height} = \\frac{1}{2} \\times 10 \\times 8 = 40\\text{ cm}^2$.",
    },
    {
        "question_id": "GEOM-DEV-03",
        "grade_level": 5,
        "main_topic": "Geometry",
        "competency_level": "Developing",
        "question_text": "Two supplementary angles add up to $180^\\circ$. If one angle measures $115^\\circ$, what does the other angle measure in degrees?",
        "correct_answer": "65",
        "expected_reasoning": "Supplementary angles sum to $180^\\circ$, so the other angle is $180 - 115 = 65^\\circ$.",
    },
    {
        "question_id": "GEOM-PRO-01",
        "grade_level": 6,
        "main_topic": "Geometry",
        "competency_level": "Proficient",
        "question_text": "What is the sum of the interior angles of a regular pentagon (in degrees)?",
        "correct_answer": "540",
        "expected_reasoning": "Formula is $(n - 2) \\times 180^\\circ$. For a pentagon ($n = 5$): $(5 - 2) \\times 180 = 3 \\times 180 = 540^\\circ$.",
    },
    {
        "question_id": "GEOM-PRO-02",
        "grade_level": 6,
        "main_topic": "Geometry",
        "competency_level": "Proficient",
        "question_text": "A circle has a diameter of $20\\text{ cm}$. What is its area in $\\text{cm}^2$? (Use $\\pi \\approx 3.14$)",
        "correct_answer": "314",
        "expected_reasoning": "Radius $r = 20 \\div 2 = 10\\text{ cm}$. Area $= \\pi r^2 = 3.14 \\times 10^2 = 3.14 \\times 100 = 314\\text{ cm}^2$.",
    },
    {
        "question_id": "GEOM-PRO-03",
        "grade_level": 6,
        "main_topic": "Geometry",
        "competency_level": "Proficient",
        "question_text": "A trapezoid has parallel bases of $12\\text{ cm}$ and $8\\text{ cm}$, and a height of $6\\text{ cm}$. What is its area in $\\text{cm}^2$?",
        "correct_answer": "60",
        "expected_reasoning": "Area $= \\frac{a + b}{2} \\times h = \\frac{12 + 8}{2} \\times 6 = 10 \\times 6 = 60\\text{ cm}^2$.",
    },

    # Topic 6: Patterns & Problem-Solving
    {
        "question_id": "PATS-BEG-01",
        "grade_level": 4,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Beginning",
        "question_text": "What is the next number in the sequence: $4, 8, 12, 16, \\dots$?",
        "correct_answer": "20",
        "expected_reasoning": "The pattern adds $4$ each time ($+4$). Thus $16 + 4 = 20$.",
    },
    {
        "question_id": "PATS-BEG-02",
        "grade_level": 4,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Beginning",
        "question_text": "Find the missing number in the pattern: $50, 45, 40, \\underline{\\quad}, 30$.",
        "correct_answer": "35",
        "expected_reasoning": "The pattern decreases by $5$ each step ($-5$). $40 - 5 = 35$.",
    },
    {
        "question_id": "PATS-BEG-03",
        "grade_level": 4,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Beginning",
        "question_text": "If $3$ apples cost $45$ pesos, how much do $5$ apples cost in pesos?",
        "correct_answer": "75",
        "expected_reasoning": "Cost per apple $= 45 \\div 3 = 15$ pesos. For $5$ apples: $5 \\times 15 = 75$ pesos.",
    },
    {
        "question_id": "PATS-DEV-01",
        "grade_level": 5,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Developing",
        "question_text": "What is the next term in the geometric sequence: $3, 6, 12, 24, \\dots$?",
        "correct_answer": "48",
        "expected_reasoning": "Each term is multiplied by $2$ (ratio $= 2$). Next term is $24 \\times 2 = 48$.",
    },
    {
        "question_id": "PATS-DEV-02",
        "grade_level": 5,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Developing",
        "question_text": "A number pattern follows the rule $y = 3x + 2$. What is the value of $y$ when $x = 7$?",
        "correct_answer": "23",
        "expected_reasoning": "Substitute $x = 7$ into the rule: $3(7) + 2 = 21 + 2 = 23$.",
    },
    {
        "question_id": "PATS-DEV-03",
        "grade_level": 5,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Developing",
        "question_text": "The sum of three consecutive whole numbers is $72$. What is the middle number?",
        "correct_answer": "24",
        "expected_reasoning": "Let the numbers be $n - 1, n, n + 1$. Their sum is $3n = 72 \\implies n = 24$.",
    },
    {
        "question_id": "PATS-PRO-01",
        "grade_level": 6,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Proficient",
        "question_text": "In a sequence where the $n$-th term is given by $a_n = n^2 + 2n$, what is the $6$-th term?",
        "correct_answer": "48",
        "expected_reasoning": "For $n = 6$: $a_6 = 6^2 + 2(6) = 36 + 12 = 48$.",
    },
    {
        "question_id": "PATS-PRO-02",
        "grade_level": 6,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Proficient",
        "question_text": "A car travels at an average speed of $60\\text{ km/h}$ for $2.5$ hours and then $80\\text{ km/h}$ for $1.5$ hours. What is the total distance traveled in kilometers?",
        "correct_answer": "270",
        "expected_reasoning": "Part 1 distance: $60 \\times 2.5 = 150\\text{ km}$. Part 2 distance: $80 \\times 1.5 = 120\\text{ km}$. Total distance: $150 + 120 = 270\\text{ km}$.",
    },
    {
        "question_id": "PATS-PRO-03",
        "grade_level": 6,
        "main_topic": "Patterns & Problem-Solving",
        "competency_level": "Proficient",
        "question_text": "The ratio of boys to girls in a math club is $3:5$. If there are $40$ members in total, how many girls are in the club?",
        "correct_answer": "25",
        "expected_reasoning": "Total parts $= 3 + 5 = 8$. Each part represents $40 \\div 8 = 5$ members. Girls $= 5 \\times 5 = 25$.",
    },
]


def seed_questions(db_path: str = DATABASE_URL) -> int:
    """Seed initial questions into the database if empty or missing items.
    
    Returns the count of questions inserted.
    """
    init_db(db_path)
    inserted = 0
    with db_session(db_path) as conn:
        cursor = conn.cursor()
        for q in SAMPLE_QUESTIONS:
            cursor.execute(
                """
                INSERT OR IGNORE INTO questions (
                    question_id, grade_level, main_topic, competency_level,
                    question_text, correct_answer, expected_reasoning
                ) VALUES (?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    q["question_id"],
                    q["grade_level"],
                    q["main_topic"],
                    q["competency_level"],
                    q["question_text"],
                    q["correct_answer"],
                    q["expected_reasoning"],
                ),
            )
            if cursor.rowcount > 0:
                inserted += 1
    return inserted


def get_available_topics(db_path: str = DATABASE_URL) -> list[str]:
    """Query distinct available math topics from the database."""
    init_db(db_path)
    with db_session(db_path) as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT DISTINCT main_topic FROM questions ORDER BY main_topic ASC;")
        rows = cursor.fetchall()
        return [row["main_topic"] for row in rows]


def get_questions_by_topic_and_tier(
    topic: str,
    tier: str,
    db_path: str = DATABASE_URL,
) -> list[dict[str, Any]]:
    """Fetch questions for a given topic and competency tier."""
    with db_session(db_path) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT question_id, grade_level, main_topic, competency_level,
                   question_text, correct_answer, expected_reasoning
            FROM questions
            WHERE main_topic = ? AND competency_level = ?
            ORDER BY question_id ASC;
            """,
            (topic, tier),
        )
        return [dict(row) for row in cursor.fetchall()]


def create_test_session(
    session_id: str,
    student_id: str,
    student_name: str,
    main_topic: str,
    db_path: str = DATABASE_URL,
) -> None:
    """Record a new test session starting now."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session(db_path) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO test_sessions (
                session_id, student_id, student_name, main_topic, start_time
            ) VALUES (?, ?, ?, ?, ?);
            """,
            (session_id, student_id, student_name, main_topic, now_iso),
        )


def finalize_test_session(
    session_id: str,
    final_tier: str,
    db_path: str = DATABASE_URL,
) -> None:
    """Mark a test session as completed with end_time and final achieved tier."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session(db_path) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            UPDATE test_sessions
            SET end_time = ?, final_competency_tier = ?
            WHERE session_id = ?;
            """,
            (now_iso, final_tier, session_id),
        )


def record_student_response(
    response_id: str,
    session_id: str,
    question_id: str,
    student_answer: str,
    student_explanation: str,
    numerical_correctness: bool,
    reasoning_quality_score: float,
    assigned_tier: str,
    db_path: str = DATABASE_URL,
) -> None:
    """Insert a student dual-input response into the student_responses table."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with db_session(db_path) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            INSERT INTO student_responses (
                response_id, session_id, question_id, student_answer,
                student_explanation, numerical_correctness, reasoning_quality_score,
                assigned_tier, timestamp
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                response_id,
                session_id,
                question_id,
                student_answer,
                student_explanation,
                1 if numerical_correctness else 0,
                reasoning_quality_score,
                assigned_tier,
                now_iso,
            ),
        )


def get_session_responses(
    session_id: str,
    db_path: str = DATABASE_URL,
) -> list[dict[str, Any]]:
    """Retrieve all responses for a given session with joined question details."""
    with db_session(db_path) as conn:
        cursor = conn.cursor()
        cursor.execute(
            """
            SELECT 
                r.response_id,
                r.session_id,
                r.question_id,
                r.student_answer,
                r.student_explanation,
                r.numerical_correctness,
                r.reasoning_quality_score,
                r.assigned_tier,
                r.timestamp,
                q.question_text,
                q.correct_answer,
                q.expected_reasoning,
                q.grade_level,
                q.main_topic
            FROM student_responses r
            JOIN questions q ON r.question_id = q.question_id
            WHERE r.session_id = ?
            ORDER BY r.timestamp ASC;
            """,
            (session_id,),
        )
        return [dict(row) for row in cursor.fetchall()]


if __name__ == "__main__":
    # Self-test initialization and seeding
    print("Initializing MathGauge database...")
    init_db()
    inserted_count = seed_questions()
    print(f"Seeded {inserted_count} questions.")
    topics = get_available_topics()
    print(f"Available topics: {topics}")