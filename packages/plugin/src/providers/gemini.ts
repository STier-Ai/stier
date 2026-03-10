import type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionResponse,
} from '../types'
import type {ChatCompletionRequest, Message} from '@stier-ai/util/schema'

interface GeminiContent {
	role: 'user' | 'model'
	parts: Array<{text: string}>
}

interface GeminiResponse {
	candidates: Array<{
		content: {parts: Array<{text: string}>; role: string}
		finishReason: string
	}>
	usageMetadata: {
		promptTokenCount: number
		candidatesTokenCount: number
		totalTokenCount: number
	}
}

function toGeminiMessages(messages: Message[]): GeminiContent[] {
	const system = messages.find(m => m.role === 'system')
	const rest = messages.filter(m => m.role !== 'system')
	const result: GeminiContent[] = []

	// Prepend system prompt to first user message
	if (system && rest.length > 0) {
		const systemText = typeof system.content === 'string' ? system.content : ''
		const firstMsg = rest[0]
		const firstText =
			firstMsg && typeof firstMsg.content === 'string' ? firstMsg.content : ''
		result.push({
			role: 'user',
			parts: [{text: systemText ? `${systemText}\n\n${firstText}` : firstText}],
		})
		rest.slice(1).forEach(m =>
			result.push({
				role: m.role === 'assistant' ? 'model' : 'user',
				parts: [{text: typeof m.content === 'string' ? m.content : ''}],
			}),
		)
	} else {
		rest.forEach(m =>
			result.push({
				role: m.role === 'assistant' ? 'model' : 'user',
				parts: [{text: typeof m.content === 'string' ? m.content : ''}],
			}),
		)
	}
	return result
}

export class GeminiProvider implements LLMProvider {
	readonly id = 'gemini'
	readonly name = 'Google Gemini'

	private static readonly FALLBACK_MODELS: ProviderModel[] = [
		{
			id: 'gemini-2.5-flash',
			name: 'Gemini 2.5 Flash',
			contextWindow: 1_048_576,
		},
		{
			id: 'gemini-2.5-pro',
			name: 'Gemini 2.5 Pro',
			contextWindow: 2_097_152,
		},
		{
			id: 'gemini-2.0-flash',
			name: 'Gemini 2.0 Flash',
			contextWindow: 1_048_576,
		},
		{
			id: 'gemini-2.0-flash-lite',
			name: 'Gemini 2.0 Flash Lite',
			contextWindow: 1_048_576,
		},
	]

	private static readonly BASE_URL = 'https://generativelanguage.googleapis.com'

	async models(ctx: ProviderContext): Promise<ProviderModel[]> {
		try {
			const res = await fetch(
				`${GeminiProvider.BASE_URL}/v1beta/models?key=${ctx.apiKey}&pageSize=200`,
			)
			if (!res.ok) return GeminiProvider.FALLBACK_MODELS
			const data = (await res.json()) as {
				models?: Array<{
					name: string
					displayName?: string
					inputTokenLimit?: number
					supportedGenerationMethods?: string[]
				}>
			}
			if (!Array.isArray(data.models)) return GeminiProvider.FALLBACK_MODELS
			return data.models
				.filter(m =>
					Array.isArray(m.supportedGenerationMethods)
						? m.supportedGenerationMethods.includes('generateContent')
						: false,
				)
				.map(m => ({
					id: m.name.replace(/^models\//, ''),
					name: m.displayName ?? m.name.replace(/^models\//, ''),
					contextWindow: m.inputTokenLimit,
				}))
		} catch {
			return GeminiProvider.FALLBACK_MODELS
		}
	}

	async chat(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ChatCompletionResponse> {
		const model = req.model.replace(/^gemini\//, '')
		const contents = toGeminiMessages(req.messages)
		const res = await fetch(
			`${GeminiProvider.BASE_URL}/v1beta/models/${model}:generateContent?key=${ctx.apiKey}`,
			{
				method: 'POST',
				headers: {'Content-Type': 'application/json'},
				body: JSON.stringify({
					contents,
					generationConfig: {
						...(req.temperature !== undefined && {
							temperature: req.temperature,
						}),
						...(req.max_tokens !== undefined && {
							maxOutputTokens: req.max_tokens,
						}),
					},
				}),
			},
		)
		if (!res.ok) {
			const text = await res.text()
			throw new Error(`Gemini error ${res.status}: ${text}`)
		}
		const data = (await res.json()) as GeminiResponse
		const content = data.candidates[0]?.content.parts[0]?.text ?? ''
		return {
			id: `chatcmpl-${Date.now()}`,
			object: 'chat.completion',
			created: Math.floor(Date.now() / 1000),
			model,
			choices: [
				{
					index: 0,
					message: {role: 'assistant', content},
					finish_reason: data.candidates[0]?.finishReason ?? 'stop',
				},
			],
			usage: {
				prompt_tokens: data.usageMetadata?.promptTokenCount ?? 0,
				completion_tokens: data.usageMetadata?.candidatesTokenCount ?? 0,
				total_tokens: data.usageMetadata?.totalTokenCount ?? 0,
			},
		}
	}

	async stream(
		req: ChatCompletionRequest,
		ctx: ProviderContext,
	): Promise<ReadableStream<Uint8Array>> {
		const model = req.model.replace(/^gemini\//, '')
		const contents = toGeminiMessages(req.messages)
		const res = await fetch(
			`${GeminiProvider.BASE_URL}/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${ctx.apiKey}`,
			{
				method: 'POST',
				headers: {'Content-Type': 'application/json'},
				body: JSON.stringify({
					contents,
					generationConfig: {
						...(req.temperature !== undefined && {
							temperature: req.temperature,
						}),
						...(req.max_tokens !== undefined && {
							maxOutputTokens: req.max_tokens,
						}),
					},
				}),
			},
		)
		if (!res.ok || !res.body) {
			const text = await res.text()
			throw new Error(`Gemini stream error ${res.status}: ${text}`)
		}
		return res.body
	}
}
