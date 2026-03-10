import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest} from '@stier-ai/util/schema'

export class OpenCodeProvider implements LLMProvider {
	id = 'opencode'
	name = 'OpenCode'
	baseUrl = 'https://api.opencode.ai/zen'

	async models(_ctx: ProviderContext): Promise<ProviderModel[]> {
		// OpenAI-compatible endpoint; expose a minimal static list
		return [
			{id: 'gpt-4o-mini', name: 'GPT-4o Mini (compat)'},
			{id: 'gpt-4o', name: 'GPT-4o (compat)'},
		]
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		if (!ctx.apiKey) throw new Error('OpenCode API key required')

		const res = await fetch(`${this.baseUrl}/chatcompletions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify(req),
		})

		if (!res.ok) {
			const text = await res.text()
			throw new Error(`OpenCode error ${res.status}: ${text}`)
		}

		return res.json()
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		if (!ctx.apiKey) throw new Error('OpenCode API key required')

		const res = await fetch(`${this.baseUrl}/chatcompletions`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${ctx.apiKey}`,
			},
			body: JSON.stringify({...req, stream: true}),
		})

		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`OpenCode error ${res.status}: ${text}`)
		}

		return res.body
	}
}
