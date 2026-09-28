"""
# MathGauge — PostgreSQL + pgvector schema note
#
# For production Docker deployments, replace Misconception.embedding / Submission.embedding
# JSON columns with pgvector VECTOR(768), e.g.:
#
#   CREATE EXTENSION IF NOT EXISTS vector;
#   ALTER TABLE misconceptions ALTER COLUMN embedding TYPE vector(768)
#     USING embedding::text::vector;
#
# And install: pip install pgvector
# SQLAlchemy:
#   from pgvector.sqlalchemy import Vector
#   embedding = mapped_column(Vector(768))
#
# Local demo mode uses SQLite + JSON embeddings with in-process cosine similarity
# so the thesis slice runs without Docker.
"""
