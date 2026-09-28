# MathGauge

AI-assisted diagnostic assessment for Philippine public elementary learners (Grades 4–6), using a Quizizz/Wayground-style room-code workflow.

See [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for architecture, entities, and stack.

## Current slice: quiz APIs + numerical engine

Schemas, services, and endpoints:

- `POST /api/v1/quizzes/create?teacher_id=...` — create room, auto-pull N items, return `session_code`
- `GET /api/v1/quizzes/join/{session_code}` — public join (prompts only; no keys)
- `POST /api/v1/quizzes/submit` — English check + numerical verify (±0.01 / fraction equivalence) + save

```bash
docker compose up --build
# Docs: http://localhost:8000/docs
# Health: http://localhost:8000/health
```

Demo teacher email (seeded on boot): `teacher@mathgauge.local` — use its `users.id` as `teacher_id` until auth is added.
