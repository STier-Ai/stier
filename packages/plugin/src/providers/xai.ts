import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export class XAIProvider implements LLMProvider {
	readonly id = 'xai'
	readonly name = 'xAI (Grok)'

	private static readonly BASE_URL = 'https://api.x.ai/v1'

	async models(_ctx: ProviderContext): Promise<ProviderModel[]> {
		return [
			{
				id: 'grok-2-latest',
				name: 'Grok 2',
				contextWindow: 131072,
				description: 'xAI Grok 2 — latest flagship model',
			},
			{
				id: 'grok-2-mini',
				name: 'Grok 2 Mini',
				contextWindow: 131072,
				description: 'Faster, lighter Grok 2 variant',
			},
			{
				id: 'grok-beta',
				name: 'Grok Beta',
				contextWindow: 131072,
				description: 'Grok beta with experimental features',
			},
		]
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		const {stream: _stream, model: rawModel, ...rest} = req
		const model = rawModel.replace(/^xai\//, '')
		const res = await fetch(`${XAIProvider.BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: false}),
		})
		if (!res.ok) {
			const text = await res.text()
			throw new Error(`xAI error ${res.status}: ${text}`)
		}
		return res.json() as Promise<ChatCompletionResponse>
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		const {model: rawModel, ...rest} = req
		const model = rawModel.replace(/^xai\//, '')
		const res = await fetch(`${XAIProvider.BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: true}),
		})
		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`xAI stream error ${res.status}: ${text}`)
		}
		return res.body
	}
}
