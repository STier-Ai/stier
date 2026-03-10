export type SupportedProvider =
	| 'openai'
	| 'gemini'
	| 'anthropic'
	| 'openrouter'
	| 'workers-ai'
	| 'groq'
	| 'mistral'
	| 'cohere'
	| 'perplexity'
	| 'together'
	| 'xai'
	| 'deepseek'
	| 'fireworks'
	| 'azure-openai'

export const FREE_PROVIDERS = ['workers-ai'] as const
export type FreeProvider = (typeof FREE_PROVIDERS)[number]

export const WORKERS_AI_FREE_MODELS = [
	'workers-ai/@cf/meta/llama-3.1-8b-instruct',
	'workers-ai/@cf/meta/llama-3.3-70b-instruct-fp8-fast',
	'workers-ai/@cf/google/gemma-3-12b-it',
	'workers-ai/@cf/mistral/mistral-7b-instruct-v0.2',
	'workers-ai/@cf/qwen/qwen2.5-coder-32b-instruct',
] as const

export type WorkersAIFreeModel = (typeof WORKERS_AI_FREE_MODELS)[number]

export const FREE_DAILY_LIMIT = 100

export type FreeUsage = {
	used: number
	limit: number
	resetsAt: string
}

/**
 * Fetch free-tier usage for the authenticated user.
 *
 * @param baseUrl - stier API base URL (default: https://api.stier-ai.workers.dev)
 * @param token   - Bearer token (`sk-stier-*`)
 */
export async function freeUsage(
	baseUrl: string,
	token: string,
): Promise<FreeUsage> {
	const url = `${baseUrl.replace(/\/$/, '')}/usage/free`
	const res = await fetch(url, {
		headers: {Authorization: `Bearer ${token}`},
	})
	if (!res.ok) {
		throw new Error(`freeUsage: ${res.status} ${res.statusText}`)
	}
	return res.json() as Promise<FreeUsage>
}
