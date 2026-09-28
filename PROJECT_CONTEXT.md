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
