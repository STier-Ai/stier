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
export {WorkersAIProvider, WORKERS_AI_FREE_MODELS} from './providers/workers-ai'
export {GroqProvider} from './providers/groq'
export {MistralProvider} from './providers/mistral'
export {DeepSeekProvider} from './providers/deepseek'
export {XAIProvider} from './providers/xai'
export {KivestProvider} from './providers/kivest'
export {OpenCodeProvider} from './providers/opencode'

import {OpenRouterProvider} from './providers/openrouter'
import {WorkersAIProvider} from './providers/workers-ai'
import {AnthropicProvider} from './providers/anthropic'
import {OpenCodeProvider} from './providers/opencode'
import {DeepSeekProvider} from './providers/deepseek'
import {MistralProvider} from './providers/mistral'
import {OpenAIProvider} from './providers/openai'
import {KivestProvider} from './providers/kivest'
import {GeminiProvider} from './providers/gemini'
import {GroqProvider} from './providers/groq'
import {XAIProvider} from './providers/xai'
import type {LLMProvider} from './types'

const REGISTRY = new Map<string, LLMProvider>([
	['openai', new OpenAIProvider()],
	['gemini', new GeminiProvider()],
	['anthropic', new AnthropicProvider()],
	['openrouter', new OpenRouterProvider()],
	['workers-ai', new WorkersAIProvider()],
	['groq', new GroqProvider()],
	['mistral', new MistralProvider()],
	['deepseek', new DeepSeekProvider()],
	['xai', new XAIProvider()],
	['kivest', new KivestProvider()],
	['opencode', new OpenCodeProvider()],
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
