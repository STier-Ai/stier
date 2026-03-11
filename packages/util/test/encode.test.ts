import {base64Encode, base64Decode, hash, checksum} from '../src/encode'
import {describe, test, expect} from 'bun:test'

describe('base64Encode / base64Decode', () => {
	test('roundtrip returns original string', () => {
		const input = 'hello world!'
		expect(base64Decode(base64Encode(input))).toBe(input)
	})

	test('encoded output is URL-safe (no + or /)', () => {
		const encoded = base64Encode('test value 12345')
		expect(encoded).not.toContain('+')
		expect(encoded).not.toContain('/')
		expect(encoded).not.toContain('=')
	})

	test('normalizes backslashes', () => {
		const withBackslash = 'C:\\Users\\test'
		const decoded = base64Decode(base64Encode(withBackslash))
		expect(decoded).toBe('C:/Users/test')
	})
})

describe('hash', () => {
	test('returns 64-char hex string', async () => {
		const result = await hash('hello')
		expect(result).toHaveLength(64)
		expect(result).toMatch(/^[0-9a-f]+$/)
	})

	test('is deterministic', async () => {
		expect(await hash('abc')).toBe(await hash('abc'))
	})

	test('different inputs produce different hashes', async () => {
		expect(await hash('a')).not.toBe(await hash('b'))
	})
})

describe('checksum', () => {
	test('returns undefined for empty string', () => {
		expect(checksum('')).toBeUndefined()
	})

	test('returns a string for non-empty input', () => {
		expect(typeof checksum('hello')).toBe('string')
	})

	test('is deterministic', () => {
		expect(checksum('test')).toBe(checksum('test'))
	})

	test('different inputs produce different checksums', () => {
		expect(checksum('a')).not.toBe(checksum('b'))
	})
})
