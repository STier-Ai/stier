import {type Context, type Next} from 'hono'
import type {Env} from '../index'

export async function turnstileMiddleware(
	c: Context<{Bindings: Env}>,
	next: Next,
) {
	const body = await c.req.raw
		.clone()
		.json()
		.catch(() => ({}))
	const token = (body as Record<string, string>)['cf-turnstile-response']

	if (!token) return c.json({error: 'Missing Turnstile token'}, 400)

	const formData = new FormData()
	formData.append('secret', c.env.TURNSTILE_SECRET_KEY)
	formData.append('response', token)

	const result = await fetch(
		'https://challenges.cloudflare.com/turnstile/v0/siteverify',
		{
			method: 'POST',
			body: formData,
		},
	)

	const outcome = (await result.json()) as {success: boolean}
	if (!outcome.success)
		return c.json({error: 'Turnstile verification failed'}, 403)

	await next()
}
