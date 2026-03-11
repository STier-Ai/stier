import {nanoid} from '@stier-ai/util/identifier'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {eq} from 'drizzle-orm'
import Stripe from 'stripe'
import {Hono} from 'hono'

export const subscriptionsRouter = new Hono<{
	Bindings: Env
	Variables: Variables
}>()

function getStripe(env: Env) {
	return new Stripe(env.STRIPE_SECRET_KEY, {
		apiVersion: '2026-02-25.clover' as Stripe.LatestApiVersion,
		httpClient: Stripe.createFetchHttpClient(),
	})
}

const PLAN_PRICES: Record<'pro' | 'enterprise', string> = {
	pro: '9.99',
	enterprise: '29.99',
}

async function upsertSubscription(
	env: Env,
	input: {
		userId: string
		plan: 'free' | 'pro' | 'enterprise'
		status: 'active' | 'cancelled' | 'pending'
		paypalSubscriptionId?: string | null
		paypalPlanId?: string | null
		stripeCustomerId?: string | null
		stripeSubscriptionId?: string | null
		stripePriceId?: string | null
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
				stripeCustomerId: input.stripeCustomerId,
				stripeSubscriptionId: input.stripeSubscriptionId,
				stripePriceId: input.stripePriceId,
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
		stripeCustomerId: input.stripeCustomerId,
		stripeSubscriptionId: input.stripeSubscriptionId,
		stripePriceId: input.stripePriceId,
		currentPeriodStart: new Date(),
		currentPeriodEnd: input.currentPeriodEnd,
		createdAt: new Date(),
		updatedAt: new Date(),
	})
}

export {upsertSubscription}

/** GET /subscriptions — return current subscription */
subscriptionsRouter.get('/', jwtMiddleware, async c => {
	const {sub: userId} = c.get('jwtPayload')
	if (!userId) return c.json({error: 'Unauthorized'}, 401)
	const db = getDb(c.env.DB)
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
					stripeSubscriptionId: sub.stripeSubscriptionId,
				}
			: {
					id: null,
					plan: 'free',
					status: 'active',
					currentPeriodEnd: null,
					paypalSubscriptionId: null,
					stripeSubscriptionId: null,
				},
		billing: {
			upgradesEnabled: true,
		},
	})
})

/** POST /subscriptions/checkout — create Stripe Checkout session */
subscriptionsRouter.post('/checkout', jwtMiddleware, async c => {
	const {sub: userId} = c.get('jwtPayload')
	if (!userId) return c.json({error: 'Unauthorized'}, 401)

	const body = await c.req.json().catch(() => null)
	const plan = (body as Record<string, unknown>)?.plan as
		| 'pro'
		| 'enterprise'
		| undefined
	if (!plan || !['pro', 'enterprise'].includes(plan))
		return c.json({error: 'Invalid plan. Choose pro or enterprise.'}, 400)

	const priceId =
		plan === 'pro'
			? c.env.STRIPE_PRO_PRICE_ID
			: c.env.STRIPE_ENTERPRISE_PRICE_ID
	if (!priceId) return c.json({error: 'Stripe is not configured'}, 500)

	const db = getDb(c.env.DB)
	const user = await db
		.select({email: schema.users.email})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()
	if (!user) return c.json({error: 'User not found'}, 404)

	const stripe = getStripe(c.env)
	const session = await stripe.checkout.sessions.create({
		customer_email: user.email,
		line_items: [{price: priceId, quantity: 1}],
		mode: 'subscription',
		success_url: `${c.env.WEB_URL}/dashboard/profile?session_id={CHECKOUT_SESSION_ID}`,
		cancel_url: `${c.env.WEB_URL}/dashboard/profile`,
		metadata: {userId, plan},
	})

	return c.json({url: session.url})
})

/** POST /subscriptions/webhook — Stripe webhook handler */
subscriptionsRouter.post('/webhook', async c => {
	const stripe = getStripe(c.env)
	const signature = c.req.header('stripe-signature')
	if (!signature) return c.json({error: 'No signature'}, 400)

	let event: Stripe.Event
	try {
		const rawBody = await c.req.text()
		event = await stripe.webhooks.constructEventAsync(
			rawBody,
			signature,
			c.env.STRIPE_WEBHOOK_SECRET,
		)
	} catch (err) {
		console.error('Webhook signature verification failed:', err)
		return c.json({error: 'Invalid signature'}, 400)
	}

	const db = getDb(c.env.DB)

	switch (event.type) {
		case 'checkout.session.completed': {
			const session = event.data.object as Stripe.Checkout.Session
			const {userId, plan} = session.metadata || {}
			if (!userId || !plan) break

			const subscription = await stripe.subscriptions.retrieve(
				session.subscription as string,
			)

			await upsertSubscription(c.env, {
				userId,
				plan: plan as 'pro' | 'enterprise',
				status: 'active',
				stripeCustomerId: session.customer as string,
				stripeSubscriptionId: session.subscription as string,
				stripePriceId: subscription.items.data[0]?.price.id,
				currentPeriodEnd: new Date(
					(subscription.items.data[0]?.current_period_end ?? 0) * 1000,
				),
			})
			break
		}

		case 'customer.subscription.updated': {
			const subscription = event.data.object as Stripe.Subscription
			const sub = await db
				.select()
				.from(schema.subscriptions)
				.where(eq(schema.subscriptions.stripeSubscriptionId, subscription.id))
				.get()

			if (sub) {
				const plan =
					subscription.items.data[0]?.price.id ===
					c.env.STRIPE_ENTERPRISE_PRICE_ID
						? 'enterprise'
						: 'pro'

				await db
					.update(schema.subscriptions)
					.set({
						plan,
						status: subscription.status === 'active' ? 'active' : 'pending',
						currentPeriodEnd: new Date(
							(subscription.items.data[0]?.current_period_end ?? 0) * 1000,
						),
						updatedAt: new Date(),
					})
					.where(eq(schema.subscriptions.id, sub.id))
			}
			break
		}

		case 'customer.subscription.deleted': {
			const subscription = event.data.object as Stripe.Subscription
			const sub = await db
				.select()
				.from(schema.subscriptions)
				.where(eq(schema.subscriptions.stripeSubscriptionId, subscription.id))
				.get()

			if (sub) {
				await db
					.update(schema.subscriptions)
					.set({
						status: 'cancelled',
						updatedAt: new Date(),
					})
					.where(eq(schema.subscriptions.id, sub.id))
			}
			break
		}
	}

	return c.json({ok: true})
})

/** POST /subscriptions/create — initiate manual PayPal.me payment */
subscriptionsRouter.post('/create', jwtMiddleware, async c => {
	const {sub: userId} = c.get('jwtPayload')
	if (!userId) return c.json({error: 'Unauthorized'}, 401)
	const body = await c.req.json().catch(() => null)
	const plan = (body as Record<string, unknown>)?.plan as
		| 'pro'
		| 'enterprise'
		| undefined
	if (!plan || !['pro', 'enterprise'].includes(plan))
		return c.json({error: 'Invalid plan. Choose pro or enterprise.'}, 400)

	const amount = PLAN_PRICES[plan]
	const paypalMe = c.env.PAYPAL_ME?.trim()
	const paymentUrl = paypalMe ? `${paypalMe}/${amount}` : null

	await upsertSubscription(c.env, {
		userId,
		plan,
		status: 'pending',
		paypalSubscriptionId: null,
		paypalPlanId: null,
		currentPeriodEnd: null,
	})

	return c.json({
		paymentUrl,
		plan,
		amount,
		instructions:
			`Send $${amount}/month via PayPal and your ${plan} plan will be activated within 24 hours. ` +
			`Include your account email in the payment note.`,
	})
})

/** POST /subscriptions/cancel — cancel current subscription */
subscriptionsRouter.post('/cancel', jwtMiddleware, async c => {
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

	if (sub.stripeSubscriptionId) {
		const stripe = getStripe(c.env)
		try {
			await stripe.subscriptions.update(sub.stripeSubscriptionId, {
				cancel_at_period_end: true,
			})
		} catch (err) {
			console.error('Failed to cancel Stripe subscription:', err)
		}
	}

	await db
		.update(schema.subscriptions)
		.set({status: 'cancelled', updatedAt: new Date()})
		.where(eq(schema.subscriptions.userId, userId))
	return c.json({message: 'Subscription cancelled'})
})
