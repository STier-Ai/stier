import {eq, desc, sql, like, and, gte} from 'drizzle-orm'
import {adminMiddleware} from '../middleware/admin'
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

/** PATCH /admin/users/:id — update role */
adminRouter.patch('/users/:id', async c => {
	const userId = c.req.param('id')
	const body = await c.req.json().catch(() => null)
	if (!body?.role || !['user', 'admin'].includes(body.role as string))
		return c.json({error: 'role must be "user" or "admin"'}, 400)

	const db = getDb(c.env.DB)
	const user = await db
		.select({id: schema.users.id})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()

	if (!user) return c.json({error: 'User not found'}, 404)

	await db
		.update(schema.users)
		.set({role: body.role as string, updatedAt: new Date()})
		.where(eq(schema.users.id, userId))

	return c.json({ok: true, role: body.role})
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
