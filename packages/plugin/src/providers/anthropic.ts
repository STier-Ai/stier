import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export class AnthropicProvider implements LLMProvider {
	readonly id = 'anthropic'
	readonly name = 'Anthropic'

	private static readonly FALLBACK_MODELS: ProviderModel[] = [
		{
			id: 'claude-3-5-haiku-latest',
			name: 'Claude 3.5 Haiku',
			contextWindow: 200_000,
		},
		{id: 'claude-opus-4-5', name: 'Claude Opus 4.5', contextWindow: 200_000},
		{
			id: 'claude-sonnet-4-5',
			name: 'Claude Sonnet 4.5',
			contextWindow: 200_000,
		},
	]

	private static readonly BASE_URL = 'https://api.anthropic.com'

	async models(ctx: ProviderContext): Promise<ProviderModel[]> {
		if (!ctx.apiKey) return AnthropicProvider.FALLBACK_MODELS
		try {
			const res = await fetch(`${AnthropicProvider.BASE_URL}/v1/models`, {
				headers: {
					'x-api-key': ctx.apiKey,
					'anthropic-version': '2023-06-01',
				},
			})
			if (!res.ok) return AnthropicProvider.FALLBACK_MODELS
			const data = (await res.json()) as {
				data?: Array<{
					id: string
					display_name?: string
					type?: string
					context_window?: number
				}>
			}
			if (!Array.isArray(data.data)) return AnthropicProvider.FALLBACK_MODELS
			return data.data
				.filter(m => m.type === 'model' || m.type === undefined)
				.map(m => ({
					id: m.id,
					name: m.display_name ?? m.id,
					contextWindow: m.context_window,
				}))
		} catch {
			return AnthropicProvider.FALLBACK_MODELS
		}
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		if (!ctx.apiKey) throw new Error('Anthropic API key is required')
		const {model: rawModel, messages, stream: _s, max_tokens, ...rest} = req
		const model = rawModel.replace(/^anthropic\//, '')
		const system = messages.find(m => m.role === 'system')
		const msgs = messages
			.filter(m => m.role !== 'system')
			.map(m => ({
				role: m.role as 'user' | 'assistant',
				content: typeof m.content === 'string' ? m.content : '',
			}))

		const res = await fetch(`${AnthropicProvider.BASE_URL}/v1/messages`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-api-key': ctx.apiKey,
				'anthropic-version': '2023-06-01',
			},
			body: JSON.stringify({
				model,
				max_tokens: max_tokens ?? 4096,
				...(system && {
					system: typeof system.content === 'string' ? system.content : '',
				}),
				messages: msgs,
				...rest,
			}),
		})
		if (!res.ok) {
			const text = await res.text()
			throw new Error(`Anthropic error ${res.status}: ${text}`)
		}
		const data = (await res.json()) as {
			id: string
			content: Array<{type: string; text: string}>
			model: string
			stop_reason: string
			usage: {input_tokens: number; output_tokens: number}
		}
		return {
			id: data.id,
			object: 'chat.completion',
			created: Math.floor(Date.now() / 1000),
			model: data.model,
			choices: [
				{
					index: 0,
					message: {
						role: 'assistant',
						content: data.content[0]?.text ?? '',
					},
					finish_reason: data.stop_reason,
				},
			],
			usage: {
				prompt_tokens: data.usage.input_tokens,
				completion_tokens: data.usage.output_tokens,
				total_tokens: data.usage.input_tokens + data.usage.output_tokens,
			},
		}
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		if (!ctx.apiKey) throw new Error('Anthropic API key is required')
		const {
			model: rawModel,
			messages,
			max_tokens,
			stream: _stream,
			...rest
		} = req
		const model = rawModel.replace(/^anthropic\//, '')
		const system = messages.find(m => m.role === 'system')
		const msgs = messages
			.filter(m => m.role !== 'system')
			.map(m => ({
				role: m.role as 'user' | 'assistant',
				content: typeof m.content === 'string' ? m.content : '',
			}))
		const res = await fetch(`${AnthropicProvider.BASE_URL}/v1/messages`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'x-api-key': ctx.apiKey,
				'anthropic-version': '2023-06-01',
			},
			body: JSON.stringify({
				model,
				max_tokens: max_tokens ?? 4096,
				...(system && {
					system: typeof system.content === 'string' ? system.content : '',
				}),
				messages: msgs,
				stream: true,
				...rest,
			}),
		})
		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`Anthropic stream error ${res.status}: ${text}`)
		}
		return res.body
	}
}
