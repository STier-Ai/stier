import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export class GroqProvider implements LLMProvider {
	readonly id = 'groq'
	readonly name = 'Groq'

	private static readonly BASE_URL = 'https://api.groq.com/openai/v1'

	async models(_ctx: ProviderContext): Promise<ProviderModel[]> {
		return [
			{
				id: 'llama-3.3-70b-versatile',
				name: 'Llama 3.3 70B Versatile',
				contextWindow: 128000,
			},
			{
				id: 'llama-3.1-8b-instant',
				name: 'Llama 3.1 8B Instant',
				contextWindow: 128000,
			},
			{id: 'gemma2-9b-it', name: 'Gemma 2 9B IT', contextWindow: 8192},
			{
				id: 'mixtral-8x7b-32768',
				name: 'Mixtral 8x7B 32768',
				contextWindow: 32768,
			},
		]
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		const {stream: _stream, model: rawModel, ...rest} = req
		const model = rawModel.replace(/^groq\//, '')
		const res = await fetch(`${GroqProvider.BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: false}),
		})
		if (!res.ok) {
			const text = await res.text()
			throw new Error(`Groq error ${res.status}: ${text}`)
		}
		return res.json() as Promise<ChatCompletionResponse>
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		const {model: rawModel, ...rest} = req
		const model = rawModel.replace(/^groq\//, '')
		const res = await fetch(`${GroqProvider.BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: true}),
		})
		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`Groq stream error ${res.status}: ${text}`)
		}
		return res.body
	}
}
