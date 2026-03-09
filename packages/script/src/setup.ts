#!/usr/bin/env bun
/**
 * setup.ts — First-time setup helper for the stier-ai monorepo.
 *
 * Creates Cloudflare resources and outputs IDs to update wrangler.toml.
 *
 * Usage:
 *   bun run packages/script/src/setup.ts
 */
import {generateEncryptionKey} from '@stier-ai/util/crypto'
import {setupD1, setupKV} from './migrate'
import {$} from 'bun'

async function _setSecret(workerName: string, key: string, value: string) {
	const proc = Bun.spawn(
		['bunx', 'wrangler', 'secret', 'put', key, '--name', workerName],
		{
			stdin: new TextEncoder().encode(value),
			stdout: 'inherit',
			stderr: 'inherit',
		},
	)
	await proc.exited
}

export async function setup() {
	console.log('🚀 stier-ai First-Time Setup')
	console.log('═'.repeat(50))

	// 1. Create Cloudflare resources
	await setupD1()
	await setupKV()

	// 2. Generate secrets
	const encKey = generateEncryptionKey()
	const jwtSecret = crypto.randomUUID() + crypto.randomUUID()
	const internalSecret = crypto.randomUUID()

	console.log('\n🔑 Generated secrets (copy to your .env and wrangler.toml):')
	console.log(`  ENCRYPTION_KEY=${encKey}`)
	console.log(`  JWT_SECRET=${jwtSecret}`)
	console.log(`  INTERNAL_SECRET=${internalSecret}`)

	// 3. Apply migrations
	console.log('\n📦 Running migrations…')
	await $`bunx wrangler d1 migrations apply stier-db --config packages/api/wrangler.toml`

	console.log('\n✅ Setup complete!')
	console.log('\nNext steps:')
	console.log(
		'  1. Update wrangler.toml files with the D1/KV IDs printed above',
	)
	console.log('  2. Run: bun run deploy')
}

if (import.meta.main) {
	await setup()
}
