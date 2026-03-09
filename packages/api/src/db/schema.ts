import {
	sqliteTable,
	text,
	integer,
	index,
	uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const users = sqliteTable(
	'users',
	{
		id: text('id').primaryKey(),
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
		referralCode: text('referral_code').unique(),
		role: text('role').notNull().default('user'),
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
		index('users_referral_code_idx').on(t.referralCode),
	],
)

export const referrals = sqliteTable(
	'referrals',
	{
		id: text('id').primaryKey(),
		referrerId: text('referrer_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		referredUserId: text('referred_user_id')
			.notNull()
			.unique()
			.references(() => users.id, {onDelete: 'cascade'}),
		rewardGranted: integer('reward_granted', {mode: 'boolean'})
			.notNull()
			.default(false),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [
		index('referrals_referrer_idx').on(t.referrerId),
		index('referrals_referred_idx').on(t.referredUserId),
	],
)

export const apiKeys = sqliteTable(
	'api_keys',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		keyPrefix: text('key_prefix').notNull(),
		keyHash: text('key_hash').notNull().unique(),
		encryptedKey: text('encrypted_key'),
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
		provider: text('provider').notNull(),
		encryptedKey: text('encrypted_key').notNull(),
		label: text('label').notNull().default(''),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [
		index('provider_keys_user_idx').on(t.userId),
		uniqueIndex('provider_keys_user_provider_uq').on(t.userId, t.provider),
	],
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

export const subscriptions = sqliteTable(
	'subscriptions',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		plan: text('plan').notNull().default('free'),
		status: text('status').notNull().default('active'),
		paypalSubscriptionId: text('paypal_subscription_id'),
		paypalPlanId: text('paypal_plan_id'),
		currentPeriodStart: integer('current_period_start', {mode: 'timestamp_ms'}),
		currentPeriodEnd: integer('current_period_end', {mode: 'timestamp_ms'}),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
		updatedAt: integer('updated_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [index('subscriptions_user_idx').on(t.userId)],
)
