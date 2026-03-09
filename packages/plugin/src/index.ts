export type {
	LLMProvider,
	ProviderContext,
	ProviderModel,
	ChatCompletionChunk,
	ChatCompletionResponse,
} from './types'
export {OpenAIProvider} from './providers/openai'
export {GeminiProvider} from './providers/gemini'
export {AnthropicProvider} from './providers/anthropic'
export {OpenRouterProvider} from './providers/openrouter'

import {OpenRouterProvider} from './providers/openrouter'
import {AnthropicProvider} from './providers/anthropic'
import {OpenAIProvider} from './providers/openai'
import {GeminiProvider} from './providers/gemini'
import type {LLMProvider} from './types'

const REGISTRY = new Map<string, LLMProvider>([
	['openai', new OpenAIProvider()],
	['gemini', new GeminiProvider()],
	['anthropic', new AnthropicProvider()],
	['openrouter', new OpenRouterProvider()],
])

/** Parse provider + model from a combined string like "openai/gpt-4o" */
export function parseModel(model: string): {provider: string; model: string} {
	const idx = model.indexOf('/')
	if (idx === -1) return {provider: 'openai', model}
	return {provider: model.slice(0, idx), model: model.slice(idx + 1)}
}

/** Resolve a provider by ID */
export function getProvider(id: string): LLMProvider | undefined {
	return REGISTRY.get(id)
}

/** All registered providers */
export function allProviders(): LLMProvider[] {
	return Array.from(REGISTRY.values())
}
