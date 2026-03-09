/** Crypto utilities for Cloudflare Workers (Web Crypto API) */

const STIER_KEY_PREFIX = 'sk-stier-'
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'

export namespace Crypto {
	/** Generate a stier API key like sk-stier-<48 random chars> */
	export async function generateApiKey(): Promise<{
		key: string
		prefix: string
		hash: string
	}> {
		const bytes = new Uint8Array(48)
		crypto.getRandomValues(bytes)
		let keyBody = ''
		for (const b of bytes) {
			keyBody += CHARS[b % CHARS.length]
		}
		const key = `${STIER_KEY_PREFIX}${keyBody}`
		const prefix = key.slice(0, 12 + STIER_KEY_PREFIX.length)
		const hash = await sha256(key)
		return {key, prefix, hash}
	}

	/** Generate a random hex string of the given byte length */
	export function randomHex(byteLength = 32): string {
		const bytes = new Uint8Array(byteLength)
		crypto.getRandomValues(bytes)
		return Array.from(bytes)
			.map(b => b.toString(16).padStart(2, '0'))
			.join('')
	}

	/** Hash a value with SHA-256, returns hex string */
	export async function sha256(value: string): Promise<string> {
		const encoder = new TextEncoder()
		const data = encoder.encode(value)
		const buffer = await crypto.subtle.digest('SHA-256', data)
		return Array.from(new Uint8Array(buffer))
			.map(b => b.toString(16).padStart(2, '0'))
			.join('')
	}

	/** Derive a 256-bit AES-GCM key from a base64-encoded raw key */
	async function importKey(base64Key: string): Promise<CryptoKey> {
		const raw = base64ToBytes(base64Key)
		return crypto.subtle.importKey('raw', raw, {name: 'AES-GCM'}, false, [
			'encrypt',
			'decrypt',
		])
	}

	/** Encrypt a string value with AES-GCM; returns base64(iv+ciphertext) */
	export async function encrypt(
		value: string,
		base64Key: string,
	): Promise<string> {
		const key = await importKey(base64Key)
		const iv = crypto.getRandomValues(new Uint8Array(12))
		const encoded = new TextEncoder().encode(value)
		const ciphertext = await crypto.subtle.encrypt(
			{name: 'AES-GCM', iv},
			key,
			encoded,
		)
		const combined = new Uint8Array(iv.byteLength + ciphertext.byteLength)
		combined.set(iv, 0)
		combined.set(new Uint8Array(ciphertext), iv.byteLength)
		return bytesToBase64(combined)
	}

	/** Decrypt a base64(iv+ciphertext) string encrypted by `encrypt()` */
	export async function decrypt(
		encrypted: string,
		base64Key: string,
	): Promise<string> {
		const key = await importKey(base64Key)
		const combined = base64ToBytes(encrypted)
		const iv = combined.slice(0, 12)
		const ciphertext = combined.slice(12)
		const plaintext = await crypto.subtle.decrypt(
			{name: 'AES-GCM', iv},
			key,
			ciphertext,
		)
		return new TextDecoder().decode(plaintext)
	}

	/** Hash a password with PBKDF2-SHA256; returns base64 string */
	export async function hashPassword(password: string): Promise<string> {
		const salt = crypto.getRandomValues(new Uint8Array(16))
		const keyMaterial = await crypto.subtle.importKey(
			'raw',
			new TextEncoder().encode(password),
			'PBKDF2',
			false,
			['deriveBits'],
		)
		const bits = await crypto.subtle.deriveBits(
			{name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256'},
			keyMaterial,
			256,
		)
		const combined = new Uint8Array(salt.byteLength + bits.byteLength)
		combined.set(salt, 0)
		combined.set(new Uint8Array(bits), salt.byteLength)
		return bytesToBase64(combined)
	}

	/** Verify a password against a hash produced by `hashPassword()` */
	export async function verifyPassword(
		password: string,
		hash: string,
	): Promise<boolean> {
		try {
			const combined = base64ToBytes(hash)
			const salt = combined.slice(0, 16)
			const stored = combined.slice(16)
			const keyMaterial = await crypto.subtle.importKey(
				'raw',
				new TextEncoder().encode(password),
				'PBKDF2',
				false,
				['deriveBits'],
			)
			const bits = await crypto.subtle.deriveBits(
				{name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256'},
				keyMaterial,
				256,
			)
			const derived = new Uint8Array(bits)
			if (derived.length !== stored.length) return false
			// Constant-time comparison
			let diff = 0
			for (let i = 0; i < derived.length; i++)
				diff |= (derived[i] ?? 0) ^ (stored[i] ?? 0)
			return diff === 0
		} catch {
			return false
		}
	}

	/** Base64 encode a Uint8Array */
	export function bytesToBase64(bytes: Uint8Array): string {
		const binary = Array.from(bytes)
			.map(b => String.fromCharCode(b))
			.join('')
		return btoa(binary)
	}

	/** Decode a base64 string to Uint8Array backed by a plain ArrayBuffer */
	export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
		const binary = atob(b64)
		const buffer = new ArrayBuffer(binary.length)
		const bytes = new Uint8Array(buffer)
		for (let i = 0; i < binary.length; i++) {
			bytes[i] = binary.charCodeAt(i)
		}
		return bytes
	}

	/** Generate a new random 256-bit base64-encoded AES key (for ENCRYPTION_KEY) */
	export function generateEncryptionKey(): string {
		const key = new Uint8Array(32)
		crypto.getRandomValues(key)
		return bytesToBase64(key)
	}
}

// Named re-exports for use in route files
export const generateApiKey = Crypto.generateApiKey
export const randomHex = Crypto.randomHex
export const sha256Hex = Crypto.sha256
export const encrypt = Crypto.encrypt
export const decrypt = Crypto.decrypt
export const hashPassword = Crypto.hashPassword
export const verifyPassword = Crypto.verifyPassword
export const bytesToBase64 = Crypto.bytesToBase64
export const base64ToBytes = Crypto.base64ToBytes
export const generateEncryptionKey = Crypto.generateEncryptionKey
