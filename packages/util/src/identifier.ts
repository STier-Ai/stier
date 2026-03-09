export namespace Identifier {
	const LENGTH = 26

	let lastTimestamp = 0
	let counter = 0

	export function ascending() {
		return create(false)
	}

	export function descending() {
		return create(true)
	}

	function randomBase62(length: number): string {
		const chars =
			'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
		const bytes = new Uint8Array(length)
		crypto.getRandomValues(bytes)
		let result = ''
		for (let i = 0; i < length; i++) {
			result += chars[(bytes[i] ?? 0) % 62]
		}
		return result
	}

	function uint8ArrayToHex(bytes: Uint8Array): string {
		return Array.from(bytes)
			.map(b => b.toString(16).padStart(2, '0'))
			.join('')
	}

	export function create(descending: boolean, timestamp?: number): string {
		const currentTimestamp = timestamp ?? Date.now()

		if (currentTimestamp !== lastTimestamp) {
			lastTimestamp = currentTimestamp
			counter = 0
		}
		counter++

		let now = BigInt(currentTimestamp) * BigInt(0x1000) + BigInt(counter)

		now = descending ? ~now : now

		const timeBytes = new Uint8Array(6)
		for (let i = 0; i < 6; i++) {
			timeBytes[i] = Number((now >> BigInt(40 - 8 * i)) & BigInt(0xff))
		}

		return uint8ArrayToHex(timeBytes) + randomBase62(LENGTH - 12)
	}
}

/** Generate a URL-safe unique ID (default 21 chars, cryptographically random) */
export function nanoid(size = 21): string {
	const chars =
		'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
	const bytes = new Uint8Array(size)
	crypto.getRandomValues(bytes)
	let result = ''
	for (const b of bytes) result += chars[b % 64]
	return result
}
