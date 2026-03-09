import {decrypt, encrypt, generateApiKey} from '@stier-ai/util/crypto'
import {nanoid} from '@stier-ai/util/identifier'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {eq} from 'drizzle-orm'
import {Hono} from 'hono'

export const keysRouter = new Hono<{Bindings: Env; Variables: Variables}>()

keysRouter.use('/*', jwtMiddleware)

keysRouter.get('/', async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const db = getDb(c.env.DB)

	const keys = await db
		.select({
			id: schema.apiKeys.id,
			name: schema.apiKeys.name,
			prefix: schema.apiKeys.keyPrefix,
			encryptedKey: schema.apiKeys.encryptedKey,
			lastUsedAt: schema.apiKeys.lastUsedAt,
			createdAt: schema.apiKeys.createdAt,
		})
		.from(schema.apiKeys)
		.where(eq(schema.apiKeys.userId, userId))

	return c.json({
		keys: keys.map(k => ({
			id: k.id,
			name: k.name,
			prefix: k.prefix,
			lastUsedAt: k.lastUsedAt,
			createdAt: k.createdAt,
			hasStoredKey: !!k.encryptedKey,
		})),
	})
})

keysRouter.post('/', async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const body = await c.req.json().catch(() => ({}))
	const name = (body as Record<string, string>).name ?? 'Default Key'

	const db = getDb(c.env.DB)
	const {key, prefix, hash} = await generateApiKey()
	const encryptionKey = c.env.ENCRYPTION_KEY
	if (!encryptionKey)
		return c.json({error: 'Server misconfigured: ENCRYPTION_KEY missing'}, 500)

	const encryptedKey = await encrypt(key, encryptionKey)
	const id = nanoid()

	await db.insert(schema.apiKeys).values({
		id,
		userId,
		keyPrefix: prefix,
		keyHash: hash,
		encryptedKey,
		name,
		createdAt: new Date(),
	})

	// Store in KV: hash → userId for fast gateway auth
	await c.env.KEY_INDEX.put(hash, userId)

	return c.json({id, name, key, prefix}, 201)
})

keysRouter.patch('/:id', async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const keyId = c.req.param('id')
	const body = await c.req.json().catch(() => null)
	const name = (body as Record<string, unknown>)?.name
	if (typeof name !== 'string' || name.trim().length === 0)
		return c.json({error: 'name is required'}, 400)

	const db = getDb(c.env.DB)
	const apiKey = await db
		.select()
		.from(schema.apiKeys)
		.where(eq(schema.apiKeys.id, keyId))
		.get()
	if (!apiKey || apiKey.userId !== userId)
		return c.json({error: 'Not found'}, 404)

	await db
		.update(schema.apiKeys)
		.set({name: name.trim()})
		.where(eq(schema.apiKeys.id, keyId))
	return c.json({id: keyId, name: name.trim()})
})

keysRouter.get('/:id/reveal', async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const keyId = c.req.param('id')
	const db = getDb(c.env.DB)
	const apiKey = await db
		.select()
		.from(schema.apiKeys)
		.where(eq(schema.apiKeys.id, keyId))
		.get()
	if (!apiKey || apiKey.userId !== userId)
		return c.json({error: 'Not found'}, 404)
	if (!apiKey.encryptedKey) {
		return c.json(
			{
				error:
					'This key cannot be revealed because it was created before encrypted storage was enabled. Please create a new key.',
			},
			409,
		)
	}
	const encryptionKey = c.env.ENCRYPTION_KEY
	if (!encryptionKey)
		return c.json({error: 'Server misconfigured: ENCRYPTION_KEY missing'}, 500)
	const key = await decrypt(apiKey.encryptedKey, encryptionKey)
	return c.json({
		id: apiKey.id,
		name: apiKey.name,
		prefix: apiKey.keyPrefix,
		key,
	})
})

keysRouter.delete('/:id', async c => {
	const payload = c.get('jwtPayload')
	if (!payload) return c.json({error: 'Unauthorized'}, 401)
	const {sub: userId} = payload
	const keyId = c.req.param('id')
	const db = getDb(c.env.DB)

	const apiKey = await db
		.select()
		.from(schema.apiKeys)
		.where(eq(schema.apiKeys.id, keyId))
		.get()

	if (!apiKey || apiKey.userId !== userId)
		return c.json({error: 'Not found'}, 404)

	await c.env.KEY_INDEX.delete(apiKey.keyHash)
	await db.delete(schema.apiKeys).where(eq(schema.apiKeys.id, keyId))

	return c.json({message: 'Deleted'})
})
