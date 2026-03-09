import type {Env, Variables} from '../index'
import {type Context, type Next} from 'hono'

/** Middleware that enforces admin role — must be applied after jwtMiddleware */
export async function adminMiddleware(
	c: Context<{Bindings: Env; Variables: Variables}>,
	next: Next,
) {
	const payload = c.get('jwtPayload')
	if (!payload || payload.role !== 'admin') {
		return c.json({error: {message: 'Admin access required'}}, 403)
	}
	await next()
}
