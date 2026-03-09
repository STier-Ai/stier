#!/usr/bin/env bun
/**
 * deploy.ts — Deploy stier-ai Cloudflare Workers
 *
 * Usage:
 *   bun run packages/script/src/deploy.ts [api|gateway|all]
 */
import {resolve, dirname} from 'node:path'
import {$} from 'bun'

const target = process.argv[2] ?? 'all'
const env = (process.env.DEPLOY_ENV ?? 'production') as 'production' | 'staging'

// Monorepo root = two levels up from packages/script/src/
const ROOT = resolve(dirname(import.meta.path), '..', '..', '..')

interface WorkerTarget {
	name: string
	dir: string
}

const workers: WorkerTarget[] = [
	{name: 'api', dir: 'packages/api'},
	{name: 'gateway', dir: 'packages/stier-gateway'},
	{name: 'web', dir: 'packages/web'},
]

async function deployWorker(worker: WorkerTarget) {
	const workerDir = resolve(ROOT, worker.dir)
	const configPath = resolve(workerDir, 'wrangler.toml')
	console.log(`\n🚀 Deploying @stier-ai/${worker.name} (${env})…`)
	console.log(`   config: ${configPath}`)
	const envFlag = env === 'staging' ? ['--env', 'staging'] : []
	try {
		await $`bunx wrangler deploy ${envFlag} --config ${configPath}`.cwd(
			workerDir,
		)
		console.log(`✅ ${worker.name} deployed`)
	} catch (e) {
		console.error(`❌ Failed to deploy ${worker.name}:`, e)
		process.exit(1)
	}
}

export async function deploy(t = 'all') {
	const targets = t === 'all' ? workers : workers.filter(w => w.name === t)
	if (targets.length === 0) {
		console.error(`Unknown target "${t}". Valid: api, gateway, all`)
		process.exit(1)
	}
	for (const worker of targets) {
		await deployWorker(worker)
	}
}

if (import.meta.main) {
	await deploy(target)
}
