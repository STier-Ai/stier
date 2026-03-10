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

const PLAN_PRICES: Record<'pro' | 'enterprise', string> = {
	pro: '9.99',
	enterprise: '29.99',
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

export {upsertSubscription}

/** GET /subscriptions — return current subscription */
subscriptionsRouter.get('/', async c => {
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
				}
			: {
					id: null,
					plan: 'free',
					status: 'active',
					currentPeriodEnd: null,
					paypalSubscriptionId: null,
				},
		billing: {
			upgradesEnabled: true,
		},
	})
})

/** POST /subscriptions/create — initiate manual PayPal.me payment */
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

	await db
		.update(schema.subscriptions)
		.set({status: 'cancelled', updatedAt: new Date()})
		.where(eq(schema.subscriptions.userId, userId))
	return c.json({message: 'Subscription cancelled'})
})
