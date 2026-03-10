import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export class DeepSeekProvider implements LLMProvider {
	readonly id = 'deepseek'
	readonly name = 'DeepSeek'

	private static readonly BASE_URL = 'https://api.deepseek.com/v1'

	async models(_ctx: ProviderContext): Promise<ProviderModel[]> {
		return [
			{
				id: 'deepseek-chat',
				name: 'DeepSeek Chat',
				contextWindow: 64000,
				description: 'Versatile chat model with strong reasoning',
			},
			{
				id: 'deepseek-coder',
				name: 'DeepSeek Coder',
				contextWindow: 128000,
				description: 'Optimised for code generation and completion',
			},
			{
				id: 'deepseek-reasoner',
				name: 'DeepSeek Reasoner (R1)',
				contextWindow: 64000,
				description: 'Chain-of-thought reasoning model',
			},
		]
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		const {stream: _stream, model: rawModel, ...rest} = req
		const model = rawModel.replace(/^deepseek\//, '')
		const res = await fetch(`${DeepSeekProvider.BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: false}),
		})
		if (!res.ok) {
			const text = await res.text()
			throw new Error(`DeepSeek error ${res.status}: ${text}`)
		}
		return res.json() as Promise<ChatCompletionResponse>
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		const {model: rawModel, ...rest} = req
		const model = rawModel.replace(/^deepseek\//, '')
		const res = await fetch(`${DeepSeekProvider.BASE_URL}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...rest, model, stream: true}),
		})
		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`DeepSeek stream error ${res.status}: ${text}`)
		}
		return res.body
	}
}
