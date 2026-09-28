# MathGauge

AI-assisted diagnostic assessment for Philippine public elementary learners (Grades 4–6), using a Quizizz/Wayground-style room-code workflow.

See [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for architecture, entities, and stack.

## Current slice: competency / diagnostic decision support

- `app/services/competency_engine.py` — topic bands from past N responses:
  - **Mastered:** num correct ≥ 80% AND avg reasoning ≥ 1.5
  - **Developing:** num correct ≥ 60% OR avg reasoning ≥ 1.0
  - **Remedial:** below thresholds or recurring misconception flags
- Misconception → pedagogical action map for teacher recommendations
- `GET /api/v1/teachers/dashboard/{student_id}` — structured diagnostic JSON  
  (`student_id` = Name/LRN string stored as `student_name` at join)
