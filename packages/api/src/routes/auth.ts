import {hashPassword, verifyPassword} from '@stier-ai/util/crypto'
import {RegisterSchema, LoginSchema} from '@stier-ai/util/schema'
import {turnstileMiddleware} from '../middleware/turnstile'
import {nanoid} from '@stier-ai/util/identifier'
import type {Env, Variables} from '../index'
import {signJwt} from '../middleware/jwt'
import {getDb, schema} from '../db/index'
import {eq} from 'drizzle-orm'
import {Hono} from 'hono'

export const authRouter = new Hono<{Bindings: Env; Variables: Variables}>()

authRouter.post('/register', turnstileMiddleware, async c => {
	const body = await c.req.json().catch(() => null)
	const parsed = RegisterSchema.safeParse(body)
	if (!parsed.success)
		return c.json({error: 'Invalid input', issues: parsed.error.issues}, 400)

	const {email, password} = parsed.data
	const db = getDb(c.env.DB)

	const existing = await db
		.select({id: schema.users.id})
		.from(schema.users)
		.where(eq(schema.users.email, email))
		.get()

	if (existing) return c.json({error: 'Email already registered'}, 409)

	const id = nanoid()
	const passwordHash = await hashPassword(password)
	const verifyToken = nanoid()

	await db.insert(schema.users).values({
		id,
		email,
		passwordHash,
		verified: false,
		verifyToken,
		createdAt: new Date(),
		updatedAt: new Date(),
	})

	// TODO: send verification email

	return c.json(
		{message: 'Registration successful. Please verify your email.'},
		201,
	)
})

authRouter.post('/login', async c => {
	const body = await c.req.json().catch(() => null)
	const parsed = LoginSchema.safeParse(body)
	if (!parsed.success) return c.json({error: 'Invalid input'}, 400)

	const {email, password} = parsed.data
	const db = getDb(c.env.DB)

	const user = await db
		.select()
		.from(schema.users)
		.where(eq(schema.users.email, email))
		.get()

	if (!user) return c.json({error: 'Invalid credentials'}, 401)

	const valid = await verifyPassword(password, user.passwordHash)
	if (!valid) return c.json({error: 'Invalid credentials'}, 401)

	const token = await signJwt(
		{sub: user.id, email: user.email},
		c.env.JWT_SECRET,
	)

	c.header(
		'Set-Cookie',
		`auth=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`,
	)

	return c.json({token, user: {id: user.id, email: user.email}})
})

authRouter.post('/logout', async c => {
	c.header(
		'Set-Cookie',
		'auth=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0',
	)
	return c.json({message: 'Logged out'})
})
