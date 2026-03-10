import {hashPassword, verifyPassword} from '@stier-ai/util/crypto'
import {RegisterSchema, LoginSchema} from '@stier-ai/util/schema'
import {turnstileMiddleware} from '../middleware/turnstile'
import {sendVerificationEmail} from '../lib/email'
import {nanoid} from '@stier-ai/util/identifier'
import {verifyTotp} from '../middleware/totp'
import type {Env, Variables} from '../index'
import {signJwt} from '../middleware/jwt'
import {getDb, schema} from '../db/index'
import {eq} from 'drizzle-orm'
import {Hono} from 'hono'

export const authRouter = new Hono<{Bindings: Env; Variables: Variables}>()

/** Generate a short, human-friendly referral code like "abc12345" */
function generateReferralCode(): string {
	const chars = 'abcdefghijkmnpqrstuvwxyz23456789'
	let code = ''
	const bytes = new Uint8Array(8)
	crypto.getRandomValues(bytes)
	for (const b of bytes) code += chars[b % chars.length]
	return code
}

authRouter.post('/register', turnstileMiddleware, async c => {
	const body = await c.req.json().catch(() => null)
	const parsed = RegisterSchema.safeParse(body)
	if (!parsed.success)
		return c.json({error: 'Invalid input', issues: parsed.error.issues}, 400)

	const {email, password} = parsed.data
	const referralCode = (body as {referralCode?: string})?.referralCode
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
	const newReferralCode = generateReferralCode()

	await db.insert(schema.users).values({
		id,
		email,
		passwordHash,
		verified: false,
		verifyToken,
		referralCode: newReferralCode,
		createdAt: new Date(),
		updatedAt: new Date(),
	})

	// If a referral code was provided, record the referral relationship
	if (referralCode) {
		const referrer = await db
			.select({id: schema.users.id})
			.from(schema.users)
			.where(eq(schema.users.referralCode, referralCode))
			.get()

		if (referrer && referrer.id !== id) {
			await db.insert(schema.referrals).values({
				id: nanoid(),
				referrerId: referrer.id,
				referredUserId: id,
				rewardGranted: false,
				createdAt: new Date(),
			})
		}
	}

	// TODO: send verification email
	c.executionCtx.waitUntil(sendVerificationEmail(c.env, email, verifyToken))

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

	// If 2FA is enabled, issue a short-lived temp token instead of a full JWT
	if (user.totpEnabled) {
		const tempToken = nanoid()
		// Store tempToken → userId for 5 minutes
		await c.env.SESSIONS.put(`2fa:${tempToken}`, user.id, {expirationTtl: 300})
		return c.json({requires2fa: true, tempToken}, 202)
	}

	const token = await signJwt(
		{sub: user.id, email: user.email, role: user.role},
		c.env.JWT_SECRET,
	)

	c.header(
		'Set-Cookie',
		`auth=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`,
	)

	return c.json({
		token,
		user: {id: user.id, email: user.email, role: user.role},
	})
})

/** Second step of login when 2FA is enabled */
authRouter.post('/login-2fa', async c => {
	const body = await c.req.json().catch(() => null)
	if (!body?.tempToken || !body?.code)
		return c.json({error: 'tempToken and code are required'}, 400)

	const {tempToken, code} = body as {tempToken: string; code: string}

	const userId = await c.env.SESSIONS.get(`2fa:${tempToken}`)
	if (!userId) return c.json({error: 'Invalid or expired token'}, 401)

	const db = getDb(c.env.DB)
	const user = await db
		.select()
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()

	if (!user || !user.totpSecret)
		return c.json({error: 'Invalid or expired token'}, 401)

	const valid = await verifyTotp(user.totpSecret, code)
	if (!valid) return c.json({error: 'Invalid 2FA code'}, 401)

	// Consume the temp token
	await c.env.SESSIONS.delete(`2fa:${tempToken}`)

	const token = await signJwt(
		{sub: user.id, email: user.email, role: user.role},
		c.env.JWT_SECRET,
	)

	c.header(
		'Set-Cookie',
		`auth=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`,
	)

	return c.json({
		token,
		user: {id: user.id, email: user.email, role: user.role},
	})
})

authRouter.post('/logout', async c => {
	c.header(
		'Set-Cookie',
		'auth=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0',
	)
	return c.json({message: 'Logged out'})
})
