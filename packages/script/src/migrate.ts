#!/usr/bin/env bun
/**
 * migrate.ts — Run D1 database migrations for stier-ai
 *
 * Usage:
 *   bun run packages/script/src/migrate.ts [apply|list|rollback]
 *
 * Requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in environment.
 */
import {resolve, dirname} from 'node:path'
import {$} from 'bun'

const DB_NAME = 'stier-db'
const ROOT = resolve(dirname(import.meta.path), '..', '..', '..')
const API_CONFIG = resolve(ROOT, 'packages/api/wrangler.toml')
const _MIGRATIONS_DIR = resolve(ROOT, 'packages/api/src/db/migrations')
const command = process.argv[2] ?? 'apply'

export async function runMigrations(cmd: string = 'apply') {
	switch (cmd) {
		case 'apply':
			console.log(`\n📦 Applying D1 migrations to ${DB_NAME}…`)
			await $`bunx wrangler d1 migrations apply ${DB_NAME} --config ${API_CONFIG}`.cwd(
				ROOT,
			)
			console.log('✅ Migrations applied')
			break

		case 'list':
			console.log(`\n📋 Listing migrations for ${DB_NAME}…`)
			await $`bunx wrangler d1 migrations list ${DB_NAME} --config ${API_CONFIG}`.cwd(
				ROOT,
			)
			break

		case 'create': {
			const name = process.argv[3]
			if (!name) {
				console.error('Usage: migrate create <migration-name>')
				process.exit(1)
			}
			console.log(`\n📝 Creating migration: ${name}`)
			await $`bunx wrangler d1 migrations create ${DB_NAME} ${name} --config ${API_CONFIG}`.cwd(
				ROOT,
			)
			break
		}

		default:
			console.error(`Unknown command "${cmd}". Valid: apply, list, create`)
			process.exit(1)
	}
}

export async function setupD1() {
	console.log('\n🔧 Creating D1 database stier-db…')
	try {
		await $`bunx wrangler d1 create stier-db`
		console.log(
			'✅ D1 database created — copy the database_id into wrangler.toml files',
		)
	} catch {
		console.log('ℹ️  D1 database may already exist')
	}
}

export async function setupKV() {
	for (const ns of ['KEY_INDEX', 'SESSIONS']) {
		console.log(`\n🔧 Creating KV namespace ${ns}…`)
		try {
			await $`bunx wrangler kv namespace create ${ns}`
			console.log(
				`✅ KV namespace ${ns} created — copy the id into wrangler.toml files`,
			)
		} catch {
			console.log(`ℹ️  KV namespace ${ns} may already exist`)
		}
	}
}

if (import.meta.main) {
	await runMigrations(command)
}
