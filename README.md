# MathGauge

AI-assisted diagnostic assessment for Philippine public elementary learners (Grades 4–6), using a Quizizz/Wayground-style room-code workflow.

See [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for architecture, entities, and stack.

## Current slice: backend data foundation

- `docker-compose.yml` — PostgreSQL 16 (`pgvector/pgvector:pg16`) + FastAPI `api` service
- `backend/app/db/session.py` — SQLAlchemy 2.0 async engine / sessions
- `backend/app/models/` — `User`, `Item`, `Misconception` (`Vector(768)`), `QuizSession`, `QuizSessionItem`, `AssessmentResponse`

```bash
docker compose up --build
# API health: http://localhost:8000/health
```

This repo is built **step by step**. Only the requested slice is implemented.
