# MathGauge

AI-assisted diagnostic assessment for Philippine public elementary learners (Grades 4–6). Learners submit a **numerical answer** and a **typed explanation** (English / Filipino / Taglish). MathGauge scores both signals, tags mathematical misconceptions, and builds topic-level competency profiles for teachers.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn-style Radix primitives, Recharts |
| Backend | FastAPI, Pydantic v2, SQLAlchemy 2.0 (async) |
| Database | PostgreSQL 16 + `pgvector` (Docker); SQLite JSON embeddings for local demo |
| AI pipeline | Reasoning quality classifier (0 Flawed / 1 Partial / 2 Sound) + 768-d embeddings for misconception cosine matching. Default `AI_MODE=heuristic` (no heavy model download). Set `AI_MODE=transformers` when XLM-RoBERTa / SBERT checkpoints are available. |

## Project layout

```
backend/          FastAPI app (routers, services, models, schemas, ai)
frontend/         Next.js web app
infra/            Postgres init (pgvector extension)
docker-compose.yml
```

## Quick start (local demo, no Docker)

### API

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=sqlite+aiosqlite:///./mathgauge.db
export CORS_ORIGINS=http://127.0.0.1:3847,http://localhost:3847
uvicorn app.main:app --reload --host 127.0.0.1 --port 8756
```

API docs: http://127.0.0.1:8756/docs

### Web

```bash
cd frontend
npm install
export NEXT_PUBLIC_API_URL=http://127.0.0.1:8756/api/v1
npm run dev
```

Open http://127.0.0.1:3847

## Docker Compose (PostgreSQL + pgvector)

```bash
docker compose up --build
```

- Web: http://localhost:3847  
- API: http://localhost:8000/docs  
- Postgres: `localhost:5432` (`mathgauge` / `mathgauge`)

> Production models should store misconception / submission embeddings in `VECTOR(768)` via pgvector. See `backend/app/db/pgvector_notes.py`. Local demo uses JSON float arrays with in-process cosine similarity so the slice runs without Docker.

## Dual-input evaluation

1. **Numerical** — strict or tolerant parse (`int` / `float` / `fraction`), configured per item.
2. **Reasoning** — quality class 0 / 1 / 2 from explanation text (EN/FIL/Taglish cues).
3. **Misconceptions** — embed explanation → cosine similarity against catalog (threshold configurable).
4. **Competency profile** — rolling averages per learner × topic with teacher recommendations.

## Code conventions

- Every function has an inline docstring / comment describing its role.
- Prefer module separation (routers, services, models, schemas, ai) — no monolithic single files.

## Seed data

On first boot the API seeds topics (fractions, decimals, mult/div, area/perimeter), assessment items, misconception phrases, and three demo learners.

## Tests

```bash
cd backend && source .venv/bin/activate
PYTHONPATH=. python -m pytest tests/ -q
```

(Install `pytest` if needed: `pip install pytest`.)
