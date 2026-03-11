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
		emailNotifications: integer('email_notifications', {mode: 'boolean'})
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
		isFree: integer('is_free', {mode: 'boolean'}).notNull().default(false),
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
		stripeCustomerId: text('stripe_customer_id'),
		stripeSubscriptionId: text('stripe_subscription_id'),
		stripePriceId: text('stripe_price_id'),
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

export const supportTickets = sqliteTable(
	'support_tickets',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		subject: text('subject').notNull(),
		category: text('category').notNull().default('general'),
		status: text('status').notNull().default('open'),
		attachmentsJson: text('attachments_json').notNull().default('[]'),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
		updatedAt: integer('updated_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [
		index('support_tickets_user_idx').on(t.userId),
		index('support_tickets_status_idx').on(t.status),
		index('support_tickets_updated_idx').on(t.updatedAt),
	],
)

export const supportTicketReplies = sqliteTable(
	'support_ticket_replies',
	{
		id: text('id').primaryKey(),
		ticketId: text('ticket_id')
			.notNull()
			.references(() => supportTickets.id, {onDelete: 'cascade'}),
		authorUserId: text('author_user_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		authorRole: text('author_role').notNull().default('user'),
		message: text('message').notNull(),
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [
		index('support_ticket_replies_ticket_idx').on(t.ticketId),
		index('support_ticket_replies_author_idx').on(t.authorUserId),
		index('support_ticket_replies_created_idx').on(t.createdAt),
	],
)

export const notifications = sqliteTable(
	'notifications',
	{
		id: text('id').primaryKey(),
		title: text('title').notNull(),
		body: text('body').notNull(),
		type: text('type').notNull().default('info'), // info | warning | success | error
		target: text('target').notNull().default('all'), // all | pro | free
		createdAt: integer('created_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
		expiresAt: integer('expires_at', {mode: 'timestamp_ms'}),
	},
	t => [index('notifications_created_idx').on(t.createdAt)],
)

export const notificationReads = sqliteTable(
	'notification_reads',
	{
		userId: text('user_id')
			.notNull()
			.references(() => users.id, {onDelete: 'cascade'}),
		notificationId: text('notification_id')
			.notNull()
			.references(() => notifications.id, {onDelete: 'cascade'}),
		readAt: integer('read_at', {mode: 'timestamp_ms'})
			.notNull()
			.$defaultFn(() => new Date()),
	},
	t => [index('notification_reads_user_idx').on(t.userId)],
)
