# MATHGAUGE - PROJECT CONTEXT ARCHITECTURE

## System Overview
MathGauge is an AI-assisted diagnostic assessment system for Philippine public elementary learners (Grades 4–6) operating in a dynamic, Quizizz/Wayground-style workflow:
1. **Teacher Setup:** Teachers/Admins select Grade Levels (4–6) and specific MATATAG curriculum topics. The system auto-pulls matching questions from the item bank and generates a unique 6-character room code (e.g., `MG-8492`).
2. **Student Access:** Students join active quizzes without registering/logging in by entering the 6-character session code along with their Name/LRN on the landing page (`/join`).
3. **Dual-Input Assessment:** Students complete items by providing two inputs per question: a Numerical Solution and a Typed Text Explanation in **English** (scope restricted to English for text reasoning evaluation in the current phase).
4. **Diagnostic Decision Support:** The system automatically checks numerical accuracy, classifies explanation reasoning quality, tags underlying mathematical misconceptions via vector similarity, and displays aggregated diagnostic reports on the teacher dashboard.

## Tech Stack
- **Frontend:** Next.js 14+ (App Router, TypeScript), Tailwind CSS, Shadcn/UI, Recharts
- **Backend:** FastAPI (Python 3.11+), Pydantic v2, SQLAlchemy 2.0 (Async)
- **Database:** PostgreSQL 16 with `pgvector` extension
- **AI Pipeline:**
  * **Numerical Evaluator Engine:** Python math verification service supporting fractions, decimals, and basic tolerance.
  * **Reasoning Quality Classifier:** Transformer model (e.g., fine-tuned `roberta-base` or `bert-base-uncased`) evaluating **English** text explanations -> Predicts 0 (Flawed), 1 (Partial), 2 (Sound).
  * **Semantic Embeddings (SBERT):** Sentence-Transformers (`all-mpnet-base-v2` / `all-MiniLM-L6-v2`) generating 768-dim dense embeddings of English student text for `pgvector` Cosine Similarity misconception matching.
- **Infrastructure:** Docker & Docker Compose

## Database Entities & Relationships
- `User`: Teacher/Admin accounts (email, hashed_password, full_name, role).
- `Item`: MATATAG item bank (grade_level, topic, prompt, expected_numerical, canonical_reasoning).
- `Misconception`: Catalog of error profiles (code, topic, description, prototype_embedding Vector(768)).
- `QuizSession`: Active test rooms created by teachers (session_code [indexed, unique], teacher_id, selected_topics, is_active, created_at).
- `QuizSessionItem`: Junction table linking selected items to a `QuizSession` in sequence.
- `AssessmentResponse`: Student submissions (session_id, student_name, item_id, student_numerical, is_num_correct, student_explanation [English], reasoning_label, misconception_id, timestamp).

## Core Architecture Rules
1. **Code Modularity:** Maintain strict separation of concerns across directories (`/api`, `/services`, `/models`, `/schemas`). Never generate single-file monolithic applications.
2. **English Language Constraint:** The NLP evaluation pipeline strictly processes **English language** text explanations in the current implementation. Include validation to notify users if text is missing or non-English.
3. **Room Code Access Flow:** Students do not need authenticated accounts. Quiz submissions are authorized via active `session_code` lookup.
4. **Vector Search:** All semantic similarity queries for misconception matching must use PostgreSQL `pgvector` cosine distance operators (`<=>`).
5. **API Response Standards:** Enforce clear JSON schemas, standard HTTP status codes, and type-safe Pydantic v2 data validation across all endpoints.

## Build process
This repository is built **step by step**. Implement only the slice requested in each prompt; do not scaffold unrequested layers.

## Frontend-first milestone handoff

The system overview above describes the existing room-based Python API. The Next.js milestone uses a separate synthetic workflow. Its route map and facilitator script are in the [frontend README](frontend/README.md). Nothing in the demo authenticates a real user or evaluates a real model.

### Adapter and source contracts

The UI contracts live in [learner/contract.ts](frontend/src/features/learner/contract.ts), [teacher/contract.ts](frontend/src/features/teacher/contract.ts), [review-contract.ts](frontend/src/features/teacher/review-contract.ts), [item-bank-contract.ts](frontend/src/features/teacher/item-bank-contract.ts), and [report-contract.ts](frontend/src/features/teacher/report-contract.ts). Keep page components on these typed inputs and outcome unions. Replace the server-side mock implementations with FastAPI adapters. Translate API field names and error codes at the boundary, validate response shapes there, and forward only the corresponding public or authorized teacher DTO. Browser forms, labels, and navigation can then stay stable. Keep backend URLs and credentials server-side. The production build exposes the synthetic endpoints only when `MATHGAUGE_DEMO_ENABLED=1` is set at runtime.

The checked-in FastAPI app generates **OpenAPI 3.1** from [the v1 router](backend/app/api/v1/router.py) and its Pydantic models at `/openapi.json`. The route and schema inventory below was checked against `app.openapi()`. The `/api/…` paths in the next table are **proposed**. Reuse the current v1 schemas only where their shape and authorization match.

| Existing OpenAPI path | Precise mismatch |
| --- | --- |
| `POST /api/v1/quizzes/create` | Accepts `teacher_id` as a query parameter, grade 4–6, `selected_topics[]`, and an optional `item_count` with a default of 5 and range of 1–50. Returns a teacher-owned room code. The proposed session starts one participant’s attempt in one topic, with facilitator confirmation, current placement, and an attempt cap of ten. |
| `GET /api/v1/quizzes/join/{session_code}` | Returns session metadata and the selected public prompts with `id`, `grade_level`, `topic`, `prompt`, and `sequence_order`. It omits the key but returns the whole fixed list. The learner UI needs the current item only, its accepted answer format, current position and ladder placement, or a terminal state. |
| `POST /api/v1/assessments/submit` and `POST /api/v1/quizzes/submit` | Both take `session_id`, `student_name`, `item_id`, `student_numerical`, and a required English explanation in `student_explanation`. Both return diagnostic fields including `is_num_correct`, `reasoning_label`, and `misconception_id` to the caller. The new learner contract identifies the attempt by scoped session access, carries a stable submission ID and an explicit blank-explanation confirmation, supports reviewed text and unresolved answers, and returns learner-safe progression only. Do not expose the old response DTO on the learner route. |
| `GET /api/v1/teachers/dashboard` | Returns a recent-response-window class aggregate, competency bands, and misconception frequencies. The UI needs authorized session summaries and distinct completed-session, pending-review, and assessed-participant counts. |
| `GET /api/v1/teachers/dashboard/{student_id}` | Uses the Name/LRN stored as `student_name` for lookup and aggregates recent responses into Mastered, Developing, and Remedial. The proposed profile uses an opaque participant ID and code, all six topics, completed and early-ended session history, review state, and the session ladder. |
| `GET /health` | Liveness only. There are no current public OpenAPI operations for login/logout, student or question management, next/resume/end, teacher session results, review mutations, recommendation decisions, or research export. |

The v1 submission path applies configured numeric tolerance and calls an explanation-only classifier with the legacy Flawed/Partial/Sound taxonomy. Its schema does not make the canonical Correct/Neither/Misunderstanding label, 0–100 reasoning score, calibrated probabilities, model versions, or independent response tier available. The adapter must use a backend contract that supplies these values explicitly. Translating old class names or constructing probabilities in the frontend would hide missing evidence.

### Proposed HTTP operations and minimum fields

API field names below use snake case. The adapter maps these to the TypeScript contracts. Shared shapes used across the table are:

- **Learner state** is either active with `session_id`, topic, placement, position, and current item (`id`, prompt, item grade, answer format), complete with `session_id`, or unavailable. Keep answer keys, expected reasoning, model evidence, and teacher decisions outside this payload.
- **Session summary** carries session ID, participant code, learner grade, topic, status, end reason/time, evaluation mode, initial/final placement, attempted and graded counts, accuracy numerator/denominator, reasoning counts, and review status. A detailed result adds recorded placement history and original response evidence. Original evidence includes stable evidence/item IDs and position, prompt, difficulty, format and key, learner answer and explanation, expected reasoning, Correct/Incorrect/Unclear result, reasoning evidence with availability and provenance, misconception match state/candidates, and nullable response tier. Teacher review and recommendation records remain separate.
- **Mutation receipt** includes saved/duplicate/stale state and the current revision or safe snapshot. An error includes a stable code, retryability, and field-specific errors where applicable. The HTTP statuses below are proposals. The mock currently uses typed outcomes within responses for learner writes and Next.js server actions for teacher writes.

| UI operation or typed method | Proposed route | Minimum request and response |
| --- | --- | --- |
| Teacher sign-in and role restore (`openTeacherDemo`, `getTeacherDemoAccess`) | `POST /api/auth/login`, plus `GET /api/auth/me` | Login accepts production credentials through the approved identity flow. Response establishes an authenticated session and exposes user ID, role and effective access. Session lookup returns the same access view or signed-out/expired state. Demo actions currently accept only a named scenario. |
| Teacher sign-out (`closeTeacherDemo`) | `POST /api/auth/logout` | Authenticated session or refresh-cookie context. Invalidate the server session and return success. Demo sign-out removes the teacher role while preserving the synthetic browser workspace. |
| Dashboard (`getDashboard`) | `GET /api/teachers/dashboard` | Authorized workspace/cohort scope. Returns completed sessions, pending responses, unique assessed participants, and recent session summaries. |
| Roster/filter (`listLearners`) and future registration (`TeacherLearnerRegistration.createLearner`) | `GET /api/students`, `POST /api/students` | GET supports participant-code search, grade, and topic. Returns opaque learner IDs, participant codes, grade, assessed topics, and session counts. POST would accept participant code and grade and return the minimal participant record. Registration has a typed seam but no create form in this milestone. |
| Facilitator onboarding (`learnerService.start`) | `POST /api/sessions` | Participant code, learner grade, topic, and explicit consent/assent recorded confirmation. Return scoped attempt access and the session ID. Record confirmation time server-side. |
| Current item and resume (`learnerService.getSession`), including completion revisit | `GET /api/sessions/{id}/next` | Scoped learner-attempt access and session ID. Returns learner state. GET must be safe to repeat, with no attempt, placement, or streak mutation. A separate resume exchange is needed only if the chosen access design rotates or reissues learner tokens. |
| Submit answer and explanation (`learnerService.submit`) | `POST /api/responses` | Scoped access, session ID, item ID, stable submission ID, answer text, explanation text, and submit-without-explanation confirmation. Return saved/current/rejected plus safe learner state or a field/message. Persist unresolved evidence separately from counted attempts and keep it teacher-only. |
| Confirm end (`learnerService.end`) | `POST /api/sessions/{id}/end` | Scoped access and session ID, with an explicit end confirmation. Return complete idempotently. Keep any existing exhaustion/cap reason when replaying an end on an already closed session. |
| Competency profile (`getLearner`) | `GET /api/students/{id}/profile` | Authorized opaque learner ID. Return learner metadata, six-topic states (including unassessed), session summaries, latest completed source record per topic, and history. Keep early-ended and pending-review evidence distinguishable. |
| Session/results and item evidence (`getSession`, `getItemReview`) | `GET /api/sessions/{id}/results`, optionally `?response_id={id}` | Teacher scope, session ID, and optional response selector. Return authorized original/evaluation evidence, distinct review status/revision and saved decisions, and recommendation reference. Include calibrated probabilities, score, confidence, model and calibration versions, and provenance only when available. |
| Review queue (`listReviews`) | `GET /api/reviews` | Optional session, topic, grade, mode, and status filters. Return participant code, session and evidence IDs, position, evaluation mode, review state/reason, and current revision. |
| Review save (`saveItemReview` with review input) | `POST /api/reviews`, plus `PATCH /api/reviews/{id}` | Create or append a revision for the response. Accept confirm/correct/later, corrected label, misconception verdict, note, expected revision, and mutation ID. Return receipt, saved decision, queue state, and proposal. Resolve author ID and timestamp from the authenticated backend context, even though the demo captures initials. |
| Recommendation preview, approve and edit (`getItemReview`, `saveItemReview` with recommendation input) | `GET /api/recommendations/{id}`, plus `POST /api/recommendations/{id}/decisions` | Return proposal text, basis, source review revision, and any authorized decision. Accept approve/edit, edited text when applicable, expected review/recommendation revision, and mutation ID. Return the original proposal and the separately attributed saved decision. |
| Item bank list and detail (`listItems`, `getItem`) | `GET /api/questions`, plus `GET /api/questions/{id}` | Teacher-only scope, optional topic/item grade/difficulty/review filters. Return actual total and matching item ID, prompt preview, competency, grade, difficulty, review state/checks/revision. Detail adds full prompt, key, expected reasoning and accepted format. |
| Item-bank review and batch (`saveReview`, `markCheckedReviewed`) | `PUT /api/questions/{id}/review`, plus `POST /api/questions/reviews/batch` | Save five named checks, note, intent, and expected revision. Batch takes selected IDs and expected revisions, and marks only checked eligible items, atomically. Return updated states and revisions. |
| Reports preview and CSV (`getResearchReport`) | `GET /api/reports/preview`, `GET /api/reports/export` | Same approved scope, table, topic, evaluation mode and inclusive UTC session-end dates. Preview returns row count and model-evidence quality counts. Export returns UTF-8 CSV and filename from the same validated filters. Preserve distinct original/reviewed values and mode. Use a column allowlist, participant codes and spreadsheet-safe text. |

### Outcome to UI mapping

| Outcome | Learner UI | Teacher UI |
| --- | --- | --- |
| Loading | Starting, saving or ending state disables duplicate actions. The current response stays in the form until acknowledged. | Route loading text and a pending action state for decisions and downloads. Filters and successful applied report selection remain visible. |
| Validation, proposed `422` | Inline participant/grade/topic/facilitator errors; focus goes to the first invalid control. An unreadable or unresolved answer leaves the same position and placement, and the response stays available for editing. A blank explanation first requests explicit confirmation. | Invalid filters leave the last actionable selection where appropriate, or display the invalid range and disable its download. Review and item-check validation keeps the draft and returns focus to the relevant control. |
| Signed-out, forbidden, expired, proposed `401/403/410` | Expired, missing, or out-of-scope attempts show the unavailable view with a new-assessment link. | A signed-out or expired teacher returns to sign-in with the intended route. Wrong roles see an access-forbidden view. Protected export calls return an HTTP error and deliver no CSV. |
| Missing record, proposed `404` | Show the same unavailable attempt view to avoid disclosing record existence. | Learner, session, item, or review detail shows a record-specific missing state and a return link. Empty roster, queue, item list and reports use separate empty results. |
| Retryable failure, proposed network error/`503` | Keep both response fields and the same submission ID for an uncertain retry. The Retry submission control receives focus. A definitive rejection uses a new ID when resubmitted. | Keep review and item-bank drafts and the applied CSV filters. Retry a review with the same mutation ID if the draft and revision did not change. An item-bank conflict requires reloading the saved revision. |
| Duplicate or stale, proposed idempotent replay/`409` | An identical submission ID and payload returns current progression without a second attempt. A conflicting payload or obsolete item reconciles with current state. | A duplicate acknowledgement shows the saved result; a stale review displays the new saved revision and preserves the draft until the teacher explicitly adopts it. Stale batches commit no items. |
| Completed, exhausted or intentionally ended | A complete state routes to the thank-you page. Reopening the assessment after closure routes back to completion; a premature completion link routes to the active item. | Teacher results show cap, exhaustion or early exit and the placement history. Export filters operate on completed and early-ended sessions, while empty matches keep download disabled. |
| Model unavailable | The learner view continues to receive progression only. | Show heuristic/unavailable provenance and no comparable model score. Review remains required on heuristic responses. Report counts separate heuristic evidence from available, partial, or missing model evidence. |

### Backend persistence and authorization

Use Pydantic v2 request and response schemas with constrained grades, topic and status enums, bounded text, and discriminated outcome/evidence types. Define separate learner-public and teacher-authorized schemas. The server must enforce participant-attempt access and membership/tenant scope on teacher, administrator, list, detail, review, mutation and export routes. Derive teacher identity from authentication, including author attribution on item checks and audit data. The demo cookies are synthetic routing state.

Persist participant codes, authorized cohort membership, sessions, facilitator attestations, presented item versions, accepted response receipts, unresolved evidence, and ordered placement events in PostgreSQL through SQLAlchemy. Use Alembic migrations for schema and controlled data changes. Add uniqueness for scoped participant codes and `(session_id, submission_id)`, compare payloads on replay, and guard session mutation with a transaction and a lock or revision check. Commit the accepted response, immutable original evaluation and ordered placement event together. Keep separately versioned teacher reviews and recommendation decisions with authenticated author, server timestamp, reason, source evidence/review version, and revision. A correction must preserve the original result, model artifacts, and historical ladder. Exports should read authorized records using explicit column projections and consistent filters.

Keep learner data, production secrets, and model checkpoints outside the frontend and its fixture repository. Apply retention and export policies to free text and participant records before using real data.

### Model and deployment milestones

Complete independent teacher annotations, measure inter-rater agreement, and record adjudication before using teacher judgments as an evaluation reference. Train with PyTorch and Hugging Face, and use Sentence Transformers for semantic similarity and misconception candidates. Freeze the data split and fit calibration on held-out validation data with scikit-learn or an equivalent reproducible backend workflow. Compare direct highest-probability labels with labels derived from the calibrated score at two-decimal precision against teacher judgments. Report discrimination, confusion and calibration measures separately for familiar questions, held-out questions, and authentic learner responses, with cohort sizes and limitations.

Version the dataset and rubric, item/prompt/explanation input contract, tokenizer, checkpoint, thresholds, calibration artifact, embedding model, seeds, code and dependencies. Persist original logits or evidence references, calibrated probabilities, model/calibration versions, fallback reason, and execution mode. Log heuristic fallback separately and exclude it from model-only evaluation. Define annotation adjudication, threshold changes, and the status of unresolved answers with the thesis team before changing reference rules. Docker and any reverse proxy remain part of the later deployment phase.

Open decisions include the authorization and learner-resume mechanism, participant-code issuance and retention, whether deployment uses `/api` or extends `/api/v1`, canonical blank-explanation and unresolved-answer contracts, calibrated class and threshold provenance, rules for retrospective teacher corrections, and the anonymized export schema. Confirm these with the backend and thesis teams before connecting real data.
