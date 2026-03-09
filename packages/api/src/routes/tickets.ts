import {staffMiddleware} from '../middleware/staff'
import {desc, eq, inArray, sql} from 'drizzle-orm'
import {jwtMiddleware} from '../middleware/jwt'
import type {Env, Variables} from '../index'
import {getDb, schema} from '../db/index'
import {Hono} from 'hono'

type TicketStatus = 'open' | 'in_progress' | 'closed'

const allowedStatuses: TicketStatus[] = ['open', 'in_progress', 'closed']

function normalizeStatus(value: unknown): TicketStatus | null {
	if (
		typeof value === 'string' &&
		(allowedStatuses as string[]).includes(value.trim())
	) {
		return value.trim() as TicketStatus
	}
	return null
}

function parseAttachments(value: unknown): string[] {
	if (!Array.isArray(value)) {
		return []
	}
	return value
		.filter(item => typeof item === 'string')
		.map(item => item.trim())
		.filter(Boolean)
		.slice(0, 10)
}

function safeParseJsonArray(value: string): string[] {
	try {
		const parsed = JSON.parse(value) as unknown
		return parseAttachments(parsed)
	} catch {
		return []
	}
}

export const ticketsRouter = new Hono<{Bindings: Env; Variables: Variables}>()

ticketsRouter.use('/*', jwtMiddleware)

function getParamId(rawId: string | undefined): string | null {
	if (!rawId || !rawId.trim()) {
		return null
	}
	return rawId
}

ticketsRouter.get('/staff', staffMiddleware, async c => {
	const db = getDb(c.env.DB)
	const page = Math.max(1, Number(c.req.query('page') ?? '1'))
	const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') ?? '20')))
	const statusFilter = normalizeStatus(c.req.query('status'))
	const offset = (page - 1) * limit

	const whereClause = statusFilter
		? eq(schema.supportTickets.status, statusFilter)
		: undefined

	const [rows, countRows] = await Promise.all([
		db
			.select({
				id: schema.supportTickets.id,
				userId: schema.supportTickets.userId,
				subject: schema.supportTickets.subject,
				category: schema.supportTickets.category,
				status: schema.supportTickets.status,
				attachmentsJson: schema.supportTickets.attachmentsJson,
				createdAt: schema.supportTickets.createdAt,
				updatedAt: schema.supportTickets.updatedAt,
				userEmail: schema.users.email,
			})
			.from(schema.supportTickets)
			.innerJoin(
				schema.users,
				eq(schema.users.id, schema.supportTickets.userId),
			)
			.where(whereClause)
			.orderBy(desc(schema.supportTickets.updatedAt))
			.limit(limit)
			.offset(offset),
		db
			.select({count: sql<number>`count(*)`})
			.from(schema.supportTickets)
			.where(whereClause),
	])

	return c.json({
		tickets: rows.map(row => ({
			id: row.id,
			userId: row.userId,
			userEmail: row.userEmail,
			subject: row.subject,
			category: row.category,
			status: row.status,
			attachments: safeParseJsonArray(row.attachmentsJson),
			createdAt: row.createdAt,
			updatedAt: row.updatedAt,
		})),
		total: countRows[0]?.count ?? 0,
		page,
		limit,
		pages: Math.ceil((countRows[0]?.count ?? 0) / limit),
	})
})

ticketsRouter.get('/staff/:id', staffMiddleware, async c => {
	const db = getDb(c.env.DB)
	const ticketId = getParamId(c.req.param('id'))
	if (!ticketId) return c.json({error: 'Ticket id is required'}, 400)

	const ticket = await db
		.select({
			id: schema.supportTickets.id,
			userId: schema.supportTickets.userId,
			subject: schema.supportTickets.subject,
			category: schema.supportTickets.category,
			status: schema.supportTickets.status,
			attachmentsJson: schema.supportTickets.attachmentsJson,
			createdAt: schema.supportTickets.createdAt,
			updatedAt: schema.supportTickets.updatedAt,
			userEmail: schema.users.email,
		})
		.from(schema.supportTickets)
		.innerJoin(schema.users, eq(schema.users.id, schema.supportTickets.userId))
		.where(eq(schema.supportTickets.id, ticketId))
		.get()

	if (!ticket) return c.json({error: 'Ticket not found'}, 404)

	const replies = await db
		.select({
			id: schema.supportTicketReplies.id,
			ticketId: schema.supportTicketReplies.ticketId,
			authorUserId: schema.supportTicketReplies.authorUserId,
			authorRole: schema.supportTicketReplies.authorRole,
			message: schema.supportTicketReplies.message,
			createdAt: schema.supportTicketReplies.createdAt,
			authorEmail: schema.users.email,
		})
		.from(schema.supportTicketReplies)
		.innerJoin(
			schema.users,
			eq(schema.users.id, schema.supportTicketReplies.authorUserId),
		)
		.where(eq(schema.supportTicketReplies.ticketId, ticketId))
		.orderBy(schema.supportTicketReplies.createdAt)

	return c.json({
		ticket: {
			id: ticket.id,
			userId: ticket.userId,
			userEmail: ticket.userEmail,
			subject: ticket.subject,
			category: ticket.category,
			status: ticket.status,
			attachments: safeParseJsonArray(ticket.attachmentsJson),
			createdAt: ticket.createdAt,
			updatedAt: ticket.updatedAt,
		},
		replies,
	})
})

ticketsRouter.patch('/staff/:id/status', staffMiddleware, async c => {
	const db = getDb(c.env.DB)
	const ticketId = getParamId(c.req.param('id'))
	if (!ticketId) return c.json({error: 'Ticket id is required'}, 400)
	const body = await c.req.json().catch(() => null)
	const status = normalizeStatus(body?.status)
	if (!status) {
		return c.json({error: 'status must be open, in_progress, or closed'}, 400)
	}

	const ticket = await db
		.select({id: schema.supportTickets.id})
		.from(schema.supportTickets)
		.where(eq(schema.supportTickets.id, ticketId))
		.get()

	if (!ticket) return c.json({error: 'Ticket not found'}, 404)

	await db
		.update(schema.supportTickets)
		.set({status, updatedAt: new Date()})
		.where(eq(schema.supportTickets.id, ticketId))

	return c.json({ok: true, id: ticketId, status})
})

ticketsRouter.post('/staff/:id/replies', staffMiddleware, async c => {
	const db = getDb(c.env.DB)
	const ticketId = getParamId(c.req.param('id'))
	if (!ticketId) return c.json({error: 'Ticket id is required'}, 400)
	const actor = c.get('jwtPayload')
	const body = await c.req.json().catch(() => null)
	const message =
		typeof body?.message === 'string' ? body.message.trim() : undefined
	if (!message) return c.json({error: 'message is required'}, 400)

	const ticket = await db
		.select({id: schema.supportTickets.id})
		.from(schema.supportTickets)
		.where(eq(schema.supportTickets.id, ticketId))
		.get()
	if (!ticket) return c.json({error: 'Ticket not found'}, 404)

	const {nanoid} = await import('@stier-ai/util/identifier')
	await db.insert(schema.supportTicketReplies).values({
		id: nanoid(),
		ticketId,
		authorUserId: actor.sub,
		authorRole: actor.role,
		message,
		createdAt: new Date(),
	})
	await db
		.update(schema.supportTickets)
		.set({updatedAt: new Date()})
		.where(eq(schema.supportTickets.id, ticketId))

	return c.json({ok: true})
})

ticketsRouter.get('/', async c => {
	const db = getDb(c.env.DB)
	const userId = c.get('jwtPayload').sub
	const rows = await db
		.select({
			id: schema.supportTickets.id,
			subject: schema.supportTickets.subject,
			category: schema.supportTickets.category,
			status: schema.supportTickets.status,
			attachmentsJson: schema.supportTickets.attachmentsJson,
			createdAt: schema.supportTickets.createdAt,
			updatedAt: schema.supportTickets.updatedAt,
		})
		.from(schema.supportTickets)
		.where(eq(schema.supportTickets.userId, userId))
		.orderBy(desc(schema.supportTickets.updatedAt))

	return c.json({
		tickets: rows.map(row => ({
			...row,
			attachments: safeParseJsonArray(row.attachmentsJson),
		})),
	})
})

ticketsRouter.post('/', async c => {
	const db = getDb(c.env.DB)
	const userId = c.get('jwtPayload').sub
	const body = await c.req.json().catch(() => null)

	const subject = typeof body?.subject === 'string' ? body.subject.trim() : ''
	const message = typeof body?.message === 'string' ? body.message.trim() : ''
	const category =
		typeof body?.category === 'string' && body.category.trim()
			? body.category.trim().toLowerCase()
			: 'general'
	const attachments = parseAttachments(body?.attachments)

	if (!subject) return c.json({error: 'subject is required'}, 400)
	if (!message) return c.json({error: 'message is required'}, 400)

	const {nanoid} = await import('@stier-ai/util/identifier')
	const ticketId = nanoid()
	const replyId = nanoid()
	const now = new Date()

	await db.insert(schema.supportTickets).values({
		id: ticketId,
		userId,
		subject,
		category,
		status: 'open',
		attachmentsJson: JSON.stringify(attachments),
		createdAt: now,
		updatedAt: now,
	})
	await db.insert(schema.supportTicketReplies).values({
		id: replyId,
		ticketId,
		authorUserId: userId,
		authorRole: 'user',
		message,
		createdAt: now,
	})

	return c.json({ok: true, id: ticketId}, 201)
})

ticketsRouter.get('/:id', async c => {
	const db = getDb(c.env.DB)
	const ticketId = getParamId(c.req.param('id'))
	if (!ticketId) return c.json({error: 'Ticket id is required'}, 400)
	const actor = c.get('jwtPayload')
	const isStaff = actor.role === 'admin' || actor.role === 'moderator'

	const ticket = await db
		.select()
		.from(schema.supportTickets)
		.where(eq(schema.supportTickets.id, ticketId))
		.get()

	if (!ticket) return c.json({error: 'Ticket not found'}, 404)
	if (!isStaff && ticket.userId !== actor.sub)
		return c.json({error: 'Forbidden'}, 403)

	const replies = await db
		.select({
			id: schema.supportTicketReplies.id,
			ticketId: schema.supportTicketReplies.ticketId,
			authorUserId: schema.supportTicketReplies.authorUserId,
			authorRole: schema.supportTicketReplies.authorRole,
			message: schema.supportTicketReplies.message,
			createdAt: schema.supportTicketReplies.createdAt,
		})
		.from(schema.supportTicketReplies)
		.where(eq(schema.supportTicketReplies.ticketId, ticketId))
		.orderBy(schema.supportTicketReplies.createdAt)

	const replyAuthors = [...new Set(replies.map(reply => reply.authorUserId))]
	const authorMap = new Map<string, string>()
	if (replyAuthors.length > 0) {
		const users = await db
			.select({id: schema.users.id, email: schema.users.email})
			.from(schema.users)
			.where(inArray(schema.users.id, replyAuthors))
		for (const user of users) {
			authorMap.set(user.id, user.email)
		}
	}

	return c.json({
		ticket: {
			...ticket,
			attachments: safeParseJsonArray(ticket.attachmentsJson),
		},
		replies: replies.map(reply => ({
			...reply,
			authorEmail: authorMap.get(reply.authorUserId) ?? null,
		})),
	})
})

ticketsRouter.post('/:id/replies', async c => {
	const db = getDb(c.env.DB)
	const ticketId = getParamId(c.req.param('id'))
	if (!ticketId) return c.json({error: 'Ticket id is required'}, 400)
	const actor = c.get('jwtPayload')
	const isStaff = actor.role === 'admin' || actor.role === 'moderator'
	const body = await c.req.json().catch(() => null)
	const message =
		typeof body?.message === 'string' ? body.message.trim() : undefined
	if (!message) return c.json({error: 'message is required'}, 400)

	const ticket = await db
		.select()
		.from(schema.supportTickets)
		.where(eq(schema.supportTickets.id, ticketId))
		.get()
	if (!ticket) return c.json({error: 'Ticket not found'}, 404)
	if (!isStaff && ticket.userId !== actor.sub)
		return c.json({error: 'Forbidden'}, 403)
	if (!isStaff && ticket.status === 'closed') {
		return c.json({error: 'Cannot reply to a closed ticket'}, 400)
	}

	const {nanoid} = await import('@stier-ai/util/identifier')
	await db.insert(schema.supportTicketReplies).values({
		id: nanoid(),
		ticketId,
		authorUserId: actor.sub,
		authorRole: actor.role,
		message,
		createdAt: new Date(),
	})
	await db
		.update(schema.supportTickets)
		.set({updatedAt: new Date()})
		.where(eq(schema.supportTickets.id, ticketId))

	return c.json({ok: true})
})
