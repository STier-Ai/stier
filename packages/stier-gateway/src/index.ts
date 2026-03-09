import {parseModel, getProvider, allProviders} from '@stier-ai/plugin'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'
import {sha256Hex} from '@stier-ai/util/crypto'
import {cors} from 'hono/cors'
import {Hono} from 'hono'

export type Env = {
	KEY_INDEX: KVNamespace
	ACCOUNT_ID: string
	GATEWAY_ID: string
	API_URL: string
	INTERNAL_SECRET: string
}

type Variables = {userId: string}

const app = new Hono<{Bindings: Env; Variables: Variables}>()

app.use('/*', cors({origin: '*', allowMethods: ['GET', 'POST', 'OPTIONS']}))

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
async function fetchProviderKey(
	userId: string,
	provider: string,
	apiUrl: string,
	internalSecret: string,
): Promise<string | null> {
	const res = await fetch(
		`${apiUrl}/providers/internal/${userId}/${provider}`,
		{
			headers: {'X-Internal-Secret': internalSecret},
		},
	)
	if (!res.ok) return null
	const data = (await res.json()) as {apiKey: string}
	return data.apiKey
}

/** Log usage asynchronously — non-blocking */
function logUsage(
	userId: string,
	provider: string,
	model: string,
	usage: {promptTokens: number; completionTokens: number; totalTokens: number},
	apiUrl: string,
	internalSecret: string,
): void {
	const payload = {
		userId,
		provider,
		model,
		promptTokens: usage.promptTokens,
		completionTokens: usage.completionTokens,
		totalTokens: usage.totalTokens,
	}
	fetch(`${apiUrl}/usage/internal`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Internal-Secret': internalSecret,
		},
		body: JSON.stringify(payload),
	}).catch(() => {
		/* non-fatal */
	})
}

// ─── OpenAI-compat routes ────────────────────────────────────────────────────

app.get('/v1/models', async c => {
	const models = allProviders().flatMap(p =>
		p.id !== 'workers-ai'
			? []
			: [
					{
						id: `${p.id}/auto`,
						name: 'Workers AI',
						created: 0,
						owned_by: 'cloudflare',
					},
				],
	)

	// Add well-known model stubs for each provider
	const wellKnown = [
		{id: 'openai/gpt-4o', object: 'model', created: 0, owned_by: 'openai'},
		{id: 'openai/gpt-4o-mini', object: 'model', created: 0, owned_by: 'openai'},
		{id: 'openai/o1', object: 'model', created: 0, owned_by: 'openai'},
		{
			id: 'gemini/gemini-2.0-flash',
			object: 'model',
			created: 0,
			owned_by: 'google',
		},
		{
			id: 'gemini/gemini-1.5-pro',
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
		{
			id: 'openrouter/auto',
			object: 'model',
			created: 0,
			owned_by: 'openrouter',
		},
	]

	return c.json({object: 'list', data: [...models, ...wellKnown]})
})

app.post('/v1/chat/completions', async c => {
	const userId = await authenticateKey(
		c.req.header('Authorization'),
		c.env.KEY_INDEX,
	)
	if (!userId)
		return c.json({error: {message: 'Unauthorized', type: 'auth_error'}}, 401)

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

	const providerApiKey = await fetchProviderKey(
		userId,
		providerId,
		c.env.API_URL,
		c.env.INTERNAL_SECRET,
	)
	if (!providerApiKey)
		return c.json(
			{
				error: {
					message: `No API key configured for provider: ${providerId}`,
					type: 'invalid_request_error',
				},
			},
			400,
		)

	const aiGatewayBaseUrl = `https://gateway.ai.cloudflare.com/v1/${c.env.ACCOUNT_ID}/${c.env.GATEWAY_ID}`

	const ctx = {
		apiKey: providerApiKey,
		aiGatewayBaseUrl,
		accountId: c.env.ACCOUNT_ID,
		gatewayId: c.env.GATEWAY_ID,
	}

	const patchedReq = {...req, model: `${providerId}/${model}`}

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
		)
	}

	return c.json(result)
})

app.get('/health', c => c.json({ok: true, service: 'stier-gateway'}))

export default app
