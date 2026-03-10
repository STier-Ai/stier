import type {ChatCompletionRequest} from '@stier-ai/util/schema'
import {parseModel, getProvider} from '@stier-ai/plugin'
import type {ProviderContext} from '@stier-ai/plugin'
import {sha256Hex} from '@stier-ai/util/crypto'
import {cors} from 'hono/cors'
import {Hono} from 'hono'

export type Env = {
	KEY_INDEX: KVNamespace
	ACCOUNT_ID: string
	GATEWAY_ID: string
	API_URL: string
	INTERNAL_SECRET: string
	API_SERVICE: Fetcher
	AI?: Ai
	FREE_DAILY_LIMIT?: string
	GLOBAL_DAILY_LIMIT?: string
}

type Variables = {userId: string}

const app = new Hono<{Bindings: Env; Variables: Variables}>()

app.use('/*', cors({origin: '*', allowMethods: ['GET', 'POST', 'OPTIONS']}))

function statusFromMessage(message: string): number | null {
	const match = message.match(/\b([45]\d{2})\b/)
	if (!match) return null
	const parsed = Number(match[1])
	return Number.isFinite(parsed) ? parsed : null
}

/** Authenticate stier API key from Authorization: Bearer sk-stier-... */
async function authenticateKey(
	authHeader: string | undefined,
	kv: KVNamespace,
): Promise<string | null> {
	if (!authHeader?.startsWith('Bearer ')) return null
	const key = authHeader.slice(7).trim()
	if (!key.startsWith('sk-stier-')) return null
	const hash = await sha256Hex(key)
	return kv.get(hash)
}

/** Fetch a provider's decrypted API key from the api service */
type ProviderKeyFetchResult =
	| {ok: true; apiKey: string}
	| {ok: false; status: number; message: string}

async function fetchProviderKey(
	userId: string,
	provider: string,
	apiUrl: string,
	internalSecret: string,
	apiService?: Fetcher,
): Promise<ProviderKeyFetchResult> {
	try {
		const lookupPath = `/providers/internal/${encodeURIComponent(userId)}/${encodeURIComponent(provider)}`
		const headers = {'X-Internal-Secret': internalSecret}
		const lookupUrl = new URL(lookupPath, apiUrl).toString()
		const res = apiService
			? await apiService.fetch(
					new Request(`https://stier-api.internal${lookupPath}`, {headers}),
				)
			: await fetch(lookupUrl, {headers})

		const rawBody = await res.text()
		let payload: {
			apiKey?: string
			error?: string
		} | null = null
		try {
			payload = rawBody
				? (JSON.parse(rawBody) as {apiKey?: string; error?: string})
				: null
		} catch {
			payload = null
		}

		if (!res.ok) {
			return {
				ok: false,
				status: res.status,
				message:
					payload?.error ??
					(rawBody.length > 0
						? rawBody.slice(0, 120)
						: `Provider key lookup failed at ${lookupUrl}`),
			}
		}
		if (!payload?.apiKey) {
			return {
				ok: false,
				status: 500,
				message: 'Provider key missing in response',
			}
		}
		return {ok: true, apiKey: payload.apiKey}
	} catch {
		return {ok: false, status: 503, message: 'Provider key service unreachable'}
	}
}

/** Log usage asynchronously — non-blocking */
function logUsage(
	userId: string,
	provider: string,
	model: string,
	usage: {promptTokens: number; completionTokens: number; totalTokens: number},
	apiUrl: string,
	internalSecret: string,
	apiService?: Fetcher,
	isFree?: boolean,
): void {
	const payload = {
		userId,
		provider,
		model,
		promptTokens: usage.promptTokens,
		completionTokens: usage.completionTokens,
		totalTokens: usage.totalTokens,
		isFree: isFree ?? false,
	}
	const path = '/usage/internal'
	const request = new Request(
		apiService ? `https://stier-api.internal${path}` : `${apiUrl}${path}`,
		{
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Internal-Secret': internalSecret,
			},
			body: JSON.stringify(payload),
		},
	)
	const req = apiService ? apiService.fetch(request) : fetch(request)
	req.catch(() => {
		/* non-fatal */
	})
}

// ─── Free provider constants & helpers ──────────────────────────────────────

/** Providers that never require a user API key (platform-funded via CF AI binding) */
const FREE_PROVIDERS = new Set(['workers-ai'])

const FREE_MODEL_ENTRIES = [
	{
		id: 'workers-ai/@cf/meta/llama-3.1-8b-instruct',
		object: 'model',
		created: 0,
		owned_by: 'stier-free',
	},
	{
		id: 'workers-ai/@cf/meta/llama-3.3-70b-instruct-fp8-fast',
		object: 'model',
		created: 0,
		owned_by: 'stier-free',
	},
	{
		id: 'workers-ai/@cf/google/gemma-3-12b-it',
		object: 'model',
		created: 0,
		owned_by: 'stier-free',
	},
	{
		id: 'workers-ai/@cf/mistral/mistral-7b-instruct-v0.2',
		object: 'model',
		created: 0,
		owned_by: 'stier-free',
	},
	{
		id: 'workers-ai/@cf/qwen/qwen2.5-coder-32b-instruct',
		object: 'model',
		created: 0,
		owned_by: 'stier-free',
	},
] as const

/** Check per-user daily free quota and increment atomically in KV.
 *  Key: `freeQuota:{userId}:{YYYY-MM-DD}` — TTL 24 h to auto-expire. */
async function checkAndIncrementFreeQuota(
	userId: string,
	kv: KVNamespace,
	dailyLimit: number,
): Promise<{allowed: boolean; remaining: number}> {
	const today = new Date().toISOString().slice(0, 10)
	const key = `freeQuota:${userId}:${today}`
	const stored = await kv.get(key)
	const used = stored ? parseInt(stored, 10) : 0
	if (used >= dailyLimit) return {allowed: false, remaining: 0}
	await kv.put(key, String(used + 1), {expirationTtl: 86400})
	return {allowed: true, remaining: dailyLimit - used - 1}
}

// ─── OpenAI-compat routes ────────────────────────────────────────────────────

const wellKnown = [
	{id: 'openai/gpt-4o', object: 'model', created: 0, owned_by: 'openai'},
	{id: 'openai/gpt-4o-mini', object: 'model', created: 0, owned_by: 'openai'},
	{id: 'openai/gpt-4.1-mini', object: 'model', created: 0, owned_by: 'openai'},
	{id: 'openai/o1', object: 'model', created: 0, owned_by: 'openai'},
	{
		id: 'kivest/gpt-5.2',
		object: 'model',
		created: 0,
		owned_by: 'kivest',
	},
	{
		id: 'kivest/qwen3.5-flash',
		object: 'model',
		created: 0,
		owned_by: 'kivest',
	},
	{
		id: 'opencode/gpt-4o-mini',
		object: 'model',
		created: 0,
		owned_by: 'opencode',
	},
	{
		id: 'gemini/gemini-2.5-flash',
		object: 'model',
		created: 0,
		owned_by: 'google',
	},
	{
		id: 'gemini/gemini-2.5-pro',
		object: 'model',
		created: 0,
		owned_by: 'google',
	},
	{
		id: 'gemini/gemini-2.0-flash',
		object: 'model',
		created: 0,
		owned_by: 'google',
	},
	{
		id: 'gemini/gemini-2.0-flash-lite',
		object: 'model',
		created: 0,
		owned_by: 'google',
	},
	{
		id: 'anthropic/claude-sonnet-4-5',
		object: 'model',
		created: 0,
		owned_by: 'anthropic',
	},
	{
		id: 'anthropic/claude-3-5-haiku-latest',
		object: 'model',
		created: 0,
		owned_by: 'anthropic',
	},
	{id: 'openrouter/auto', object: 'model', created: 0, owned_by: 'openrouter'},
]

app.get('/v1/models', async c => {
	const userId = await authenticateKey(
		c.req.header('Authorization'),
		c.env.KEY_INDEX,
	)

	if (!userId) {
		return c.json({object: 'list', data: [...wellKnown, ...FREE_MODEL_ENTRIES]})
	}

	// Fetch models from all providers the user has configured, in parallel
	const PROVIDER_IDS = [
		'openai',
		'gemini',
		'anthropic',
		'openrouter',
		'kivest',
		'opencode',
	] as const
	const PROVIDER_OWNED_BY: Record<string, string> = {
		openai: 'openai',
		gemini: 'google',
		anthropic: 'anthropic',
		openrouter: 'openrouter',
		kivest: 'kivest',
		opencode: 'opencode',
	}

	const aiGatewayBaseUrl = `https://gateway.ai.cloudflare.com/v1/${c.env.ACCOUNT_ID}/${c.env.GATEWAY_ID}`

	const results = await Promise.allSettled(
		PROVIDER_IDS.map(async providerId => {
			const keyResult = await fetchProviderKey(
				userId,
				providerId,
				c.env.API_URL,
				c.env.INTERNAL_SECRET,
				c.env.API_SERVICE,
			)
			if (!keyResult.ok) return []

			const plugin = getProvider(providerId)
			if (!plugin) return []

			const ctx = {
				apiKey: keyResult.apiKey,
				aiGatewayBaseUrl,
				accountId: c.env.ACCOUNT_ID,
				gatewayId: c.env.GATEWAY_ID,
			}

			const timeout = new Promise<never>((_, reject) =>
				setTimeout(() => reject(new Error('timeout')), 7000),
			)
			const providerModels = await Promise.race([plugin.models(ctx), timeout])

			return providerModels.map(m => ({
				id: `${providerId}/${m.id}`,
				object: 'model',
				created: 0,
				owned_by: PROVIDER_OWNED_BY[providerId] ?? providerId,
			}))
		}),
	)

	const dynamicModels = results.flatMap(r =>
		r.status === 'fulfilled' ? r.value : [],
	)

	if (dynamicModels.length === 0) {
		return c.json({object: 'list', data: [...wellKnown, ...FREE_MODEL_ENTRIES]})
	}

	// Deduplicate by id, then always append free models
	const seen = new Set<string>()
	const deduped = dynamicModels.filter(m => {
		if (seen.has(m.id)) return false
		seen.add(m.id)
		return true
	})

	return c.json({object: 'list', data: [...deduped, ...FREE_MODEL_ENTRIES]})
})

/** Check per-user global daily request limit and increment in KV. */
async function checkGlobalRateLimit(
	userId: string,
	kv: KVNamespace,
	dailyLimit: number,
): Promise<{allowed: boolean; remaining: number}> {
	const today = new Date().toISOString().slice(0, 10)
	const key = `rateLimit:${userId}:${today}`
	const stored = await kv.get(key)
	const used = stored ? parseInt(stored, 10) : 0
	if (used >= dailyLimit) return {allowed: false, remaining: 0}
	await kv.put(key, String(used + 1), {expirationTtl: 86400})
	return {allowed: true, remaining: dailyLimit - used - 1}
}

app.post('/v1/chat/completions', async c => {
	const userId = await authenticateKey(
		c.req.header('Authorization'),
		c.env.KEY_INDEX,
	)
	if (!userId)
		return c.json({error: {message: 'Unauthorized', type: 'auth_error'}}, 401)

	// Global rate limit check
	const globalLimit = parseInt(c.env.GLOBAL_DAILY_LIMIT ?? '1000', 10)
	const globalQuota = await checkGlobalRateLimit(
		userId,
		c.env.KEY_INDEX,
		globalLimit,
	)
	if (!globalQuota.allowed) {
		return c.json(
			{
				error: {
					message: `Global daily limit of ${globalLimit} requests reached. Resets at midnight UTC. Upgrade to Pro for higher limits.`,
					type: 'rate_limit_error',
				},
			},
			429,
		)
	}

	const req = (await c.req.json()) as ChatCompletionRequest
	const {provider: providerId, model} = parseModel(req.model)

	const plugin = getProvider(providerId)
	if (!plugin)
		return c.json(
			{
				error: {
					message: `Unknown provider: ${providerId}`,
					type: 'invalid_request_error',
				},
			},
			400,
		)

	// ─── Free provider bypass (Workers AI via CF AI binding) ───────────────────
	if (FREE_PROVIDERS.has(providerId)) {
		const dailyLimit = parseInt(c.env.FREE_DAILY_LIMIT ?? '100', 10)
		const quota = await checkAndIncrementFreeQuota(
			userId,
			c.env.KEY_INDEX,
			dailyLimit,
		)
		if (!quota.allowed) {
			return c.json(
				{
					error: {
						message: `Free tier daily limit of ${dailyLimit} requests reached. Resets at midnight UTC.`,
						type: 'rate_limit_error',
					},
				},
				429,
			)
		}

		const aiGatewayBaseUrl = `https://gateway.ai.cloudflare.com/v1/${c.env.ACCOUNT_ID}/${c.env.GATEWAY_ID}`

		if (!c.env.AI) {
			return c.json(
				{
					error: {
						message: 'Workers AI binding is not available on this instance.',
						type: 'internal_error',
					},
				},
				503,
			)
		}
		const freeCtx: ProviderContext = {ai: c.env.AI, aiGatewayBaseUrl}
		const freeReq: ChatCompletionRequest = {
			...req,
			model: `${providerId}/${model}`,
		}

		const remainingHeader = {
			'X-Free-Requests-Remaining': String(quota.remaining),
		}
		try {
			if (req.stream) {
				const stream = await plugin.stream(freeReq, freeCtx)
				return new Response(stream, {
					headers: {
						...remainingHeader,
						'Content-Type': 'text/event-stream',
						'Cache-Control': 'no-cache',
						Connection: 'keep-alive',
					},
				})
			}
			const result = await plugin.chat(freeReq, freeCtx)
			if (result.usage) {
				logUsage(
					userId,
					providerId,
					model,
					{
						promptTokens: result.usage.prompt_tokens ?? 0,
						completionTokens: result.usage.completion_tokens ?? 0,
						totalTokens: result.usage.total_tokens ?? 0,
					},
					c.env.API_URL,
					c.env.INTERNAL_SECRET,
					c.env.API_SERVICE,
					true,
				)
			}
			return c.json(result, 200, remainingHeader)
		} catch (error) {
			const message =
				error instanceof Error ? error.message : 'Free provider request failed'
			return c.json({error: {message, type: 'provider_error'}}, 502)
		}
	}
	// ─────────────────────────────────────────────────────────────────────────

	const providerKeyResult = await fetchProviderKey(
		userId,
		providerId,
		c.env.API_URL,
		c.env.INTERNAL_SECRET,
		c.env.API_SERVICE,
	)
	if (!providerKeyResult.ok) {
		if (providerKeyResult.status === 404) {
			return c.json(
				{
					error: {
						message: `No API key configured for provider: ${providerId}`,
						type: 'invalid_request_error',
					},
				},
				400,
			)
		}

		if (providerKeyResult.status === 401 || providerKeyResult.status === 403) {
			return c.json(
				{
					error: {
						message:
							'Provider key service authentication failed. Please contact support.',
						type: 'internal_error',
					},
				},
				502,
			)
		}

		return c.json(
			{
				error: {
					message: `Provider key service error: ${providerKeyResult.message}`,
					type: 'internal_error',
				},
			},
			502,
		)
	}
	const providerApiKey = providerKeyResult.apiKey

	const aiGatewayBaseUrl = `https://gateway.ai.cloudflare.com/v1/${c.env.ACCOUNT_ID}/${c.env.GATEWAY_ID}`

	const ctx = {
		apiKey: providerApiKey,
		aiGatewayBaseUrl,
		accountId: c.env.ACCOUNT_ID,
		gatewayId: c.env.GATEWAY_ID,
	}

	const patchedReq = {...req, model: `${providerId}/${model}`}

	try {
		if (req.stream) {
			const stream = await plugin.stream(patchedReq, ctx)
			return new Response(stream, {
				headers: {
					'Content-Type': 'text/event-stream',
					'Cache-Control': 'no-cache',
					Connection: 'keep-alive',
				},
			})
		}

		const result = await plugin.chat(patchedReq, ctx)

		if (result.usage) {
			logUsage(
				userId,
				providerId,
				req.model,
				{
					promptTokens: result.usage.prompt_tokens ?? 0,
					completionTokens: result.usage.completion_tokens ?? 0,
					totalTokens: result.usage.total_tokens ?? 0,
				},
				c.env.API_URL,
				c.env.INTERNAL_SECRET,
				c.env.API_SERVICE,
			)
		}

		return c.json(result)
	} catch (error) {
		const message =
			error instanceof Error ? error.message : 'Provider request failed'
		const lower = message.toLowerCase()
		const status = statusFromMessage(message)

		// Try to extract the actual provider error body embedded in plugin error strings
		// e.g. "OpenRouter error 400: {"error":{"message":"No credits"}}"
		let providerErrorMsg: string | null = null
		const bodyMatch = message.match(/(?:error|stream error) \d{3}: (.+)$/s)
		if (bodyMatch?.[1]) {
			try {
				const parsed = JSON.parse(bodyMatch[1]) as Record<string, unknown>
				const errObj = parsed?.error as Record<string, unknown> | undefined
				providerErrorMsg =
					(errObj?.message as string) ?? (parsed?.message as string) ?? null
			} catch {
				// not JSON — ignore
			}
		}

		if (
			status === 401 ||
			status === 403 ||
			lower.includes('unauthorized') ||
			lower.includes('forbidden')
		) {
			return c.json(
				{
					error: {
						message: `Provider API key rejected for ${providerId}. Update it in Dashboard > Providers.`,
						type: 'provider_auth_error',
					},
				},
				400,
			)
		}

		if (
			status === 402 ||
			(lower.includes('insufficient') && lower.includes('credit'))
		) {
			return c.json(
				{
					error: {
						message: `Insufficient credits on your ${providerId} account. Add credits to continue using this provider.`,
						type: 'provider_credits_error',
					},
				},
				402,
			)
		}

		if (
			status === 429 ||
			lower.includes('rate limit') ||
			lower.includes('quota')
		) {
			return c.json(
				{
					error: {
						message: `Provider rate limit reached for ${providerId}. Retry shortly or switch model/provider.`,
						type: 'provider_rate_limit_error',
					},
				},
				429,
			)
		}

		if (
			(status !== null && status >= 500) ||
			lower.includes('timeout') ||
			lower.includes('timed out') ||
			lower.includes('service unavailable') ||
			lower.includes('bad gateway')
		) {
			return c.json(
				{
					error: {
						message: `Provider upstream is temporarily unavailable for ${providerId}. Please retry.`,
						type: 'provider_upstream_error',
					},
				},
				502,
			)
		}

		// Other 4xx — surface the actual provider error when available
		if (status !== null && status >= 400 && status < 500) {
			return c.json(
				{
					error: {
						message: providerErrorMsg
							? `${providerId} error: ${providerErrorMsg}`
							: `Provider returned an error (HTTP ${status}) for ${providerId}. Check model name and request format.`,
						type: 'provider_client_error',
					},
				},
				400,
			)
		}

		return c.json(
			{
				error: {
					message: providerErrorMsg
						? `Provider error from ${providerId}: ${providerErrorMsg}`
						: `Provider request failed for ${providerId}. Please retry or switch model/provider.`,
					type: 'provider_error',
				},
			},
			502,
		)
	}
})

app.get('/health', c => c.json({ok: true, service: 'stier-gateway'}))

export default app
