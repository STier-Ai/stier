import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

/** Workers AI free-tier model IDs (Cloudflare platform-funded). */
export const WORKERS_AI_FREE_MODELS: ProviderModel[] = [
	{
		id: '@cf/meta/llama-3.1-8b-instruct',
		name: 'Llama 3.1 8B Instruct',
		contextWindow: 128000,
		description:
			'Meta Llama 3.1 8B — fast, free tier via Cloudflare Workers AI',
	},
	{
		id: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
		name: 'Llama 3.3 70B Instruct (FP8 Fast)',
		contextWindow: 128000,
		description:
			'Meta Llama 3.3 70B — high quality, free tier via Cloudflare Workers AI',
	},
	{
		id: '@cf/google/gemma-3-12b-it',
		name: 'Gemma 3 12B IT',
		contextWindow: 131072,
		description: 'Google Gemma 3 12B instruction-tuned, free tier',
	},
	{
		id: '@cf/mistral/mistral-7b-instruct-v0.2',
		name: 'Mistral 7B Instruct v0.2',
		contextWindow: 32768,
		description: 'Mistral 7B instruct, free tier via Cloudflare Workers AI',
	},
	{
		id: '@cf/qwen/qwen2.5-coder-32b-instruct',
		name: 'Qwen 2.5 Coder 32B Instruct',
		contextWindow: 131072,
		description: 'Qwen 2.5 Coder 32B — best-in-class coding model, free tier',
	},
]

type WorkersAiTextOutput = {
	response?: string
	usage?: {
		prompt_tokens: number
		completion_tokens: number
		total_tokens: number
	}
}

/** Converts the Workers AI SSE stream to OpenAI-compatible SSE format. */
function adaptWorkersAiStream(
	source: ReadableStream<Uint8Array>,
	modelId: string,
): ReadableStream<Uint8Array> {
	const id = `chatcmpl-wai-${Date.now()}`
	const encoder = new TextEncoder()
	const decoder = new TextDecoder()
	let buffer = ''

	const transform = new TransformStream<Uint8Array, Uint8Array>({
		transform(chunk, controller) {
			buffer += decoder.decode(chunk, {stream: true})
			const lines = buffer.split('\n')
			buffer = lines.pop() ?? ''

			for (const line of lines) {
				const trimmed = line.trim()
				if (!trimmed) continue
				if (trimmed === 'data: [DONE]') {
					controller.enqueue(encoder.encode('data: [DONE]\n\n'))
					continue
				}
				if (!trimmed.startsWith('data: ')) continue
				try {
					const parsed = JSON.parse(trimmed.slice(6)) as {response?: string}
					const content = parsed.response ?? ''
					if (!content) continue
					const openAIChunk = {
						id,
						object: 'chat.completion.chunk',
						created: Math.floor(Date.now() / 1000),
						model: modelId,
						choices: [
							{
								index: 0,
								delta: {content},
								finish_reason: null,
							},
						],
					}
					controller.enqueue(
						encoder.encode(`data: ${JSON.stringify(openAIChunk)}\n\n`),
					)
				} catch {
					// ignore malformed SSE frames
				}
			}
		},
		flush(controller) {
			// Emit any remaining buffer content, then close
			if (
				buffer.trim().startsWith('data: ') &&
				buffer.trim() !== 'data: [DONE]'
			) {
				try {
					const parsed = JSON.parse(buffer.trim().slice(6)) as {
						response?: string
					}
					const content = parsed.response ?? ''
					if (content) {
						const id2 = `chatcmpl-wai-${Date.now()}`
						const chunk = {
							id: id2,
							object: 'chat.completion.chunk',
							created: Math.floor(Date.now() / 1000),
							model: modelId,
							choices: [{index: 0, delta: {content}, finish_reason: null}],
						}
						controller.enqueue(
							encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`),
						)
					}
				} catch {
					// ignore
				}
			}
			controller.enqueue(encoder.encode('data: [DONE]\n\n'))
		},
	})

	return source.pipeThrough(transform)
}

export class WorkersAIProvider implements LLMProvider {
	readonly id = 'workers-ai'
	readonly name = 'Cloudflare Workers AI'

	async models(_ctx: ProviderContext): Promise<ProviderModel[]> {
		return WORKERS_AI_FREE_MODELS
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		if (!ctx.ai) throw new Error('Workers AI binding (ctx.ai) is not available')
		const {stream: _stream, model: rawModel, ...rest} = req
		const model = rawModel.replace(/^workers-ai\//, '')

		const result = (await ctx.ai.run(
			model as Parameters<typeof ctx.ai.run>[0],
			{
				messages: rest.messages,
				max_tokens: rest.max_tokens ?? 4096,
			},
		)) as WorkersAiTextOutput

		const content = result.response ?? ''
		return {
			id: `chatcmpl-wai-${Date.now()}`,
			object: 'chat.completion',
			created: Math.floor(Date.now() / 1000),
			model: rawModel,
			choices: [
				{
					index: 0,
					message: {role: 'assistant', content},
					finish_reason: 'stop',
				},
			],
			usage: {
				prompt_tokens: result.usage?.prompt_tokens ?? 0,
				completion_tokens: result.usage?.completion_tokens ?? 0,
				total_tokens: result.usage?.total_tokens ?? 0,
			},
		}
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		if (!ctx.ai) throw new Error('Workers AI binding (ctx.ai) is not available')
		const {model: rawModel, ...rest} = req
		const model = rawModel.replace(/^workers-ai\//, '')

		const source = (await ctx.ai.run(
			model as Parameters<typeof ctx.ai.run>[0],
			{
				messages: rest.messages,
				max_tokens: rest.max_tokens ?? 4096,
				stream: true,
			},
		)) as ReadableStream<Uint8Array>

		return adaptWorkersAiStream(source, rawModel)
	}
}
