import {
	RegisterSchema,
	LoginSchema,
	SupportedProviderSchema,
} from '../src/schema'
import {describe, test, expect} from 'bun:test'

describe('RegisterSchema', () => {
	test('accepts valid input', () => {
		const result = RegisterSchema.safeParse({
			email: 'user@example.com',
			password: 'password123',
			name: 'Test User',
			turnstileToken: 'token123',
		})
		expect(result.success).toBe(true)
	})

	test('rejects invalid email', () => {
		const result = RegisterSchema.safeParse({
			email: 'not-an-email',
			password: 'password123',
			name: 'Test',
			turnstileToken: 'token123',
		})
		expect(result.success).toBe(false)
	})

	test('rejects short password', () => {
		const result = RegisterSchema.safeParse({
			email: 'user@example.com',
			password: 'short',
			name: 'Test',
			turnstileToken: 'token123',
		})
		expect(result.success).toBe(false)
	})

	test('rejects missing turnstileToken', () => {
		const result = RegisterSchema.safeParse({
			email: 'user@example.com',
			password: 'password123',
			name: 'Test',
		})
		expect(result.success).toBe(false)
	})
})

describe('LoginSchema', () => {
	test('accepts valid input', () => {
		const result = LoginSchema.safeParse({
			email: 'user@example.com',
			password: 'anypassword',
		})
		expect(result.success).toBe(true)
	})

	test('rejects invalid email', () => {
		const result = LoginSchema.safeParse({
			email: 'bad',
			password: 'pass',
		})
		expect(result.success).toBe(false)
	})

	test('rejects empty password', () => {
		const result = LoginSchema.safeParse({
			email: 'user@example.com',
			password: '',
		})
		expect(result.success).toBe(false)
	})
})

describe('SupportedProviderSchema', () => {
	test('accepts known providers', () => {
		for (const provider of [
			'openai',
			'gemini',
			'anthropic',
			'groq',
			'workers-ai',
		]) {
			expect(SupportedProviderSchema.safeParse(provider).success).toBe(true)
		}
	})

	test('rejects unknown provider', () => {
		expect(SupportedProviderSchema.safeParse('unknown-provider').success).toBe(
			false,
		)
	})
})
