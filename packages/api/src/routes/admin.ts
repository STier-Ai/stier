import {eq, desc, sql, like, and, gte, or} from 'drizzle-orm'
import {adminMiddleware} from '../middleware/admin'
import {hashPassword} from '@stier-ai/util/crypto'
import {upsertSubscription} from './subscriptions'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {Hono} from 'hono'

export const adminRouter = new Hono<{Bindings: Env; Variables: Variables}>()

adminRouter.use('/*', jwtMiddleware, adminMiddleware)

/** GET /admin/stats — overview metrics */
adminRouter.get('/stats', async c => {
	const db = getDb(c.env.DB)

	const todayStart = new Date()
	todayStart.setHours(0, 0, 0, 0)
	const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

	const [totalUsersRow] = await db
		.select({count: sql<number>`count(*)`})
		.from(schema.users)

	const [totalRequestsRow] = await db
		.select({count: sql<number>`count(*)`})
		.from(schema.usageLogs)

	const [requestsTodayRow] = await db
		.select({count: sql<number>`count(*)`})
		.from(schema.usageLogs)
		.where(gte(schema.usageLogs.createdAt, todayStart))

	const [activeUsersRow] = await db
		.select({count: sql<number>`count(distinct ${schema.usageLogs.userId})`})
		.from(schema.usageLogs)
		.where(gte(schema.usageLogs.createdAt, sevenDaysAgo))

	const topProviders = await db
		.select({
			provider: schema.usageLogs.provider,
			count: sql<number>`count(*)`,
			totalTokens: sql<number>`sum(${schema.usageLogs.totalTokens})`,
		})
		.from(schema.usageLogs)
		.groupBy(schema.usageLogs.provider)
		.orderBy(desc(sql`count(*)`))
		.limit(5)

	return c.json({
		totalUsers: totalUsersRow?.count ?? 0,
		totalRequests: totalRequestsRow?.count ?? 0,
		requestsToday: requestsTodayRow?.count ?? 0,
		activeUsers7d: activeUsersRow?.count ?? 0,
		topProviders,
	})
})

/** GET /admin/users?page&limit&search — paginated user list */
adminRouter.get('/users', async c => {
	const page = Math.max(1, Number(c.req.query('page') ?? '1'))
	const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? '20')))
	const search = c.req.query('search')?.trim()
	const offset = (page - 1) * limit

	const db = getDb(c.env.DB)

	const whereClause = search
		? like(schema.users.email, `%${search}%`)
		: undefined

	const users = await db
		.select({
			id: schema.users.id,
			email: schema.users.email,
			username: schema.users.username,
			role: schema.users.role,
			verified: schema.users.verified,
			totpEnabled: schema.users.totpEnabled,
			createdAt: schema.users.createdAt,
		})
		.from(schema.users)
		.where(whereClause)
		.orderBy(desc(schema.users.createdAt))
		.limit(limit)
		.offset(offset)

	const [totalRow] = await db
		.select({count: sql<number>`count(*)`})
		.from(schema.users)
		.where(whereClause)

	// Attach per-user key count and request count
	const userIds = users.map(u => u.id)
	const keyCounts: Record<string, number> = {}
	const requestCounts: Record<string, number> = {}

	if (userIds.length > 0) {
		const keyCountRows = await db
			.select({
				userId: schema.apiKeys.userId,
				count: sql<number>`count(*)`,
			})
			.from(schema.apiKeys)
			.groupBy(schema.apiKeys.userId)

		const requestCountRows = await db
			.select({
				userId: schema.usageLogs.userId,
				count: sql<number>`count(*)`,
			})
			.from(schema.usageLogs)
			.groupBy(schema.usageLogs.userId)

		for (const row of keyCountRows) keyCounts[row.userId] = row.count
		for (const row of requestCountRows) requestCounts[row.userId] = row.count
	}

	const enriched = users.map(u => ({
		...u,
		keyCount: keyCounts[u.id] ?? 0,
		requestCount: requestCounts[u.id] ?? 0,
	}))

	return c.json({
		users: enriched,
		total: totalRow?.count ?? 0,
		page,
		limit,
		pages: Math.ceil((totalRow?.count ?? 0) / limit),
	})
})

/** GET /admin/users/:id — full user detail */
adminRouter.get('/users/:id', async c => {
	const userId = c.req.param('id')
	const db = getDb(c.env.DB)

	const user = await db
		.select()
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()

	if (!user) return c.json({error: 'User not found'}, 404)

	const [keys, providers, recentLogs] = await Promise.all([
		db
			.select({
				id: schema.apiKeys.id,
				name: schema.apiKeys.name,
				keyPrefix: schema.apiKeys.keyPrefix,
				lastUsedAt: schema.apiKeys.lastUsedAt,
				createdAt: schema.apiKeys.createdAt,
			})
			.from(schema.apiKeys)
			.where(eq(schema.apiKeys.userId, userId))
			.orderBy(desc(schema.apiKeys.createdAt)),
		db
			.select({
				id: schema.providerKeys.id,
				provider: schema.providerKeys.provider,
				label: schema.providerKeys.label,
				createdAt: schema.providerKeys.createdAt,
			})
			.from(schema.providerKeys)
			.where(eq(schema.providerKeys.userId, userId)),
		db
			.select()
			.from(schema.usageLogs)
			.where(eq(schema.usageLogs.userId, userId))
			.orderBy(desc(schema.usageLogs.createdAt))
			.limit(20),
	])

	return c.json({
		user: {
			id: user.id,
			email: user.email,
			username: user.username,
			role: user.role,
			verified: user.verified,
			totpEnabled: user.totpEnabled,
			createdAt: user.createdAt,
			updatedAt: user.updatedAt,
		},
		keys,
		providers,
		recentLogs,
	})
})

/** PATCH /admin/users/:id — update user fields */
adminRouter.patch('/users/:id', async c => {
	const userId = c.req.param('id')
	const actorId = c.get('jwtPayload').sub
	const body = await c.req.json().catch(() => null)
	if (!body || typeof body !== 'object')
		return c.json({error: 'Invalid request body'}, 400)

	const updates: {
		email?: string
		username?: string | null
		role?: 'user' | 'moderator' | 'admin'
		verified?: boolean
		updatedAt?: Date
	} = {}

	if ('email' in body) {
		if (typeof body.email !== 'string')
			return c.json({error: 'email must be a string'}, 400)
		const email = body.email.trim().toLowerCase()
		if (!email.includes('@')) return c.json({error: 'email must be valid'}, 400)
		updates.email = email
	}

	if ('username' in body) {
		if (
			body.username !== null &&
			body.username !== undefined &&
			typeof body.username !== 'string'
		) {
			return c.json({error: 'username must be a string or null'}, 400)
		}
		const usernameValue =
			typeof body.username === 'string' ? body.username.trim() : ''
		updates.username = usernameValue ? usernameValue : null
	}

	if ('role' in body) {
		if (
			body.role !== 'user' &&
			body.role !== 'moderator' &&
			body.role !== 'admin'
		)
			return c.json(
				{error: 'role must be "user", "moderator", or "admin"'},
				400,
			)
		updates.role = body.role
	}

	if ('verified' in body) {
		if (typeof body.verified !== 'boolean')
			return c.json({error: 'verified must be a boolean'}, 400)
		updates.verified = body.verified
	}

	const db = getDb(c.env.DB)
	const user = await db
		.select({
			id: schema.users.id,
			email: schema.users.email,
			username: schema.users.username,
			role: schema.users.role,
			verified: schema.users.verified,
		})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()

	if (!user) return c.json({error: 'User not found'}, 404)

	if (Object.keys(updates).length === 0)
		return c.json({error: 'No editable fields provided'}, 400)

	if (updates.role && user.role === 'admin' && updates.role !== 'admin') {
		const [adminCountRow] = await db
			.select({count: sql<number>`count(*)`})
			.from(schema.users)
			.where(eq(schema.users.role, 'admin'))
		if ((adminCountRow?.count ?? 0) <= 1) {
			return c.json({error: 'Cannot demote the last admin'}, 400)
		}
	}

	if (actorId === userId && updates.role && updates.role !== 'admin') {
		return c.json({error: 'You cannot remove your own admin access'}, 400)
	}

	updates.updatedAt = new Date()

	try {
		await db
			.update(schema.users)
			.set(updates)
			.where(eq(schema.users.id, userId))
	} catch (error) {
		if (
			error instanceof Error &&
			error.message.includes('UNIQUE constraint failed: users.email')
		) {
			return c.json({error: 'Email already in use'}, 409)
		}
		throw error
	}

	return c.json({
		ok: true,
		user: {
			id: user.id,
			email: updates.email ?? user.email,
			username: updates.username ?? user.username,
			role: updates.role ?? user.role,
			verified: updates.verified ?? user.verified,
		},
	})
})

/** DELETE /admin/users/:id — delete or disable a user account */
adminRouter.delete('/users/:id', async c => {
	const userId = c.req.param('id')
	const actorId = c.get('jwtPayload').sub
	const body = await c.req.json().catch(() => null)
	const mode =
		body?.mode === 'hard' ? 'hard' : body?.mode === 'soft' ? 'soft' : null
	if (!mode) return c.json({error: 'mode must be "soft" or "hard"'}, 400)
	if (actorId === userId)
		return c.json({error: 'You cannot delete your own account'}, 400)

	const db = getDb(c.env.DB)
	const user = await db
		.select({
			id: schema.users.id,
			role: schema.users.role,
		})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()

	if (!user) return c.json({error: 'User not found'}, 404)

	if (user.role === 'admin') {
		const [adminCountRow] = await db
			.select({count: sql<number>`count(*)`})
			.from(schema.users)
			.where(eq(schema.users.role, 'admin'))
		if ((adminCountRow?.count ?? 0) <= 1) {
			return c.json({error: 'Cannot remove the last admin'}, 400)
		}
	}

	const userKeys = await db
		.select({keyHash: schema.apiKeys.keyHash})
		.from(schema.apiKeys)
		.where(eq(schema.apiKeys.userId, userId))

	for (const row of userKeys) {
		await c.env.KEY_INDEX.delete(row.keyHash)
	}

	if (mode === 'soft') {
		const disabledPasswordHash = await hashPassword(
			`disabled-${userId}-${crypto.randomUUID()}`,
		)

		await db
			.delete(schema.providerKeys)
			.where(eq(schema.providerKeys.userId, userId))
		await db.delete(schema.apiKeys).where(eq(schema.apiKeys.userId, userId))
		await db
			.update(schema.users)
			.set({
				passwordHash: disabledPasswordHash,
				githubId: null,
				verifyToken: null,
				totpSecret: null,
				totpEnabled: false,
				verified: false,
				role: 'user',
				updatedAt: new Date(),
			})
			.where(eq(schema.users.id, userId))

		return c.json({ok: true, mode: 'soft'})
	}

	await db
		.delete(schema.providerKeys)
		.where(eq(schema.providerKeys.userId, userId))
	await db.delete(schema.apiKeys).where(eq(schema.apiKeys.userId, userId))
	await db.delete(schema.usageLogs).where(eq(schema.usageLogs.userId, userId))
	await db
		.delete(schema.subscriptions)
		.where(eq(schema.subscriptions.userId, userId))
	await db
		.delete(schema.referrals)
		.where(
			or(
				eq(schema.referrals.referrerId, userId),
				eq(schema.referrals.referredUserId, userId),
			),
		)
	await db.delete(schema.users).where(eq(schema.users.id, userId))

	return c.json({ok: true, mode: 'hard'})
})

/** GET /admin/logs?page&limit&userId&provider&model&since */
adminRouter.get('/logs', async c => {
	const page = Math.max(1, Number(c.req.query('page') ?? '1'))
	const limit = Math.min(200, Math.max(1, Number(c.req.query('limit') ?? '50')))
	const userId = c.req.query('userId')
	const provider = c.req.query('provider')
	const model = c.req.query('model')
	const since = c.req.query('since')
	const offset = (page - 1) * limit

	const db = getDb(c.env.DB)

	const conditions = []
	if (userId) conditions.push(eq(schema.usageLogs.userId, userId))
	if (provider) conditions.push(eq(schema.usageLogs.provider, provider))
	if (model) conditions.push(like(schema.usageLogs.model, `%${model}%`))
	if (since) conditions.push(gte(schema.usageLogs.createdAt, new Date(since)))

	const whereClause = conditions.length > 0 ? and(...conditions) : undefined

	const [logs, totalRow] = await Promise.all([
		db
			.select({
				id: schema.usageLogs.id,
				userId: schema.usageLogs.userId,
				provider: schema.usageLogs.provider,
				model: schema.usageLogs.model,
				promptTokens: schema.usageLogs.promptTokens,
				completionTokens: schema.usageLogs.completionTokens,
				totalTokens: schema.usageLogs.totalTokens,
				createdAt: schema.usageLogs.createdAt,
			})
			.from(schema.usageLogs)
			.where(whereClause)
			.orderBy(desc(schema.usageLogs.createdAt))
			.limit(limit)
			.offset(offset),
		db
			.select({count: sql<number>`count(*)`})
			.from(schema.usageLogs)
			.where(whereClause),
	])

	return c.json({
		logs,
		total: totalRow[0]?.count ?? 0,
		page,
		limit,
		pages: Math.ceil((totalRow[0]?.count ?? 0) / limit),
	})
})

/** POST /admin/users/:id/plan — set a user's subscription plan */
adminRouter.post('/users/:id/plan', async c => {
	const userId = c.req.param('id')
	if (!userId) return c.json({error: 'User ID is required'}, 400)

	const body = (await c.req.json().catch(() => null)) as Record<
		string,
		unknown
	> | null
	const plan = body?.plan as 'free' | 'pro' | 'enterprise' | undefined
	const status =
		(body?.status as 'active' | 'cancelled' | 'pending' | undefined) ?? 'active'

	if (!plan || !['free', 'pro', 'enterprise'].includes(plan))
		return c.json(
			{error: 'Invalid plan. Choose free, pro, or enterprise.'},
			400,
		)
	if (!['active', 'cancelled', 'pending'].includes(status))
		return c.json({error: 'Invalid status.'}, 400)

	const db = getDb(c.env.DB)
	const user = await db
		.select({id: schema.users.id})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()
	if (!user) return c.json({error: 'User not found'}, 404)

	if (plan === 'free') {
		await db
			.update(schema.subscriptions)
			.set({plan: 'free', status: 'cancelled', updatedAt: new Date()})
			.where(eq(schema.subscriptions.userId, userId))
		return c.json({ok: true, plan: 'free', status: 'cancelled'})
	}

	await upsertSubscription(c.env, {
		userId,
		plan,
		status,
		paypalSubscriptionId: null,
		paypalPlanId: null,
		currentPeriodEnd:
			status === 'active'
				? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
				: null,
	})

	return c.json({ok: true, plan, status})
})

/** POST /admin/newsletter - send email newsletter to opted-in users */
adminRouter.post('/newsletter', async c => {
	const body = await c.req.json().catch(() => null)
	const subject = (body as {subject?: unknown})?.subject
	const htmlBody = (body as {body?: unknown})?.body
	if (typeof subject !== 'string' || !subject.trim())
		return c.json({error: 'subject is required'}, 400)
	if (typeof htmlBody !== 'string' || !htmlBody.trim())
		return c.json({error: 'body is required'}, 400)
	if (!c.env.RESEND_API_KEY)
		return c.json({error: 'RESEND_API_KEY is not configured'}, 500)

	const db = getDb(c.env.DB)
	const recipients = await db
		.select({email: schema.users.email})
		.from(schema.users)
		.where(eq(schema.users.emailNotifications, true))
		.all()

	if (recipients.length === 0)
		return c.json({
			sent: 0,
			failed: 0,
			total: 0,
			message: 'No opted-in recipients',
		})

	let sent = 0
	let failed = 0

	for (const {email} of recipients) {
		try {
			const res = await fetch('https://api.resend.com/emails', {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${c.env.RESEND_API_KEY}`,
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					from:
						c.env.RESEND_FROM_EMAIL ??
						`S-Tier <${c.env.GMAIL ?? 'noreply@stier.ai'}>`,
					to: [email],
					subject: subject.trim(),
					html: htmlBody,
				}),
			})
			if (res.ok) {
				sent++
			} else {
				failed++
				const errText = await res.text().catch(() => ``)
				console.error(`Failed to send newsletter to ${email}:`, errText)
			}
		} catch (err) {
			failed++
			console.error(`Error sending newsletter to ${email}:`, err)
		}
	}

	return c.json({sent, failed, total: recipients.length})
})
