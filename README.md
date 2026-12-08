# MathGauge

Diagnostic mathematics assessment for Philippine public elementary learners in Grades 5 and 6.

## Full-version demo

The `mathgauge/full-version` branch includes adaptive learner practice, a teacher workspace, an item bank, fixed-order custom tests, and CSV reports. The frontend runs locally with synthetic data and npm. The FastAPI and Streamlit prototypes are also available in the repository.

### Start locally

Install Git and Node.js with npm. Node.js 24 was used for local verification.

```bash
git clone --branch mathgauge/full-version https://github.com/Yukikazei01/Mathgauge.git
cd Mathgauge/frontend
npm ci
npm run dev
```

If you already cloned the repository, run `git fetch origin` and `git switch mathgauge/full-version`, then run the npm commands from `frontend`. Open [MathGauge](http://localhost:3847).

### Try a custom test

1. Choose **Teacher sign in**, then **Sign in as demo teacher**.
2. Open **Custom tests**, enter a name, choose one topic, and select item-bank questions. Set their order and the attempt limit. The default is one attempt per participant code.
3. Publish the test and share its code or learner link. Learners enter the code and their assigned synthetic participant code, such as `MG-101`, in [learner onboarding](http://localhost:3847/student/onboarding).
4. For a quick Fractions test, use the answer `3/4` for `1/2 + 1/4` and `3 3/4` for `1 1/2 + 2 1/4`, with a sample written explanation for each. Find completed attempts in the publishing teacher’s dashboard.

Every attempt uses the published question order. Starting a test uses an attempt, including when the learner ends early. Resuming in the same browser uses the existing attempt. The demo’s codes and results reset on server restart or when the publishing workspace expires.

### Setup help

- Run `npm ci` from `frontend`, where `package-lock.json` lives.
- If port 3847 is occupied, stop the process using it or run `npx next dev --turbopack --port 3848` and open that port.
- Both browsers must connect to the same running demo server to share a test. `localhost` refers to the device running that browser.

See the [frontend README](./frontend/README.md) for walkthroughs, tests, and production-build setup, and [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for the architecture and proposed FastAPI integration.

## Streamlit prototype pipeline

The original SQLite and Streamlit assessment lives at the repository root. Use the `mathgauge/streamlit-ladder-pipeline` branch to work on that version:

```bash
git fetch origin
git switch mathgauge/streamlit-ladder-pipeline
```

### 1. Create a virtual environment and install dependencies

Use Python 3.11 or newer.

```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-streamlit.txt
```

Installs `streamlit`, `pandas`, and `plotly`. Optional torch/transformers extras are commented in that file; the evaluators use heuristic fallbacks without them.

### 2. Initialize and seed SQLite

```bash
python database.py
```

Creates `mathgauge.db` and seeds the sample question bank. `streamlit run app.py` also calls `init_db()` / `seed_questions()` on startup.

### 3. Run

```bash
streamlit run app.py
```

### 4. Optional CSV import and export

Set `CSV_PATH` in `ingest.py` to your local responses CSV, then:

```bash
python ingest.py
```

Export `questions`, `test_sessions`, and `student_responses` (edit `DEFAULT_EXPORT_DIR` in `export_csvs.py` if needed):

```bash
python export_csvs.py
```

### 5. Tests

```bash
python3 -m unittest test_pipeline.py
```

### 6. Notes

- Do not commit `mathgauge.db` (gitignored via `*.db`).
- Assessments cap at **10 questions** per session (`MAX_QUESTIONS_PER_SESSION`).
- Dual-input assessment: numerical answer **and** a short English explanation are both required (wla pa tagalog support).
