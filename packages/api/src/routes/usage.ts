import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {eq, desc, sql} from 'drizzle-orm'
import {getDb, schema} from '../db/index'
import {Hono} from 'hono'

export const usageRouter = new Hono<{Bindings: Env; Variables: Variables}>()

usageRouter.get('/', jwtMiddleware, async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const db = getDb(c.env.DB)

	const logs = await db
		.select()
		.from(schema.usageLogs)
		.where(eq(schema.usageLogs.userId, userId))
		.orderBy(desc(schema.usageLogs.createdAt))
		.limit(100)

	return c.json({logs})
})

usageRouter.get('/summary', jwtMiddleware, async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const db = getDb(c.env.DB)

	const summary = await db
		.select({
			provider: schema.usageLogs.provider,
			totalTokens: sql<number>`sum(${schema.usageLogs.totalTokens})`,
			requestCount: sql<number>`count(*)`,
		})
		.from(schema.usageLogs)
		.where(eq(schema.usageLogs.userId, userId))
		.groupBy(schema.usageLogs.provider)

	return c.json({summary})
})

usageRouter.get('/free', jwtMiddleware, async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload

	const today = new Date().toISOString().split('T')[0]
	const kvKey = `freeQuota:${userId}:${today}`
	const used = parseInt((await c.env.KEY_INDEX.get(kvKey)) ?? '0', 10)
	const limit = 100

	const resetsAt = new Date()
	resetsAt.setUTCDate(resetsAt.getUTCDate() + 1)
	resetsAt.setUTCHours(0, 0, 0, 0)

	return c.json({used, limit, resetsAt: resetsAt.toISOString()})
})

usageRouter.post('/internal', async c => {
	const internalSecret = c.req.header('X-Internal-Secret')
	if (internalSecret !== c.env.INTERNAL_SECRET)
		return c.json({error: 'Forbidden'}, 403)

	const body = (await c.req.json()) as {
		userId: string
		provider: string
		model: string
		promptTokens: number
		completionTokens: number
		totalTokens: number
		isFree?: boolean
	}

	const db = getDb(c.env.DB)
	const {nanoid} = await import('@stier-ai/util/identifier')

	await db.insert(schema.usageLogs).values({
		id: nanoid(),
		userId: body.userId,
		provider: body.provider,
		model: body.model,
		promptTokens: body.promptTokens,
		completionTokens: body.completionTokens,
		totalTokens: body.totalTokens,
		isFree: body.isFree ?? false,
		createdAt: new Date(),
	})

	return c.json({ok: true})
})
