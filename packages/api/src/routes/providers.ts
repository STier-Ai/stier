import {SupportedProviderSchema} from '@stier-ai/util/schema'
import type {SupportedProvider} from '@stier-ai/util/schema'
import {encrypt, decrypt} from '@stier-ai/util/crypto'
import {nanoid} from '@stier-ai/util/identifier'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {eq, and} from 'drizzle-orm'
import {Hono} from 'hono'

export const providersRouter = new Hono<{Bindings: Env; Variables: Variables}>()
providersRouter.get('/', jwtMiddleware, async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const db = getDb(c.env.DB.withSession('first-primary'))

	const rows = await db
		.select({
			id: schema.providerKeys.id,
			provider: schema.providerKeys.provider,
			label: schema.providerKeys.label,
			createdAt: schema.providerKeys.createdAt,
		})
		.from(schema.providerKeys)
		.where(eq(schema.providerKeys.userId, userId))

	return c.json({providers: rows})
})

providersRouter.post('/', jwtMiddleware, async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const body = await c.req.json().catch(() => null)
	if (!body || !body.provider || !body.apiKey)
		return c.json({error: 'provider and apiKey are required'}, 400)

	const {provider, apiKey, label} = body as {
		provider: string
		apiKey: string
		label?: string
	}

	if (!SupportedProviderSchema.options.includes(provider as SupportedProvider))
		return c.json({error: 'Unsupported provider'}, 400)

	const encryptionKey = c.env.ENCRYPTION_KEY
	if (!encryptionKey)
		return c.json({error: 'Server misconfigured: ENCRYPTION_KEY missing'}, 500)

	const encryptedKey = await encrypt(apiKey, encryptionKey)
	const db = getDb(c.env.DB.withSession('first-primary'))
	const existing = await db
		.select({id: schema.providerKeys.id})
		.from(schema.providerKeys)
		.where(
			and(
				eq(schema.providerKeys.userId, userId),
				eq(schema.providerKeys.provider, provider),
			),
		)
		.get()

	if (existing) {
		await db
			.update(schema.providerKeys)
			.set({
				encryptedKey,
				label: label ?? provider,
			})
			.where(eq(schema.providerKeys.id, existing.id))
		return c.json({id: existing.id, provider, label: label ?? provider}, 200)
	}

	const id = nanoid()
	await db.insert(schema.providerKeys).values({
		id,
		userId,
		provider,
		encryptedKey,
		label: label ?? provider,
		createdAt: new Date(),
	})
	return c.json({id, provider, label: label ?? provider}, 201)
})

providersRouter.delete('/:id', jwtMiddleware, async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const target = c.req.param('id')
	if (!target) return c.json({error: 'id is required'}, 400)
	const db = getDb(c.env.DB.withSession('first-primary'))

	let row = await db
		.select()
		.from(schema.providerKeys)
		.where(eq(schema.providerKeys.id, target))
		.get()
	if (!row) {
		row = await db
			.select()
			.from(schema.providerKeys)
			.where(
				and(
					eq(schema.providerKeys.userId, userId),
					eq(schema.providerKeys.provider, target),
				),
			)
			.get()
	}

	if (!row || row.userId !== userId) return c.json({error: 'Not found'}, 404)

	await db.delete(schema.providerKeys).where(eq(schema.providerKeys.id, row.id))
	return c.json({message: 'Deleted'})
})

/** Internal endpoint called by stier-gateway to fetch provider keys */
providersRouter.get('/internal/:userId/:provider', async c => {
	const reqUserId = c.req.param('userId')
	const provider = c.req.param('provider')
	if (!reqUserId || !provider)
		return c.json({error: 'userId and provider are required'}, 400)

	// Validate internal service binding request with a shared secret
	const internalSecret = c.req.header('X-Internal-Secret')
	if (internalSecret !== c.env.INTERNAL_SECRET)
		return c.json({error: 'Forbidden'}, 403)

	const encryptionKey = c.env.ENCRYPTION_KEY
	if (!encryptionKey)
		return c.json({error: 'Server misconfigured: ENCRYPTION_KEY missing'}, 500)

	const db = getDb(c.env.DB.withSession('first-primary'))
	const row = await db
		.select()
		.from(schema.providerKeys)
		.where(
			and(
				eq(schema.providerKeys.userId, reqUserId),
				eq(schema.providerKeys.provider, provider),
			),
		)
		.get()

	if (!row) return c.json({error: 'Provider key not found'}, 404)

	const apiKey = await decrypt(row.encryptedKey, encryptionKey)
	return c.json({apiKey})
})
