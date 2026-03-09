/** Shared HTTP response helpers for Cloudflare Workers (Hono compatible) */

export type JsonBody<T = unknown> =
	| {success: true; data: T}
	| {success: false; error: string; code?: string}

export function ok<T>(data: T, status = 200): Response {
	const body: JsonBody<T> = {success: true, data}
	return new Response(JSON.stringify(body), {
		status,
		headers: {'Content-Type': 'application/json'},
	})
}

export function created<T>(data: T): Response {
	return ok(data, 201)
}

export function err(message: string, status = 400, code?: string): Response {
	const body: JsonBody<never> = {success: false, error: message, code}
	return new Response(JSON.stringify(body), {
		status,
		headers: {'Content-Type': 'application/json'},
	})
}

export function noContent(): Response {
	return new Response(null, {status: 204})
}

export function unauthorized(message = 'Unauthorized'): Response {
	return err(message, 401, 'UNAUTHORIZED')
}

export function forbidden(message = 'Forbidden'): Response {
	return err(message, 403, 'FORBIDDEN')
}

export function notFound(message = 'Not found'): Response {
	return err(message, 404, 'NOT_FOUND')
}

export function internalError(message = 'Internal server error'): Response {
	return err(message, 500, 'INTERNAL_ERROR')
}
