# MathGauge

AI-assisted diagnostic assessment for Philippine public elementary learners (Grades 5–6), using a Quizizz/Wayground-style room-code workflow.

See [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for architecture, entities, and stack.

## Current slice: teacher decision-support dashboard

- `GET /api/v1/teachers/dashboard` — class-wide topic bands + misconception frequency
- `GET /api/v1/teachers/dashboard/{student_id}` — drill-down with badges, flagged excerpts, remediation tips
- `frontend/src/app/teacher/dashboard/page.tsx` — Recharts bar/pie summary + student modal

The FastAPI + Next.js slice lives under `backend/` and `frontend/` (PostgreSQL/`pgvector` via `docker-compose.yml`).

## Streamlit prototype pipeline

Local SQLite + Streamlit adaptive assessment at repo root (`app.py`, `database.py`, `adaptive_engine.py`, `evaluators.py`, `dashboard.py`). If those files are missing after clone, they are on `cursor/streamlit-adaptive-pipeline-8078`:

```bash
git fetch origin
git checkout cursor/streamlit-adaptive-pipeline-8078
```

### 1. Prerequisites

- Python 3.11+
- pip
- git

### 2. Clone

GitHub:

```bash
git clone https://github.com/Yukikazei01/Mathgauge.git
cd Mathgauge
git checkout cursor/streamlit-adaptive-pipeline-8078
```

Origin (current source of this checkout):

```bash
git clone https://origin.cursor.com/git/tj-m-cabalar/mathgauge.git
cd mathgauge
```

### 3. Create venv and install deps

```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-streamlit.txt
```

Installs `streamlit`, `pandas`, and `plotly`. Optional torch/transformers extras are commented in that file; the evaluators use heuristic fallbacks without them.

### 4. Initialize / seed SQLite

```bash
python database.py
```

Creates `mathgauge.db` and seeds the sample question bank. `streamlit run app.py` also calls `init_db()` / `seed_questions()` on startup.

### 5. Run

```bash
streamlit run app.py
```

### 6. Optional: ingest CSV / export tables

Set `CSV_PATH` in `ingest.py` to your local responses CSV, then:

```bash
python ingest.py
```

Export `questions`, `test_sessions`, and `student_responses` (edit `DEFAULT_EXPORT_DIR` in `export_csvs.py` if needed):

```bash
python export_csvs.py
```

### 7. Tests

```bash
python3 -m unittest test_pipeline.py
```

### 8. Notes

- Do not commit `mathgauge.db` (gitignored via `*.db`).
- Assessments cap at **10 questions** per session (`MAX_QUESTIONS_PER_SESSION`).
- Dual-input assessment: numerical answer **and** a short English explanation are both required (wla pa tagalog support).
