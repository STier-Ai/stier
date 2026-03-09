import {sqliteTable, text, integer, index} from 'drizzle-orm/sqlite-core'

export const users = sqliteTable(
	'users',
	{
		id: text('id').primaryKey(), // nanoid
		email: text('email').notNull().unique(),
		passwordHash: text('password_hash').notNull(),
		githubId: text('github_id'),
		username: text('username'),
		verified: integer('verified', {mode: 'boolean'}).notNull().default(false),
		verifyToken: text('verify_token'),
		totpSecret: text('totp_secret'),
		totpEnabled: integer('totp_enabled', {mode: 'boolean'})
			.notNull()
			.default(false),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
		updatedAt: integer('updated_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [
		index('users_email_idx').on(t.email),
		index('users_github_id_idx').on(t.githubId),
	],
)

export const apiKeys = sqliteTable(
	'api_keys',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		/** The actual stier key prefix shown to users (e.g. "sk-stier-xxxx") */
		keyPrefix: text('key_prefix').notNull(),
		/** SHA-256 hash of the full key — used for fast gateway auth via KV */
		keyHash: text('key_hash').notNull().unique(),
		name: text('name').notNull().default('Default Key'),
		lastUsedAt: integer('last_used_at', {mode: 'timestamp_ms'}),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [
		index('api_keys_user_idx').on(t.userId),
		index('api_keys_hash_idx').on(t.keyHash),
	],
)

export const providerKeys = sqliteTable(
	'provider_keys',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		/** e.g. "openai", "gemini", "anthropic", "openrouter" */
		provider: text('provider').notNull(),
		/** AES-GCM encrypted provider API key */
		encryptedKey: text('encrypted_key').notNull(),
		/** Label shown in UI */
		label: text('label').notNull().default(''),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [index('provider_keys_user_idx').on(t.userId)],
)

export const usageLogs = sqliteTable(
	'usage_logs',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		provider: text('provider').notNull(),
		model: text('model').notNull(),
		promptTokens: integer('prompt_tokens').notNull().default(0),
		completionTokens: integer('completion_tokens').notNull().default(0),
		totalTokens: integer('total_tokens').notNull().default(0),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [index('usage_logs_user_idx').on(t.userId)],
)
