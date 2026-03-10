import {getKVMonitors, processCronTrigger} from './monitoring'
import type {Env, StatusApiResponse} from './types'
import {renderStatusPage} from './render'
import {statusConfig} from './config'

function createEmptyState() {
	return {
		lastUpdate: {allOperational: true},
		monitors: {},
	}
}

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'no-store',
		},
	})
}

async function handleStatusRequest(env: Env): Promise<Response> {
	try {
		const state = (await getKVMonitors(env)) ?? createEmptyState()
		const payload: StatusApiResponse = {
			config: statusConfig,
			state,
		}
		return new Response(JSON.stringify(payload), {
			headers: {
				'content-type': 'application/json; charset=utf-8',
				'cache-control': 'public, max-age=30',
				'access-control-allow-origin': '*',
			},
		})
	} catch {
		const fallback: StatusApiResponse = {
			config: statusConfig,
			state: createEmptyState(),
		}
		return new Response(JSON.stringify(fallback), {
			headers: {
				'content-type': 'application/json; charset=utf-8',
				'cache-control': 'no-store',
				'access-control-allow-origin': '*',
			},
		})
	}
}

async function handlePageRequest(env: Env): Promise<Response> {
	const state = (await getKVMonitors(env)) ?? createEmptyState()
	const html = renderStatusPage({
		config: statusConfig,
		state,
	})

	return new Response(html, {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'cache-control': 'no-store',
		},
	})
}

const worker: ExportedHandler<Env> = {
	async fetch(request, env, ctx) {
		const url = new URL(request.url)

		if (url.pathname === '/api/status' && request.method === 'OPTIONS') {
			return new Response(null, {
				status: 204,
				headers: {
					'access-control-allow-origin': '*',
					'access-control-allow-methods': 'GET, OPTIONS',
					'access-control-allow-headers': 'content-type',
				},
			})
		}

		if (url.pathname === '/api/status' && request.method === 'GET') {
			return handleStatusRequest(env)
		}

		if (url.pathname === '/api/trigger-cron') {
			if (request.method !== 'POST') {
				return jsonResponse({error: 'Method Not Allowed'}, 405)
			}

			await processCronTrigger(env, ctx)
			return jsonResponse({ok: true})
		}

		return handlePageRequest(env)
	},

	async scheduled(_controller, env, ctx) {
		await processCronTrigger(env, ctx)
	},
}

export default worker
