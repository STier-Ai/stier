import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export class KivestProvider implements LLMProvider {
	id = 'kivest'
	name = 'Kivest AI'
	baseUrl = 'https://ai.ezif.in/v1'

	async models(_ctx: ProviderContext): Promise<ProviderModel[]> {
		// Static list based on user provided data
		return [
			{id: 'gpt-5.2', name: 'GPT 5.2'},
			{id: 'claude-opus-4.5', name: 'Claude Opus 4.5'},
			{id: 'gemini-3-flash', name: 'Gemini 3 Flash'},
			{id: 'grok-4.1-fast', name: 'Grok 4.1 Fast'},
			{id: 'qwen3.5-397b-a17b', name: 'Qwen 3.5 397B'},
			{id: 'qwen3.5-122b-a10b', name: 'Qwen 3.5 122B'},
			{id: 'qwen3.5-35b-a3b', name: 'Qwen 3.5 35B'},
			{id: 'qwen3.5-27b', name: 'Qwen 3.5 27B'},
			{id: 'qwen3.5-plus', name: 'Qwen 3.5 Plus'},
			{id: 'qwen3.5-flash', name: 'Qwen 3.5 Flash'},
			{id: 'glm-5', name: 'GLM 5'},
			{id: 'glm-4.7', name: 'GLM 4.7'},
			{id: 'glm-4.6', name: 'GLM 4.6'},
			{id: 'glm-4.5', name: 'GLM 4.5'},
			{id: 'glm-4.5-air', name: 'GLM 4.5 Air'},
			{id: 'kimi', name: 'Kimi'},
		]
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		if (!ctx.apiKey) throw new Error('Kivest API key required')

		const res = await fetch(`${this.baseUrl}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
				...(ctx.aiGatewayBaseUrl && {
					'cf-aig-base-url': ctx.aiGatewayBaseUrl,
				}),
			},
			body: JSON.stringify(req),
		})

		if (!res.ok) {
			const text = await res.text()
			throw new Error(`Kivest error ${res.status}: ${text}`)
		}

		return res.json()
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		if (!ctx.apiKey) throw new Error('Kivest API key required')

		const res = await fetch(`${this.baseUrl}/chat/completions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
				...(ctx.aiGatewayBaseUrl && {
					'cf-aig-base-url': ctx.aiGatewayBaseUrl,
				}),
			},
			body: JSON.stringify({...req, stream: true}),
		})

		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`Kivest error ${res.status}: ${text}`)
		}

		return res.body
	}
}
