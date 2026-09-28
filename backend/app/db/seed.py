"""Seed curriculum topics, items, misconceptions, and demo learners."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.entities import AssessmentItem, Learner, Misconception, Topic
from app.services.misconceptions import ensure_misconception_embedding

TOPICS = [
    {
        "code": "FRAC-OPS",
        "name": "Fraction Operations",
        "grade_level": 5,
        "description": "Add, subtract, and compare fractions with like and unlike denominators.",
    },
    {
        "code": "DEC-PLACE",
        "name": "Decimal Place Value",
        "grade_level": 4,
        "description": "Read, write, and compare decimals to hundredths.",
    },
    {
        "code": "MULT-DIV",
        "name": "Multi-digit Multiplication & Division",
        "grade_level": 4,
        "description": "Multiply and divide multi-digit whole numbers using place-value strategies.",
    },
    {
        "code": "AREA-PERIM",
        "name": "Area and Perimeter",
        "grade_level": 6,
        "description": "Solve problems involving area and perimeter of rectangles and composite figures.",
    },
]

ITEMS = [
    {
        "topic_code": "FRAC-OPS",
        "prompt_en": "Ana ate 1/4 of a pizza and Ben ate 2/4 of the same pizza. How much of the pizza did they eat altogether?",
        "prompt_fil": "Kumain si Ana ng 1/4 ng pizza at si Ben naman ng 2/4. Magkano ang naiwan nilang kinain nang magkasama?",
        "expected_answer": "3/4",
        "answer_type": "fraction",
        "tolerance_mode": "strict",
        "difficulty": 2,
        "rubric_keywords": ["add", "denominator", "numerator", "dagdag", "kahalintulad", "same", "3/4", "tatlong"],
    },
    {
        "topic_code": "FRAC-OPS",
        "prompt_en": "Compute 2/3 + 1/6. Write your answer in simplest form.",
        "prompt_fil": "Kalkulahin ang 2/3 + 1/6. Isulat ang sagot sa simplest form.",
        "expected_answer": "5/6",
        "answer_type": "fraction",
        "tolerance_mode": "strict",
        "difficulty": 3,
        "rubric_keywords": ["lcd", "denominator", "equivalent", "5/6", "common", "convert"],
    },
    {
        "topic_code": "DEC-PLACE",
        "prompt_en": "Which is greater: 0.45 or 0.5? Write the greater number.",
        "prompt_fil": "Alin ang mas malaki: 0.45 o 0.5? Isulat ang mas malaking bilang.",
        "expected_answer": "0.5",
        "answer_type": "number",
        "tolerance_mode": "tolerant",
        "difficulty": 2,
        "rubric_keywords": ["tenths", "hundredths", "place", "mas malaki", "compare", "0.50"],
    },
    {
        "topic_code": "MULT-DIV",
        "prompt_en": "A school ordered 24 boxes of crayons. Each box has 12 crayons. How many crayons are there in all?",
        "prompt_fil": "May 24 na kahon ng crayons. Bawat kahon ay may 12. Ilan ang crayons lahat?",
        "expected_answer": "288",
        "answer_type": "number",
        "tolerance_mode": "strict",
        "difficulty": 2,
        "rubric_keywords": ["multiply", "times", "24", "12", "product", "paramihin"],
    },
    {
        "topic_code": "AREA-PERIM",
        "prompt_en": "A rectangular garden is 8 meters long and 5 meters wide. What is its area in square meters?",
        "prompt_fil": "Ang hardin ay 8 metro ang haba at 5 metro ang lapad. Ano ang area nito?",
        "expected_answer": "40",
        "answer_type": "number",
        "tolerance_mode": "strict",
        "difficulty": 2,
        "rubric_keywords": ["area", "length", "width", "multiply", "haba", "lapad", "8", "5"],
    },
]

MISCONCEPTIONS = [
    {
        "topic_code": "FRAC-OPS",
        "code": "FRAC-ADD-DENOMS",
        "label": "Adding denominators separately",
        "description": "Learner adds numerators and denominators independently (a/b + c/d = (a+c)/(b+d)).",
        "example_phrases": [
            "idinagdag ko yung numerator at denominator",
            "I added the tops and bottoms",
            "1/4 + 2/4 = 3/8",
            "dagdagin ang ibaba",
        ],
        "remediation_hint": "Use fraction bars with like denominators; emphasize that only numerators combine when denominators match.",
    },
    {
        "topic_code": "FRAC-OPS",
        "code": "FRAC-NO-COMMON-DEN",
        "label": "No common denominator before adding",
        "description": "Learner adds unlike fractions without finding an equivalent common denominator.",
        "example_phrases": [
            "direktang idinagdag kahit iba ang denominator",
            "I just added 2/3 and 1/6 without changing",
            "hindi ko na hinanap ang LCD",
        ],
        "remediation_hint": "Practice converting to equivalent fractions before operating; start with visual area models.",
    },
    {
        "topic_code": "DEC-PLACE",
        "code": "DEC-LONGER-LARGER",
        "label": "Longer decimal looks larger",
        "description": "Learner assumes more digits after the decimal mean a larger value (e.g., 0.45 > 0.5).",
        "example_phrases": [
            "mas mahaba kaya mas malaki",
            "0.45 is bigger because it has more numbers",
            "mas maraming digit",
            "hundredths is more than tenths",
        ],
        "remediation_hint": "Align place-value charts; rewrite 0.5 as 0.50 and compare hundredths.",
    },
    {
        "topic_code": "MULT-DIV",
        "code": "MULT-ADD-CONFUSION",
        "label": "Multiplication treated as addition",
        "description": "Learner adds instead of multiplying when finding total equal groups.",
        "example_phrases": [
            "idinagdag ko lang yung 24 at 12",
            "I added 24 and 12",
            "24 plus 12 equals",
            "dagdag lang",
        ],
        "remediation_hint": "Contrast equal-groups situations with joining; use arrays to show multiplication.",
    },
    {
        "topic_code": "AREA-PERIM",
        "code": "AREA-PERIM-SWAP",
        "label": "Area/perimeter formula swap",
        "description": "Learner computes perimeter when asked for area (or vice versa).",
        "example_phrases": [
            "dinagdag ko yung lahat ng sides",
            "I added length and width then times 2",
            "perimeter kasi",
            "8+5+8+5",
        ],
        "remediation_hint": "Sort word-problem cues: 'cover/space inside' → area; 'fence/around' → perimeter.",
    },
]

LEARNERS = [
    {"display_name": "Mia Santos", "grade_level": 5, "section": "Sampaguita", "language_pref": "taglish"},
    {"display_name": "Jose Reyes", "grade_level": 4, "section": "Rosal", "language_pref": "fil"},
    {"display_name": "Aisha Cruz", "grade_level": 6, "section": "Gumamela", "language_pref": "en"},
]


async def seed_if_empty(session: AsyncSession) -> dict[str, int]:
    """Insert demo topics, items, misconceptions, and learners when the DB is empty."""
    existing = await session.execute(select(Topic).limit(1))
    if existing.scalar_one_or_none():
        return {"seeded": 0}

    topic_by_code: dict[str, Topic] = {}
    for t in TOPICS:
        topic = Topic(**t)
        session.add(topic)
        await session.flush()
        topic_by_code[t["code"]] = topic

    item_count = 0
    for raw in ITEMS:
        topic = topic_by_code[raw["topic_code"]]
        session.add(
            AssessmentItem(
                topic_id=topic.id,
                prompt_en=raw["prompt_en"],
                prompt_fil=raw["prompt_fil"],
                expected_answer=raw["expected_answer"],
                answer_type=raw["answer_type"],
                tolerance_mode=raw["tolerance_mode"],
                difficulty=raw["difficulty"],
                rubric_keywords=raw["rubric_keywords"],
            )
        )
        item_count += 1

    misc_count = 0
    for raw in MISCONCEPTIONS:
        topic = topic_by_code[raw["topic_code"]]
        blob = " ".join([raw["label"], raw["description"], *raw["example_phrases"]])
        session.add(
            Misconception(
                topic_id=topic.id,
                code=raw["code"],
                label=raw["label"],
                description=raw["description"],
                example_phrases=raw["example_phrases"],
                remediation_hint=raw["remediation_hint"],
                embedding=ensure_misconception_embedding(blob),
            )
        )
        misc_count += 1

    for raw in LEARNERS:
        session.add(Learner(**raw))

    await session.flush()
    return {
        "seeded": 1,
        "topics": len(TOPICS),
        "items": item_count,
        "misconceptions": misc_count,
        "learners": len(LEARNERS),
    }
