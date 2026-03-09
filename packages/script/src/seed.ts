#!/usr/bin/env bun
/**
 * seed.ts — Seed Cloudflare D1 with default data for local dev / fresh deploys
 *
 * Usage:
 *   bun run packages/script/src/seed.ts
 *
 * Creates a demo admin user and sample provider keys if the database is empty.
 */
import {$} from 'bun'

const DB_NAME = 'stier-db'
const WRANGLER_CONFIG = 'packages/api/wrangler.toml'

async function d1Execute(sql: string) {
	await $`bunx wrangler d1 execute ${DB_NAME} --config ${WRANGLER_CONFIG} --command ${sql}`
}

export async function seed() {
	console.log('\n🌱 Seeding D1 database…')

	// Insert default admin user (password: admin123 — for local dev only)
	const adminId = crypto.randomUUID()
	const email = 'admin@stier.ai'

	console.log('  Creating admin user…')
	await d1Execute(
		`INSERT OR IGNORE INTO users (id, email, username, password_hash, is_verified, created_at) ` +
			`VALUES ('${adminId}', '${email}', 'admin', 'seed-placeholder-hash', 1, datetime('now'))`,
	)

	console.log('  Creating demo API key…')
	const keyId = crypto.randomUUID()
	await d1Execute(
		`INSERT OR IGNORE INTO api_keys (id, user_id, name, key_hash, key_prefix, created_at) ` +
			`VALUES ('${keyId}', '${adminId}', 'Demo Key', 'seed-hash', 'sk-stier-demo', datetime('now'))`,
	)

	console.log('✅ Seed complete')
	console.log(`   Admin email: ${email}`)
	console.log('   Note: Set a real password hash before production use')
}

if (import.meta.main) {
	await seed()
}
