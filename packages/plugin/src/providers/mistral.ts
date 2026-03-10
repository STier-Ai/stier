import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export class MistralProvider implements LLMProvider {
	readonly id = 'mistral'
	readonly name = 'Mistral AI'

	private static readonly BASE_URL = 'https://api.mistral.ai/v1'

	async models(_ctx: ProviderContext): Promise<ProviderModel[]> {
		return [
			{
				id: 'mistral-small-latest',
				name: 'Mistral Small',
				contextWindow: 32768,
			},
			{
				id: 'mistral-medium-latest',
				name: 'Mistral Medium',
				contextWindow: 32768,
			},
			{
				id: 'mistral-large-latest',
				name: 'Mistral Large',
				contextWindow: 131072,
			},
			{id: 'codestral-latest', name: 'Codestral', contextWindow: 32768},
		]
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		const {stream: _stream, model: rawModel, ...rest} = req
		const model = rawModel.replace(/^mistral\//, '')
		const res = await fetch(`${MistralProvider.BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: false}),
		})
		if (!res.ok) {
			const text = await res.text()
			throw new Error(`Mistral error ${res.status}: ${text}`)
		}
		return res.json() as Promise<ChatCompletionResponse>
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		const {model: rawModel, ...rest} = req
		const model = rawModel.replace(/^mistral\//, '')
		const res = await fetch(`${MistralProvider.BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: true}),
		})
		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`Mistral stream error ${res.status}: ${text}`)
		}
		return res.body
	}
}
