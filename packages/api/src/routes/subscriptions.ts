import {nanoid} from '@stier-ai/util/identifier'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {eq} from 'drizzle-orm'
import {Hono} from 'hono'

export const subscriptionsRouter = new Hono<{
	Bindings: Env
	Variables: Variables
}>()

subscriptionsRouter.use('*', jwtMiddleware)

function missingPayPalConfig(env: Env, plan?: 'pro' | 'enterprise'): string[] {
	const missing: string[] = []

	if (!env.PAYPAL_BASE_URL?.trim()) missing.push('PAYPAL_BASE_URL')
	if (!env.PAYPAL_CLIENT_ID?.trim()) missing.push('PAYPAL_CLIENT_ID')
	if (!env.PAYPAL_CLIENT_SECRET?.trim()) missing.push('PAYPAL_CLIENT_SECRET')

	if (!plan || plan === 'pro') {
		if (!env.PAYPAL_PRO_PLAN_ID?.trim()) missing.push('PAYPAL_PRO_PLAN_ID')
	}
	if (!plan || plan === 'enterprise') {
		if (!env.PAYPAL_ENTERPRISE_PLAN_ID?.trim())
			missing.push('PAYPAL_ENTERPRISE_PLAN_ID')
	}

	return missing
}

async function getPayPalToken(env: Env): Promise<string> {
	const creds = btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`)
	const res = await fetch(`${env.PAYPAL_BASE_URL}/v1/oauth2/token`, {
		method: 'POST',
		headers: {
			Authorization: `Basic ${creds}`,
			'Content-Type': 'application/x-www-form-urlencoded',
		},
		body: 'grant_type=client_credentials',
	})
	if (!res.ok) {
		const data = (await res.json().catch(() => null)) as {
			error?: string
			error_description?: string
		} | null
		const details =
			data?.error_description ??
			data?.error ??
			`PayPal responded with ${res.status}`
		throw new Error(details)
	}
	const data = (await res.json()) as {access_token?: string}
	if (!data.access_token) throw new Error('PayPal token missing in response')
	return data.access_token
}

function toPayPalDetails(payload: unknown, fallback: string): string {
	if (!payload || typeof payload !== 'object') return fallback
	const typed = payload as {
		message?: string
		error?: string
		error_description?: string
		details?: Array<{description?: string; issue?: string}>
	}
	const detail = typed.details?.[0]
	return (
		detail?.description ||
		detail?.issue ||
		typed.message ||
		typed.error_description ||
		typed.error ||
		fallback
	)
}

function resolvePlan(
	env: Env,
	paypalPlanId: string | undefined,
): 'pro' | 'enterprise' {
	if (paypalPlanId && paypalPlanId === env.PAYPAL_ENTERPRISE_PLAN_ID) {
		return 'enterprise'
	}
	return 'pro'
}

async function upsertSubscription(
	env: Env,
	input: {
		userId: string
		plan: 'pro' | 'enterprise'
		status: 'active' | 'cancelled' | 'pending'
		paypalSubscriptionId: string | null
		paypalPlanId: string | null
		currentPeriodEnd: Date | null
	},
): Promise<void> {
	const db = getDb(env.DB)
	const existing = await db
		.select({id: schema.subscriptions.id})
		.from(schema.subscriptions)
		.where(eq(schema.subscriptions.userId, input.userId))
		.get()

	if (existing) {
		await db
			.update(schema.subscriptions)
			.set({
				plan: input.plan,
				status: input.status,
				paypalSubscriptionId: input.paypalSubscriptionId,
				paypalPlanId: input.paypalPlanId,
				currentPeriodStart: new Date(),
				currentPeriodEnd: input.currentPeriodEnd,
				updatedAt: new Date(),
			})
			.where(eq(schema.subscriptions.userId, input.userId))
		return
	}

	await db.insert(schema.subscriptions).values({
		id: nanoid(),
		userId: input.userId,
		plan: input.plan,
		status: input.status,
		paypalSubscriptionId: input.paypalSubscriptionId,
		paypalPlanId: input.paypalPlanId,
		currentPeriodStart: new Date(),
		currentPeriodEnd: input.currentPeriodEnd,
		createdAt: new Date(),
		updatedAt: new Date(),
	})
}

/** GET /subscriptions — return current subscription */
subscriptionsRouter.get('/', async c => {
	const {sub: userId} = c.get('jwtPayload')
	if (!userId) return c.json({error: 'Unauthorized'}, 401)
	const db = getDb(c.env.DB)
	const missingConfig = missingPayPalConfig(c.env)
	const sub = await db
		.select()
		.from(schema.subscriptions)
		.where(eq(schema.subscriptions.userId, userId))
		.get()
	return c.json({
		subscription: sub
			? {
					id: sub.id,
					plan: sub.plan,
					status: sub.status,
					currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
					paypalSubscriptionId: sub.paypalSubscriptionId,
				}
			: {
					id: null,
					plan: 'free',
					status: 'active',
					currentPeriodEnd: null,
					paypalSubscriptionId: null,
				},
		billing: {
			upgradesEnabled: missingConfig.length === 0,
			missing: missingConfig,
			configurationError:
				missingConfig.length > 0
					? `Subscriptions are temporarily unavailable (missing: ${missingConfig.join(', ')})`
					: null,
		},
	})
})

/** POST /subscriptions/create — start PayPal subscription flow */
subscriptionsRouter.post('/create', async c => {
	const {sub: userId} = c.get('jwtPayload')
	if (!userId) return c.json({error: 'Unauthorized'}, 401)
	const body = await c.req.json().catch(() => null)
	const plan = (body as Record<string, unknown>)?.plan as
		| 'pro'
		| 'enterprise'
		| undefined
	if (!plan || !['pro', 'enterprise'].includes(plan))
		return c.json({error: 'Invalid plan. Choose pro or enterprise.'}, 400)

	const missingConfig = missingPayPalConfig(c.env, plan)
	if (missingConfig.length > 0)
		return c.json(
			{
				error: `Subscriptions are temporarily unavailable (missing: ${missingConfig.join(', ')})`,
				code: 'paypal_not_configured',
				missing: missingConfig,
			},
			503,
		)

	const planId =
		plan === 'pro' ? c.env.PAYPAL_PRO_PLAN_ID : c.env.PAYPAL_ENTERPRISE_PLAN_ID
	if (!planId)
		return c.json(
			{
				error: `Subscriptions are temporarily unavailable (missing plan id for ${plan})`,
				code: 'paypal_not_configured',
				missing: [
					plan === 'pro' ? 'PAYPAL_PRO_PLAN_ID' : 'PAYPAL_ENTERPRISE_PLAN_ID',
				],
			},
			503,
		)

	const tokenResult = await getPayPalToken(c.env)
		.then(token => ({token, error: null as string | null}))
		.catch((error: unknown) => ({
			token: null,
			error:
				error instanceof Error ? error.message : 'PayPal token request failed',
		}))
	if (!tokenResult.token)
		return c.json(
			{
				error: `PayPal authentication failed: ${tokenResult.error}`,
				code: 'paypal_auth_failed',
			},
			503,
		)

	const res = await fetch(`${c.env.PAYPAL_BASE_URL}/v1/billing/subscriptions`, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${tokenResult.token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			plan_id: planId,
			application_context: {
				brand_name: 'stier.ai',
				locale: 'en-US',
				shipping_preference: 'NO_SHIPPING',
				user_action: 'SUBSCRIBE_NOW',
				return_url: `${c.env.WEB_URL}/dashboard/profile?subscription=approved`,
				cancel_url: `${c.env.WEB_URL}/dashboard/profile?subscription=cancelled`,
			},
		}),
	})
	if (!res.ok) {
		const body = (await res.json().catch(() => null)) as {
			message?: string
		} | null
		return c.json(
			{
				error: body?.message ?? 'Failed to create subscription',
				code: 'paypal_create_failed',
			},
			502,
		)
	}

	const data = (await res.json()) as {
		id: string
		status?: string
		plan_id?: string
		links: {href: string; rel: string}[]
	}
	const approvalUrl = data.links.find(l => l.rel === 'approve')?.href
	if (!approvalUrl) return c.json({error: 'No approval URL from PayPal'}, 500)

	await upsertSubscription(c.env, {
		userId,
		plan: resolvePlan(c.env, data.plan_id ?? planId),
		status: 'pending',
		paypalSubscriptionId: data.id,
		paypalPlanId: data.plan_id ?? planId,
		currentPeriodEnd: null,
	})

	return c.json({approvalUrl, subscriptionId: data.id})
})

/** POST /subscriptions/activate — activate after PayPal redirect */
subscriptionsRouter.post('/activate', async c => {
	const {sub: userId} = c.get('jwtPayload')
	if (!userId) return c.json({error: 'Unauthorized'}, 401)
	const body = await c.req.json().catch(() => null)
	const subscriptionId = (body as Record<string, unknown>)?.subscriptionId as
		| string
		| undefined
	if (!subscriptionId) return c.json({error: 'subscriptionId is required'}, 400)

	const token = await getPayPalToken(c.env).catch(() => null)
	if (!token) return c.json({error: 'PayPal service unavailable'}, 503)

	const res = await fetch(
		`${c.env.PAYPAL_BASE_URL}/v1/billing/subscriptions/${subscriptionId}`,
		{headers: {Authorization: `Bearer ${token}`}},
	)
	if (!res.ok) {
		const payload = await res.json().catch(() => null)
		return c.json(
			{
				error: toPayPalDetails(payload, 'Failed to verify subscription'),
				code: 'paypal_verify_failed',
			},
			502,
		)
	}

	const data = (await res.json()) as {
		id: string
		status: string
		plan_id: string
		billing_info?: {next_billing_time?: string}
	}
	const plan = resolvePlan(c.env, data.plan_id)
	const periodEnd = data.billing_info?.next_billing_time
		? new Date(data.billing_info.next_billing_time)
		: null

	if (data.status === 'ACTIVE') {
		await upsertSubscription(c.env, {
			userId,
			plan,
			status: 'active',
			paypalSubscriptionId: subscriptionId,
			paypalPlanId: data.plan_id ?? null,
			currentPeriodEnd: periodEnd,
		})
		return c.json({message: 'Subscription activated', plan, pending: false})
	}

	await upsertSubscription(c.env, {
		userId,
		plan,
		status: 'pending',
		paypalSubscriptionId: subscriptionId,
		paypalPlanId: data.plan_id ?? null,
		currentPeriodEnd: periodEnd,
	})
	return c.json(
		{
			message:
				'Subscription approval received. PayPal still reports it as pending.',
			plan,
			pending: true,
			paypalStatus: data.status,
		},
		202,
	)
})

/** POST /subscriptions/cancel — cancel current subscription */
subscriptionsRouter.post('/cancel', async c => {
	const {sub: userId} = c.get('jwtPayload')
	if (!userId) return c.json({error: 'Unauthorized'}, 401)
	const db = getDb(c.env.DB)
	const sub = await db
		.select()
		.from(schema.subscriptions)
		.where(eq(schema.subscriptions.userId, userId))
		.get()

	if (!sub || sub.plan === 'free' || sub.status === 'cancelled')
		return c.json({error: 'No active subscription to cancel'}, 404)

	if (sub.paypalSubscriptionId) {
		const token = await getPayPalToken(c.env).catch(() => null)
		if (token) {
			await fetch(
				`${c.env.PAYPAL_BASE_URL}/v1/billing/subscriptions/${sub.paypalSubscriptionId}/cancel`,
				{
					method: 'POST',
					headers: {
						Authorization: `Bearer ${token}`,
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({reason: 'User requested cancellation'}),
				},
			).catch(() => {})
		}
	}

	await db
		.update(schema.subscriptions)
		.set({status: 'cancelled', updatedAt: new Date()})
		.where(eq(schema.subscriptions.userId, userId))
	return c.json({message: 'Subscription cancelled'})
})
