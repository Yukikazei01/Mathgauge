# MathGauge

AI-assisted diagnostic assessment for Philippine public elementary learners (Grades 4–6), using a Quizizz/Wayground-style room-code workflow.

See [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for architecture, entities, and stack.

## Current slice: Next.js student assessment UI

- Next.js App Router + Tailwind + shadcn/ui in `frontend/`
- `/join` — room code + Name/LRN
- `/student/assess/[item_id]` — MATATAG prompt, dual-input form, character counter, EN/FIL/Taglish hints, submit to `POST /api/v1/assessments/submit`

```bash
# API
cd backend && source .venv/bin/activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Web
cd frontend
npm install
npm run dev
# http://127.0.0.1:3847
```

Or: `docker compose up --build`
