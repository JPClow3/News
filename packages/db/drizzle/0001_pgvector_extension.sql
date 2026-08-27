-- Ensure the pgvector extension is available for the article_embeddings.embedding column.
-- Neon projects enable this per-project; this statement is a no-op when already present.
CREATE EXTENSION IF NOT EXISTS vector;
