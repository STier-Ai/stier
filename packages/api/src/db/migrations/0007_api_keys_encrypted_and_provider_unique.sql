ALTER TABLE api_keys ADD COLUMN encrypted_key TEXT;

WITH ranked AS (
	SELECT
		id,
		ROW_NUMBER() OVER (
			PARTITION BY user_id, provider
			ORDER BY created_at DESC, id DESC
		) AS rn
	FROM provider_keys
)
DELETE FROM provider_keys
WHERE id IN (SELECT id FROM ranked WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS provider_keys_user_provider_uq
ON provider_keys(user_id, provider);
