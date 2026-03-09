import type {Env, Variables} from '../index'
import {type Context, type Next} from 'hono'

/** Middleware that enforces admin or moderator role — must be applied after jwtMiddleware */
export async function staffMiddleware(
	c: Context<{Bindings: Env; Variables: Variables}>,
	next: Next,
) {
	const payload = c.get('jwtPayload')
	if (!payload || (payload.role !== 'admin' && payload.role !== 'moderator')) {
		return c.json({error: {message: 'Staff access required'}}, 403)
	}
	await next()
}
