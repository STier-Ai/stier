import {parseModel, getProvider, allProviders} from '../src/index'
import {describe, test, expect} from 'bun:test'

describe('parseModel', () => {
	test('splits provider and model on first slash', () => {
		const {provider, model} = parseModel('openai/gpt-4o')
		expect(provider).toBe('openai')
		expect(model).toBe('gpt-4o')
	})

	test('defaults to openai when no slash', () => {
		const {provider, model} = parseModel('gpt-4o')
		expect(provider).toBe('openai')
		expect(model).toBe('gpt-4o')
	})

	test('handles workers-ai nested path correctly', () => {
		const {provider, model} = parseModel(
			'workers-ai/@cf/meta/llama-3.1-8b-instruct',
		)
		expect(provider).toBe('workers-ai')
		expect(model).toBe('@cf/meta/llama-3.1-8b-instruct')
	})

	test('splits only on first slash', () => {
		const {provider, model} = parseModel('gemini/models/gemini-2.0-flash')
		expect(provider).toBe('gemini')
		expect(model).toBe('models/gemini-2.0-flash')
	})
})

describe('getProvider', () => {
	test('returns a provider for known IDs', () => {
		for (const id of ['openai', 'gemini', 'anthropic', 'groq', 'workers-ai']) {
			expect(getProvider(id)).toBeDefined()
		}
	})

	test('returns undefined for unknown ID', () => {
		expect(getProvider('unknown-provider-xyz')).toBeUndefined()
	})
})

describe('allProviders', () => {
	test('returns a non-empty array', () => {
		const providers = allProviders()
		expect(Array.isArray(providers)).toBe(true)
		expect(providers.length).toBeGreaterThan(0)
	})

	test('includes at least 10 providers', () => {
		expect(allProviders().length).toBeGreaterThanOrEqual(10)
	})
})
