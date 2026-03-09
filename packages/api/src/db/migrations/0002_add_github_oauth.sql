-- Migration: add GitHub OAuth columns to users table
ALTER TABLE users ADD COLUMN github_id TEXT;
ALTER TABLE users ADD COLUMN username TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_github_id_idx ON users (github_id) WHERE github_id IS NOT NULL;
