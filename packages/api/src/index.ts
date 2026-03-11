import {subscriptionsRouter} from './routes/subscriptions'
import {notificationsRouter} from './routes/notifications'
import {referralsRouter} from './routes/referrals'
import {providersRouter} from './routes/providers'
import type {JwtPayload} from './middleware/jwt'
import {ticketsRouter} from './routes/tickets'
import {profileRouter} from './routes/profile'
import {usageRouter} from './routes/usage'
import {oauthRouter} from './routes/oauth'
import {adminRouter} from './routes/admin'
import {keysRouter} from './routes/keys'
import {authRouter} from './routes/auth'
import {cors} from 'hono/cors'
import {Hono} from 'hono'

export type Env = {
	DB: D1Database
	KEY_INDEX: KVNamespace
	SESSIONS: KVNamespace
	JWT_SECRET: string
	TURNSTILE_SECRET_KEY: string
	TURNSTILE_SITE_KEY: string
	INTERNAL_SECRET: string
	ENCRYPTION_KEY: string
	GMAIL: string
	GMAIL_PASSWORD: string
	ENVIRONMENT: string
	GITHUB_CLIENT_ID: string
	GITHUB_CLIENT_SECRET: string
	GITHUB_OAUTH_REDIRECT: string
	WEB_URL: string
	// PayPal.me payment link (e.g. "https://paypal.me/yourusername")
	PAYPAL_ME: string
	RESEND_API_KEY?: string
	STRIPE_SECRET_KEY: string
	STRIPE_WEBHOOK_SECRET: string
	STRIPE_PRO_PRICE_ID: string
	STRIPE_ENTERPRISE_PRICE_ID: string
}

export type Variables = {
	jwtPayload: JwtPayload
}

const app = new Hono<{Bindings: Env; Variables: Variables}>()

app.use(
	'/*',
	cors({
		origin: origin => {
			if (!origin) return '*'
			const allowed = [
				'https://stier.ai',
				'https://web.stier-ai.workers.dev',
				'http://localhost:3000',
				'http://localhost:5173',
			]
			return allowed.includes(origin) ? origin : null
		},
		allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
		allowHeaders: ['Content-Type', 'Authorization'],
		credentials: true,
	}),
)

app.route('/auth', authRouter)
app.route('/keys', keysRouter)
app.route('/providers', providersRouter)
app.route('/usage', usageRouter)
app.route('/oauth', oauthRouter)
app.route('/profile', profileRouter)
app.route('/referrals', referralsRouter)
app.route('/subscriptions', subscriptionsRouter)
app.route('/admin', adminRouter)
app.route('/tickets', ticketsRouter)
app.route('/notifications', notificationsRouter)

app.get('/health', c => c.json({ok: true, service: 'stier-api'}))

export default app
