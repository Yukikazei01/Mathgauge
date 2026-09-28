# MATHGAUGE - PROJECT CONTEXT ARCHITECTURE

## System Overview
MathGauge is an AI-assisted diagnostic assessment system for Philippine public elementary learners (Grades 4-6). It evaluates dual-input student submissions (Numerical Answer + Typed Text Explanation in EN/FIL/Taglish) to generate topic-level competency profiles, tag mathematical misconceptions, and deliver diagnostic recommendations for teachers.

## Tech Stack
- Frontend: Next.js 14+ (App Router, TypeScript), Tailwind CSS, Shadcn/UI, Recharts
- Backend: FastAPI (Python 3.11+), Pydantic v2, SQLAlchemy 2.0 (Async)
- Database: PostgreSQL 16 with `pgvector` extension
- AI Pipeline:
  * XLM-RoBERTa (`xlm-roberta-base`) -> Reasoning Quality Classifier (0: Flawed, 1: Partial, 2: Sound)
  * Sentence-Transformers (`paraphrase-multilingual-mpnet-base-v2` / SBERT) -> 768-dim Embeddings for pgvector Cosine Similarity Misconception Matching
- Infrastructure: Docker & Docker Compose

## Core Architecture Rules
1. Never generate monolithic single-file code. Maintain clean module separation (routers, services, models, schemas).
2. Database models must use PostgreSQL vector type for embeddings (`pgvector`).
3. Always validate dual inputs: strict/tolerant numerical evaluation + NLP text evaluation.
4. Error handling must return standard JSON API responses with meaningful HTTP status codes.

## Build process
This repository is built **step by step**. Implement only the slice requested in each prompt; do not scaffold unrequested layers.
