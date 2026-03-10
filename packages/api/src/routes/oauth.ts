import {nanoid} from '@stier-ai/util/identifier'
import type {Env, Variables} from '../index'
import {signJwt} from '../middleware/jwt'
import {getDb, schema} from '../db/index'
import {eq, or} from 'drizzle-orm'
import {Hono} from 'hono'

export const oauthRouter = new Hono<{Bindings: Env; Variables: Variables}>()

const GITHUB_AUTH_URL = 'https://github.com/login/oauth/authorize'
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token'
const GITHUB_API_URL = 'https://api.github.com'

// GET /oauth/github — initiate GitHub OAuth flow
oauthRouter.get('/github', async c => {
	const state = crypto.randomUUID()
	await c.env.SESSIONS.put(`oauth:state:${state}`, '1', {expirationTtl: 300})

	const params = new URLSearchParams({
		client_id: c.env.GITHUB_CLIENT_ID,
		redirect_uri: c.env.GITHUB_OAUTH_REDIRECT,
		scope: 'user:email',
		state,
	})

	return c.redirect(`${GITHUB_AUTH_URL}?${params}`)
})

// GET /oauth/callback — GitHub OAuth callback (receives code + state from GitHub)
oauthRouter.get('/callback', async c => {
	const code = c.req.query('code')
	const state = c.req.query('state')
	const webUrl = c.env.WEB_URL ?? 'https://web.stier-ai.workers.dev'

	if (!code || !state) {
		return c.redirect(`${webUrl}/auth/login?error=missing_params`)
	}

	// Validate CSRF state
	const stored = await c.env.SESSIONS.get(`oauth:state:${state}`)
	if (!stored) {
		return c.redirect(`${webUrl}/auth/login?error=invalid_state`)
	}
	await c.env.SESSIONS.delete(`oauth:state:${state}`)

	// Exchange code for GitHub access token
	const tokenRes = await fetch(GITHUB_TOKEN_URL, {
		method: 'POST',
		headers: {'Content-Type': 'application/json', Accept: 'application/json'},
		body: JSON.stringify({
			client_id: c.env.GITHUB_CLIENT_ID,
			client_secret: c.env.GITHUB_CLIENT_SECRET,
			code,
		}),
	})

	const tokenData = (await tokenRes.json()) as {
		access_token?: string
		error?: string
	}
	if (!tokenData.access_token) {
		return c.redirect(`${webUrl}/auth/login?error=github_token_failed`)
	}

	const authHeaders = {
		Authorization: `Bearer ${tokenData.access_token}`,
		'User-Agent': 'stier-ai/1.0',
		Accept: 'application/json',
	}

	// Fetch user profile and emails in parallel
	const [userRes, emailsRes] = await Promise.all([
		fetch(`${GITHUB_API_URL}/user`, {headers: authHeaders}),
		fetch(`${GITHUB_API_URL}/user/emails`, {headers: authHeaders}),
	])

	const githubUser = (await userRes.json()) as {
		id: number
		login: string
		email: string | null
		name: string | null
	}

	const emailsList = (await emailsRes.json()) as Array<{
		email: string
		primary: boolean
		verified: boolean
	}>

	// Pick primary verified email, fall back to any verified email, then profile email
	const email =
		emailsList.find(e => e.primary && e.verified)?.email ??
		emailsList.find(e => e.verified)?.email ??
		githubUser.email ??
		null

	if (!email) {
		return c.redirect(`${webUrl}/auth/login?error=no_email`)
	}

	const db = getDb(c.env.DB)
	const githubIdStr = String(githubUser.id)

	// Find existing user by github_id OR email (handles account linking)
	let user = await db
		.select()
		.from(schema.users)
		.where(
			or(eq(schema.users.githubId, githubIdStr), eq(schema.users.email, email)),
		)
		.get()

	if (!user) {
		// Create new user via GitHub OAuth
		const id = nanoid()
		await db.insert(schema.users).values({
			id,
			email,
			passwordHash: '', // no password for OAuth users
			verified: true, // GitHub already verified email
			githubId: githubIdStr,
			username: githubUser.login,
			createdAt: new Date(),
			updatedAt: new Date(),
		})
		user = {
			id,
			email,
			passwordHash: '',
			verified: true,
			verifyToken: null,
			githubId: githubIdStr,
			username: githubUser.login,
			totpSecret: null,
			totpEnabled: false,
			referralCode: null,
			emailNotifications: false,
			role: 'user',
			createdAt: new Date(),
			updatedAt: new Date(),
		}
	} else if (!user.githubId) {
		// Link GitHub to existing email-based account
		await db
			.update(schema.users)
			.set({
				githubId: githubIdStr,
				username: githubUser.login,
				updatedAt: new Date(),
			})
			.where(eq(schema.users.id, user.id))
	}

	if (!user) return c.redirect(`${webUrl}/auth/error?msg=auth_failed`)
	const token = await signJwt(
		{sub: user.id, email: user.email, role: user.role ?? 'user'},
		c.env.JWT_SECRET,
	)

	return c.redirect(
		`${webUrl}/auth/callback?token=${encodeURIComponent(token)}`,
	)
})
