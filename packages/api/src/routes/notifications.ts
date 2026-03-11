import {eq, and, desc, isNull, or, gt, isNotNull} from 'drizzle-orm'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {Hono} from 'hono'

export const notificationsRouter = new Hono<{
	Bindings: Env
	Variables: Variables
}>()

notificationsRouter.use('/*', jwtMiddleware)

/** GET /notifications — list visible notifications for current user with read status */
notificationsRouter.get('/', async c => {
	const payload = c.get('jwtPayload') as {sub?: string}
	const userId = payload.sub ?? ''
	const db = getDb(c.env.DB)
	const now = new Date()

	const rows = await db
		.select({
			id: schema.notifications.id,
			title: schema.notifications.title,
			body: schema.notifications.body,
			type: schema.notifications.type,
			target: schema.notifications.target,
			createdAt: schema.notifications.createdAt,
			expiresAt: schema.notifications.expiresAt,
			readAt: schema.notificationReads.readAt,
		})
		.from(schema.notifications)
		.leftJoin(
			schema.notificationReads,
			and(
				eq(schema.notificationReads.notificationId, schema.notifications.id),
				eq(schema.notificationReads.userId, userId),
			),
		)
		.where(
			or(
				isNull(schema.notifications.expiresAt),
				gt(schema.notifications.expiresAt, now),
			),
		)
		.orderBy(desc(schema.notifications.createdAt))
		.limit(50)
		.all()

	return c.json(
		rows.map(r => ({
			id: r.id,
			title: r.title,
			body: r.body,
			type: r.type,
			target: r.target,
			createdAt: r.createdAt,
			expiresAt: r.expiresAt ?? null,
			read: r.readAt !== null,
		})),
	)
})

/** GET /notifications/unread-count */
notificationsRouter.get('/unread-count', async c => {
	const payload = c.get('jwtPayload') as {sub?: string}
	const userId = payload.sub ?? ''
	const db = getDb(c.env.DB)
	const now = new Date()

	const rows = await db
		.select({
			id: schema.notifications.id,
			readAt: schema.notificationReads.readAt,
		})
		.from(schema.notifications)
		.leftJoin(
			schema.notificationReads,
			and(
				eq(schema.notificationReads.notificationId, schema.notifications.id),
				eq(schema.notificationReads.userId, userId),
			),
		)
		.where(
			or(
				isNull(schema.notifications.expiresAt),
				gt(schema.notifications.expiresAt, now),
			),
		)
		.all()

	const count = rows.filter(r => r.readAt === null).length

	return c.json({count})
})

/** POST /notifications/:id/read — mark a notification as read */
notificationsRouter.post('/:id/read', async c => {
	const payload = c.get('jwtPayload') as {sub?: string}
	const userId = payload.sub ?? ''
	const notificationId = c.req.param('id')
	const db = getDb(c.env.DB)

	// Verify notification exists
	const [notif] = await db
		.select({id: schema.notifications.id})
		.from(schema.notifications)
		.where(eq(schema.notifications.id, notificationId))
		.limit(1)

	if (!notif) return c.json({error: 'Notification not found'}, 404)

	// Insert or ignore if already read (primary key conflict = already read)
	await db
		.insert(schema.notificationReads)
		.values({
			userId,
			notificationId,
			readAt: new Date(),
		})
		.onConflictDoNothing()

	return c.json({ok: true})
})

/** POST /notifications/read-all — mark all notifications as read */
notificationsRouter.post('/read-all', async c => {
	const payload = c.get('jwtPayload') as {sub?: string}
	const userId = payload.sub ?? ''
	const db = getDb(c.env.DB)
	const now = new Date()

	// Get all unread notification ids for this user
	const rows = await db
		.select({
			id: schema.notifications.id,
			readAt: schema.notificationReads.readAt,
		})
		.from(schema.notifications)
		.leftJoin(
			schema.notificationReads,
			and(
				eq(schema.notificationReads.notificationId, schema.notifications.id),
				eq(schema.notificationReads.userId, userId),
			),
		)
		.where(
			or(
				isNull(schema.notifications.expiresAt),
				gt(schema.notifications.expiresAt, now),
			),
		)
		.all()

	const unread = rows.filter(r => r.readAt === null)

	if (unread.length === 0) return c.json({ok: true, marked: 0})

	await db
		.insert(schema.notificationReads)
		.values(
			unread.map(r => ({
				userId,
				notificationId: r.id,
				readAt: new Date(),
			})),
		)
		.onConflictDoNothing()

	return c.json({ok: true, marked: unread.length})
})
