# MathGauge

AI-assisted diagnostic assessment for Philippine public elementary learners (Grades 4–6), using a Quizizz/Wayground-style room-code workflow.

See [PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md) for architecture, entities, and stack.

## Current slice: AI logic tier

- `app/services/ai_engine.py`
  - `ReasoningClassifier` (singleton) — HuggingFace `xlm-roberta-base` → 0/1/2
  - `MisconceptionMatcher` — `paraphrase-multilingual-mpnet-base-v2` 768-d embeddings + pgvector cosine distance (`<=>`), tag if similarity > 0.70
- `POST /api/v1/assessments/submit` — single flow: numerical + reasoning + misconception
- `POST /api/v1/quizzes/submit` — aliases the same pipeline

Default `AI_MODE=heuristic` boots without downloading torch/HF weights. For production models:

```bash
pip install -r backend/requirements-ai.txt
# set AI_MODE=transformers
```
