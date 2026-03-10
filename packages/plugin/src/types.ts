import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export interface ChatCompletionChunk {
	id: string
	object: 'chat.completion.chunk'
	created: number
	model: string
	choices: Array<{
		index: number
		delta: {role?: string; content?: string}
		finish_reason: string | null
	}>
}

export interface ChatCompletionResponse {
	id: string
	object: 'chat.completion'
	created: number
	model: string
	choices: Array<{
		index: number
		message: {role: string; content: string}
		finish_reason: string
	}>
	usage: {
		prompt_tokens: number
		completion_tokens: number
		total_tokens: number
	}
}

export interface ProviderModel {
	id: string
	name: string
	contextWindow?: number
	description?: string
}

/** Config passed to each provider at request time */
export interface ProviderContext {
	/** User's raw API key for this provider (not set for Workers AI free tier) */
	apiKey?: string
	/** Cloudflare AI Gateway base URL (already includes account + gateway ID) */
	aiGatewayBaseUrl: string
	/** CF Workers `fetch` (bound to execution context) */
	fetch?: typeof fetch
	/** Cloudflare AI binding — only present for the workers-ai free-tier provider */
	ai?: Ai
}

/** Core interface every provider plugin must implement */
export interface LLMProvider {
	/** Unique slug: 'openai' | 'gemini' | 'anthropic' | 'workers-ai' | 'openrouter' */
	readonly id: string
	/** Human-readable display name */
	readonly name: string

	/** Return list of supported models */
	models(ctx: ProviderContext): Promise<ProviderModel[]>

	/** Non-streaming chat completion */
	chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse>

	/** Streaming chat completion — returns a ReadableStream of SSE data */
	stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>>
}
