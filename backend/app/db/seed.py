"""Demo teacher + MATATAG sample items so quiz create/join can be exercised."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.item import Item
from app.models.user import User, UserRole

DEMO_TEACHER_EMAIL = "teacher@mathgauge.local"

DEMO_ITEMS: list[dict[str, object]] = [
    {
        "grade_level": 4,
        "topic": "Decimal Place Value",
        "prompt": "Which is greater: 0.45 or 0.5? Write the greater number.",
        "expected_numerical": "0.5",
        "canonical_reasoning": "Rewrite 0.5 as 0.50 and compare hundredths: 50 > 45, so 0.5 is greater.",
    },
    {
        "grade_level": 4,
        "topic": "Multi-digit Multiplication",
        "prompt": "A school ordered 24 boxes of crayons. Each box has 12 crayons. How many crayons in all?",
        "expected_numerical": "288",
        "canonical_reasoning": "Multiply 24 by 12 using place value to get 288 crayons.",
    },
    {
        "grade_level": 5,
        "topic": "Fraction Operations",
        "prompt": "Ana ate 1/4 of a pizza and Ben ate 2/4 of the same pizza. How much did they eat altogether?",
        "expected_numerical": "3/4",
        "canonical_reasoning": "Like denominators: add numerators 1+2 to get 3/4.",
    },
    {
        "grade_level": 5,
        "topic": "Fraction Operations",
        "prompt": "Compute 2/3 + 1/6. Write your answer in simplest form.",
        "expected_numerical": "5/6",
        "canonical_reasoning": "Convert 2/3 to 4/6, then add 4/6 + 1/6 = 5/6.",
    },
    {
        "grade_level": 5,
        "topic": "Fraction Operations",
        "prompt": "What is one-half written as a decimal?",
        "expected_numerical": "0.5",
        "canonical_reasoning": "1 divided by 2 equals 0.5, which is equivalent to 1/2.",
    },
    {
        "grade_level": 6,
        "topic": "Area and Perimeter",
        "prompt": "A rectangular garden is 8 meters long and 5 meters wide. What is its area in square meters?",
        "expected_numerical": "40",
        "canonical_reasoning": "Area of a rectangle is length × width: 8 × 5 = 40.",
    },
    {
        "grade_level": 6,
        "topic": "Area and Perimeter",
        "prompt": "A rectangular garden is 8 meters long and 5 meters wide. What is its perimeter in meters?",
        "expected_numerical": "26",
        "canonical_reasoning": "Perimeter = 2 × (length + width) = 2 × (8 + 5) = 26.",
    },
]


async def seed_demo_data(session: AsyncSession) -> dict[str, int | str]:
    """Insert a demo teacher and sample items when the database is empty."""
    existing_teacher = await session.scalar(select(User).where(User.email == DEMO_TEACHER_EMAIL))
    if existing_teacher is None:
        teacher = User(
            email=DEMO_TEACHER_EMAIL,
            hashed_password="demo-not-for-production",
            full_name="Demo Teacher",
            role=UserRole.TEACHER,
        )
        session.add(teacher)
        await session.flush()
        teacher_id = teacher.id
    else:
        teacher_id = existing_teacher.id

    existing_item = await session.scalar(select(Item.id).limit(1))
    items_added = 0
    if existing_item is None:
        for raw in DEMO_ITEMS:
            session.add(Item(**raw))  # type: ignore[arg-type]
            items_added += 1
        await session.flush()

    return {"teacher_id": teacher_id, "items_added": items_added}
