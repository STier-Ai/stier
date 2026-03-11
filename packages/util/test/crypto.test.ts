import {describe, test, expect} from 'bun:test'
import {Crypto} from '../src/crypto'

describe('Crypto.generateApiKey', () => {
	test('returns key with correct prefix and length', async () => {
		const {key, prefix, hash} = await Crypto.generateApiKey()
		expect(key.startsWith('sk-stier-')).toBe(true)
		expect(key.length).toBe(57) // 'sk-stier-' (9) + 48 chars
		expect(prefix).toBe(key.slice(0, 21))
		expect(hash).toHaveLength(64)
	})

	test('generates unique keys', async () => {
		const a = await Crypto.generateApiKey()
		const b = await Crypto.generateApiKey()
		expect(a.key).not.toBe(b.key)
	})
})

describe('Crypto.sha256', () => {
	test('returns 64-char hex string', async () => {
		const result = await Crypto.sha256('hello')
		expect(result).toHaveLength(64)
		expect(result).toMatch(/^[0-9a-f]+$/)
	})

	test('is deterministic', async () => {
		const a = await Crypto.sha256('test')
		const b = await Crypto.sha256('test')
		expect(a).toBe(b)
	})
})

describe('Crypto.encrypt / decrypt', () => {
	test('roundtrip returns original value', async () => {
		const key = Crypto.generateEncryptionKey()
		const plaintext = 'hello world secret'
		const encrypted = await Crypto.encrypt(plaintext, key)
		const decrypted = await Crypto.decrypt(encrypted, key)
		expect(decrypted).toBe(plaintext)
	})

	test('different encryptions of same value produce different ciphertext', async () => {
		const key = Crypto.generateEncryptionKey()
		const a = await Crypto.encrypt('same', key)
		const b = await Crypto.encrypt('same', key)
		expect(a).not.toBe(b)
	})
})

describe('Crypto.hashPassword / verifyPassword', () => {
	test('verifyPassword returns true for correct password', async () => {
		const hash = await Crypto.hashPassword('mysecret')
		const result = await Crypto.verifyPassword('mysecret', hash)
		expect(result).toBe(true)
	})

	test('verifyPassword returns false for wrong password', async () => {
		const hash = await Crypto.hashPassword('mysecret')
		const result = await Crypto.verifyPassword('wrong', hash)
		expect(result).toBe(false)
	})

	test('verifyPassword returns false for invalid hash', async () => {
		const result = await Crypto.verifyPassword('test', 'not-a-valid-hash')
		expect(result).toBe(false)
	})
})

describe('Crypto.bytesToBase64 / base64ToBytes', () => {
	test('roundtrip produces original bytes', () => {
		const original = new Uint8Array([1, 2, 3, 255, 0, 128])
		const b64 = Crypto.bytesToBase64(original)
		const decoded = Crypto.base64ToBytes(b64)
		expect(Array.from(decoded)).toEqual(Array.from(original))
	})
})

describe('Crypto.generateEncryptionKey', () => {
	test('returns a non-empty base64 string', () => {
		const key = Crypto.generateEncryptionKey()
		expect(key.length).toBeGreaterThan(0)
	})

	test('generates unique keys', () => {
		expect(Crypto.generateEncryptionKey()).not.toBe(
			Crypto.generateEncryptionKey(),
		)
	})
})

describe('Crypto.randomHex', () => {
	test('default returns 64-char hex string', () => {
		const result = Crypto.randomHex()
		expect(result).toHaveLength(64)
		expect(result).toMatch(/^[0-9a-f]+$/)
	})

	test('custom length returns 2*n hex chars', () => {
		expect(Crypto.randomHex(16)).toHaveLength(32)
	})
})
