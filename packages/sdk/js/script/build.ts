#!/usr/bin/env bun
import {fileURLToPath} from 'url'

const dir = fileURLToPath(new URL('..', import.meta.url))
process.chdir(dir)

import path from 'path'
import {$} from 'bun'

import {createClient} from '@hey-api/openapi-ts'

// Generate the typed SDK client from the existing openapi.json spec
await createClient({
	input: '../openapi.json',
	output: {
		path: './src/v2/gen',
		tsConfigPath: path.join(dir, 'tsconfig.json'),
		clean: true,
	},
	plugins: [
		{
			name: '@hey-api/typescript',
			exportFromIndex: false,
		},
		{
			name: '@hey-api/sdk',
			operations: {
				strategy: 'single',
				containerName: 'StierClient',
				methods: 'instance',
			},
			exportFromIndex: false,
			auth: false,
			paramsStructure: 'flat',
		},
		{
			name: '@hey-api/client-fetch',
			exportFromIndex: false,
			baseUrl: 'https://api.stier-ai.workers.dev',
		},
	],
})

await $`bun prettier --write src/v2`
await $`rm -rf dist tsconfig.tsbuildinfo`
await $`bun tsc`
