# MathGauge

AI-assisted diagnostic assessment for Philippine public elementary learners (Grades 4–6), using a Quizizz/Wayground-style room-code workflow.

See [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for architecture, entities, and stack.

## Current slice: teacher decision-support dashboard

- `GET /api/v1/teachers/dashboard` — class-wide topic bands + misconception frequency
- `GET /api/v1/teachers/dashboard/{student_id}` — drill-down with badges, flagged excerpts, remediation tips
- `frontend/src/app/teacher/dashboard/page.tsx` — Recharts bar/pie summary + student modal
