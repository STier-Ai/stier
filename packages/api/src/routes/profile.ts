import {
	generateTotpSecret,
	verifyTotp,
	buildOtpauthUri,
} from '../middleware/totp'
import {hashPassword, verifyPassword} from '@stier-ai/util/crypto'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {eq} from 'drizzle-orm'
import {Hono} from 'hono'

export const profileRouter = new Hono<{Bindings: Env; Variables: Variables}>()

profileRouter.use('/*', jwtMiddleware)

/** GET /profile — return current user profile */
profileRouter.get('/', async c => {
	const {sub: userId} = c.get('jwtPayload')
	const db = getDb(c.env.DB)
	const user = await db
		.select({
			id: schema.users.id,
			email: schema.users.email,
			username: schema.users.username,
			githubId: schema.users.githubId,
			totpEnabled: schema.users.totpEnabled,
			verified: schema.users.verified,
			role: schema.users.role,
			emailNotifications: schema.users.emailNotifications,
			createdAt: schema.users.createdAt,
		})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()
	if (!user) return c.json({error: 'User not found'}, 404)
	return c.json({
		user: {
			...user,
			hasPassword: !!(
				await db
					.select({pw: schema.users.passwordHash})
					.from(schema.users)
					.where(eq(schema.users.id, userId))
					.get()
			)?.pw,
		},
	})
})

/** PATCH /profile/email — update email */
profileRouter.patch('/email', async c => {
	const {sub: userId} = c.get('jwtPayload')
	const body = await c.req.json().catch(() => null)
	const newEmail: string | undefined = body?.email
	if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail))
		return c.json({error: 'Invalid email address'}, 400)

	const db = getDb(c.env.DB)
	const existing = await db
		.select({id: schema.users.id})
		.from(schema.users)
		.where(eq(schema.users.email, newEmail))
		.get()
	if (existing && existing.id !== userId)
		return c.json({error: 'Email already in use'}, 409)

	await db
		.update(schema.users)
		.set({email: newEmail, updatedAt: new Date()})
		.where(eq(schema.users.id, userId))
	return c.json({message: 'Email updated successfully'})
})

/** PATCH /profile/password — set or change password */
profileRouter.patch('/password', async c => {
	const {sub: userId} = c.get('jwtPayload')
	const body = await c.req.json().catch(() => null)
	const {currentPassword, newPassword} = body ?? {}

	if (!newPassword || newPassword.length < 8)
		return c.json({error: 'New password must be at least 8 characters'}, 400)

	const db = getDb(c.env.DB)
	const user = await db
		.select({passwordHash: schema.users.passwordHash})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()
	if (!user) return c.json({error: 'User not found'}, 404)

	// If user already has a password, verify the current one
	if (user.passwordHash) {
		if (!currentPassword)
			return c.json({error: 'Current password is required'}, 400)
		const valid = await verifyPassword(currentPassword, user.passwordHash)
		if (!valid) return c.json({error: 'Current password is incorrect'}, 401)
	}

	const newHash = await hashPassword(newPassword)
	await db
		.update(schema.users)
		.set({passwordHash: newHash, updatedAt: new Date()})
		.where(eq(schema.users.id, userId))
	return c.json({message: 'Password updated successfully'})
})

/** GET /profile/2fa/setup — generate a new TOTP secret and return QR URI */
profileRouter.get('/2fa/setup', async c => {
	const {sub: userId, email} = c.get('jwtPayload')
	const secret = generateTotpSecret()
	// Store pending secret in KV with 10 minute TTL
	await c.env.SESSIONS.put(`2fa:setup:${userId}`, secret, {expirationTtl: 600})
	const uri = buildOtpauthUri(secret, email)
	return c.json({secret, uri})
})

/** POST /profile/2fa/enable — verify code and permanently enable 2FA */
profileRouter.post('/2fa/enable', async c => {
	const {sub: userId} = c.get('jwtPayload')
	const body = await c.req.json().catch(() => null)
	const code: string | undefined = body?.code
	if (!code) return c.json({error: 'Verification code is required'}, 400)

	const pendingSecret = await c.env.SESSIONS.get(`2fa:setup:${userId}`)
	if (!pendingSecret)
		return c.json(
			{error: 'No pending 2FA setup found. Please start setup again.'},
			400,
		)

	const valid = await verifyTotp(pendingSecret, code)
	if (!valid) return c.json({error: 'Invalid verification code'}, 400)

	const db = getDb(c.env.DB)
	await db
		.update(schema.users)
		.set({totpSecret: pendingSecret, totpEnabled: true, updatedAt: new Date()})
		.where(eq(schema.users.id, userId))
	await c.env.SESSIONS.delete(`2fa:setup:${userId}`)
	return c.json({message: '2FA enabled successfully'})
})

/** POST /profile/2fa/disable — disable 2FA after verifying current code */
profileRouter.post('/2fa/disable', async c => {
	const {sub: userId} = c.get('jwtPayload')
	const body = await c.req.json().catch(() => null)
	const code: string | undefined = body?.code
	if (!code) return c.json({error: 'Verification code is required'}, 400)

	const db = getDb(c.env.DB)
	const user = await db
		.select({
			totpSecret: schema.users.totpSecret,
			totpEnabled: schema.users.totpEnabled,
		})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()
	if (!user || !user.totpEnabled || !user.totpSecret)
		return c.json({error: '2FA is not enabled on this account'}, 400)

	const valid = await verifyTotp(user.totpSecret, code)
	if (!valid) return c.json({error: 'Invalid verification code'}, 400)

	await db
		.update(schema.users)
		.set({totpSecret: null, totpEnabled: false, updatedAt: new Date()})
		.where(eq(schema.users.id, userId))
	return c.json({message: '2FA disabled successfully'})
})

/** PATCH /profile/notifications - toggle email notification preference */
profileRouter.patch('/notifications', async c => {
	const {sub: userId} = c.get('jwtPayload')
	const body = await c.req.json().catch(() => null)
	if (
		typeof (body as {emailNotifications?: unknown})?.emailNotifications !==
		'boolean'
	)
		return c.json({error: 'emailNotifications must be a boolean'}, 400)
	const emailNotifications = (body as {emailNotifications: boolean})
		.emailNotifications
	const db = getDb(c.env.DB)
	await db
		.update(schema.users)
		.set({emailNotifications})
		.where(eq(schema.users.id, userId))
	return c.json({ok: true, emailNotifications})
})
