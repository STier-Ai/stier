import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

/** OpenRouter provider — uses OpenAI-compatible API via AI Gateway */
export class OpenRouterProvider implements LLMProvider {
	readonly id = 'openrouter'
	readonly name = 'OpenRouter'

	private static readonly BASE_URL = 'https://openrouter.ai'

	async models(ctx: ProviderContext): Promise<ProviderModel[]> {
		const res = await fetch(`${OpenRouterProvider.BASE_URL}/api/v1/models`, {
			headers: {Authorization: `Bearer ${ctx.apiKey}`},
		})
		if (!res.ok) return []
		const data = (await res.json()) as {
			data: Array<{
				id: string
				name: string
				context_length?: number
				architecture?: {modality?: string}
			}>
		}
		return data.data
			.filter(
				m =>
					!m.id.endsWith(':free') &&
					(m.architecture?.modality === 'text->text' ||
						m.architecture?.modality === undefined),
			)
			.slice(0, 100)
			.map(m => ({
				id: m.id,
				name: m.name,
				contextWindow: m.context_length,
			}))
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		const {stream: _stream, model: rawModel, ...rest} = req
		const model = rawModel.replace(/^openrouter\//, '')
		const res = await fetch(
			`${OpenRouterProvider.BASE_URL}/api/v1/chat/completions`,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${ctx.apiKey}`,
					'HTTP-Referer': 'https://stier.ai',
					'X-Title': 'stier-ai gateway',
				},
				body: JSON.stringify({...rest, model, stream: false}),
			},
		)
		if (!res.ok) {
			const text = await res.text()
			throw new Error(`OpenRouter error ${res.status}: ${text}`)
		}
		return res.json() as Promise<ChatCompletionResponse>
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		const {model: rawModel, ...rest} = req
		const model = rawModel.replace(/^openrouter\//, '')
		const res = await fetch(
			`${OpenRouterProvider.BASE_URL}/api/v1/chat/completions`,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${ctx.apiKey}`,
					'HTTP-Referer': 'https://stier.ai',
					'X-Title': 'stier-ai gateway',
				},
				body: JSON.stringify({...rest, model, stream: true}),
			},
		)
		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`OpenRouter stream error ${res.status}: ${text}`)
		}
		return res.body
	}
}
