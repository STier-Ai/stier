import {type Context, type Next} from 'hono'
import type {Env} from '../index'

export type JwtPayload = {
	sub: string // userId
	email: string
	role: string
	iat: number
	exp: number
}

/** Sign a JWT using Web Crypto (HS256) */
export async function signJwt(
	payload: Omit<JwtPayload, 'iat' | 'exp'>,
	secret: string,
	expiresInSeconds = 60 * 60 * 24 * 7, // 7 days
): Promise<string> {
	const header = {alg: 'HS256', typ: 'JWT'}
	const now = Math.floor(Date.now() / 1000)
	const claims: JwtPayload = {...payload, iat: now, exp: now + expiresInSeconds}

	const enc = (obj: object) =>
		btoa(JSON.stringify(obj))
			.replace(/=/g, '')
			.replace(/\+/g, '-')
			.replace(/\//g, '_')

	const input = `${enc(header)}.${enc(claims)}`
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(secret),
		{name: 'HMAC', hash: 'SHA-256'},
		false,
		['sign'],
	)
	const sig = await crypto.subtle.sign(
		'HMAC',
		key,
		new TextEncoder().encode(input),
	)
	const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)))
		.replace(/=/g, '')
		.replace(/\+/g, '-')
		.replace(/\//g, '_')

	return `${input}.${sigB64}`
}

/** Verify a JWT — returns payload or null */
export async function verifyJwt(
	token: string,
	secret: string,
): Promise<JwtPayload | null> {
	try {
		const [headerB64, payloadB64, sigB64] = token.split('.')
		if (!headerB64 || !payloadB64 || !sigB64) return null

		const key = await crypto.subtle.importKey(
			'raw',
			new TextEncoder().encode(secret),
			{name: 'HMAC', hash: 'SHA-256'},
			false,
			['verify'],
		)

		const toBase64Url = (s: string) =>
			s.replace(/-/g, '+').replace(/_/g, '/') +
			'=='.slice(0, (4 - (s.length % 4)) % 4)

		const sigBytes = Uint8Array.from(atob(toBase64Url(sigB64)), c =>
			c.charCodeAt(0),
		)
		const valid = await crypto.subtle.verify(
			'HMAC',
			key,
			sigBytes,
			new TextEncoder().encode(`${headerB64}.${payloadB64}`),
		)
		if (!valid) return null

		const payload = JSON.parse(atob(toBase64Url(payloadB64))) as JwtPayload
		if (payload.exp < Math.floor(Date.now() / 1000)) return null
		return payload
	} catch {
		return null
	}
}

/** Hono middleware — enforces Bearer JWT in Authorization header */
type JwtVariables = {jwtPayload: JwtPayload}

export async function jwtMiddleware(
	c: Context<{Bindings: Env; Variables: JwtVariables}>,
	next: Next,
) {
	const authHeader = c.req.header('Authorization')
	const token = authHeader?.startsWith('Bearer ')
		? authHeader.slice(7)
		: c.req.header('Cookie')?.match(/auth=([^;]+)/)?.[1]

	if (!token) return c.json({error: 'Unauthorized'}, 401)

	const payload = await verifyJwt(token, c.env.JWT_SECRET)
	if (!payload) return c.json({error: 'Unauthorized'}, 401)

	c.set('jwtPayload', payload)
	await next()
}
