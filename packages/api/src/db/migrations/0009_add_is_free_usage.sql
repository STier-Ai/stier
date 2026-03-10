-- Add is_free column to usage_logs to distinguish free-tier requests
ALTER TABLE usage_logs ADD COLUMN is_free INTEGER NOT NULL DEFAULT 0;
