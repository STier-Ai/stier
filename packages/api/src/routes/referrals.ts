import {nanoid} from '@stier-ai/util/identifier'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {eq} from 'drizzle-orm'
import {Hono} from 'hono'

export const referralsRouter = new Hono<{Bindings: Env; Variables: Variables}>()

/** Reward tiers: number of successful referrals → reward description */
const REWARD_TIERS = [
	{referrals: 1, reward: '1 week pro'},
	{referrals: 5, reward: '1 month pro'},
	{referrals: 20, reward: '3 months pro'},
]

referralsRouter.use('*', jwtMiddleware)

/** GET /referrals/stats — returns the user's referral code and stats */
referralsRouter.get('/stats', async c => {
	const {sub: userId} = c.get('jwtPayload')
	const db = getDb(c.env.DB)

	const user = await db
		.select({referralCode: schema.users.referralCode})
		.from(schema.users)
		.where(eq(schema.users.id, userId))
		.get()

	if (!user) return c.json({error: 'User not found'}, 404)

	const allReferrals = await db
		.select()
		.from(schema.referrals)
		.where(eq(schema.referrals.referrerId, userId))
		.all()

	const total = allReferrals.length
	const rewarded = allReferrals.filter(r => r.rewardGranted).length

	const nextTier = REWARD_TIERS.find(t => total < t.referrals) ?? null

	const shareUrl = user.referralCode
		? `https://stier.ai/auth/register?ref=${user.referralCode}`
		: null

	return c.json({
		referralCode: user.referralCode,
		shareUrl,
		stats: {total, rewarded},
		tiers: REWARD_TIERS,
		nextTier,
	})
})

/** POST /referrals/use — apply a referral code post-registration */
referralsRouter.post('/use', async c => {
	const {sub: userId} = c.get('jwtPayload')
	const body = await c.req.json().catch(() => null)
	const code = body?.code as string | undefined
	if (!code) return c.json({error: 'code is required'}, 400)

	const db = getDb(c.env.DB)

	const existing = await db
		.select({id: schema.referrals.id})
		.from(schema.referrals)
		.where(eq(schema.referrals.referredUserId, userId))
		.get()

	if (existing)
		return c.json({error: 'You have already used a referral code'}, 409)

	const referrer = await db
		.select({id: schema.users.id})
		.from(schema.users)
		.where(eq(schema.users.referralCode, code))
		.get()

	if (!referrer) return c.json({error: 'Invalid referral code'}, 404)
	if (referrer.id === userId)
		return c.json({error: 'You cannot use your own referral code'}, 400)

	await db.insert(schema.referrals).values({
		id: nanoid(),
		referrerId: referrer.id,
		referredUserId: userId,
		rewardGranted: false,
		createdAt: new Date(),
	})

	return c.json({message: 'Referral code applied successfully'})
})
