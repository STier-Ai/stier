/**
 * TOTP (Time-based One-Time Password) implementation using Web Crypto API.
 * Compatible with Google Authenticator, Authy, and other RFC 6238 clients.
 */

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function base32Encode(bytes: Uint8Array): string {
	let result = ''
	let buffer = 0
	let bitsLeft = 0
	for (const byte of bytes) {
		buffer = (buffer << 8) | byte
		bitsLeft += 8
		while (bitsLeft >= 5) {
			bitsLeft -= 5
			result += BASE32_CHARS[(buffer >> bitsLeft) & 0x1f]
		}
	}
	if (bitsLeft > 0) result += BASE32_CHARS[(buffer << (5 - bitsLeft)) & 0x1f]
	return result
}

function base32Decode(encoded: string): Uint8Array {
	const upper = encoded.toUpperCase().replace(/=+$/, '')
	let buffer = 0
	let bitsLeft = 0
	const result: number[] = []
	for (const char of upper) {
		const val = BASE32_CHARS.indexOf(char)
		if (val === -1) continue
		buffer = (buffer << 5) | val
		bitsLeft += 5
		if (bitsLeft >= 8) {
			bitsLeft -= 8
			result.push((buffer >> bitsLeft) & 0xff)
		}
	}
	return new Uint8Array(result)
}

/** Generate a random 20-byte TOTP secret, base32-encoded */
export function generateTotpSecret(): string {
	const bytes = new Uint8Array(20)
	crypto.getRandomValues(bytes)
	return base32Encode(bytes)
}

/** Compute a 6-digit TOTP code for the given secret and unix timestamp (seconds) */
async function computeTotp(
	secret: string,
	timeSeconds: number,
): Promise<string> {
	const counter = Math.floor(timeSeconds / 30)
	const counterBytes = new Uint8Array(8)
	let remaining = counter
	for (let i = 7; i >= 0; i--) {
		counterBytes[i] = remaining & 0xff
		remaining = Math.floor(remaining / 256)
	}
	const keyBytes = base32Decode(secret)
	const cryptoKey = await crypto.subtle.importKey(
		'raw',
		keyBytes,
		{name: 'HMAC', hash: 'SHA-1'},
		false,
		['sign'],
	)
	const sig = await crypto.subtle.sign('HMAC', cryptoKey, counterBytes)
	const hash = new Uint8Array(sig)
	const offset = (hash.at(-1) ?? 0) & 0x0f
	const code =
		((((hash[offset] ?? 0) & 0x7f) << 24) |
			(((hash[offset + 1] ?? 0) & 0xff) << 16) |
			(((hash[offset + 2] ?? 0) & 0xff) << 8) |
			((hash[offset + 3] ?? 0) & 0xff)) %
		1_000_000
	return code.toString().padStart(6, '0')
}

/**
 * Verify a 6-digit TOTP code against a secret.
 * Allows ±1 time step (30s) drift.
 */
export async function verifyTotp(
	secret: string,
	code: string,
): Promise<boolean> {
	const now = Math.floor(Date.now() / 1000)
	const stripped = code.replace(/\s/g, '')
	for (const offset of [-1, 0, 1]) {
		const expected = await computeTotp(secret, now + offset * 30)
		if (expected === stripped) return true
	}
	return false
}

/** Build an otpauth URI for QR code generation */
export function buildOtpauthUri(
	secret: string,
	email: string,
	issuer = 'stier.ai',
): string {
	const label = encodeURIComponent(`${issuer}:${email}`)
	const params = new URLSearchParams({
		secret,
		issuer,
		algorithm: 'SHA1',
		digits: '6',
		period: '30',
	})
	return `otpauth://totp/${label}?${params.toString()}`
}
