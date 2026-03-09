import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export class OpenAIProvider implements LLMProvider {
	readonly id = 'openai'
	readonly name = 'OpenAI'

	private baseUrl(ctx: ProviderContext): string {
		return `${ctx.aiGatewayBaseUrl}/openai`
	}

	async models(ctx: ProviderContext): Promise<ProviderModel[]> {
		const res = await fetch(`${this.baseUrl(ctx)}/v1/models`, {
			headers: {Authorization: `Bearer ${ctx.apiKey}`},
		})
		if (!res.ok) throw new Error(`OpenAI models error: ${res.status}`)
		const data = (await res.json()) as {data: Array<{id: string}>}
		return data.data
			.filter(m => m.id.startsWith('gpt-'))
			.map(m => ({id: m.id, name: m.id}))
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		const {stream: _stream, model: rawModel, ...rest} = req
		const model = rawModel.replace(/^openai\//, '')
		const res = await fetch(`${this.baseUrl(ctx)}/v1/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: false}),
		})
		if (!res.ok) {
			const text = await res.text()
			throw new Error(`OpenAI error ${res.status}: ${text}`)
		}
		return res.json() as Promise<ChatCompletionResponse>
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		const {model: rawModel, ...rest} = req
		const model = rawModel.replace(/^openai\//, '')
		const res = await fetch(`${this.baseUrl(ctx)}/v1/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: true}),
		})
		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`OpenAI stream error ${res.status}: ${text}`)
		}
		return res.body
	}
}
