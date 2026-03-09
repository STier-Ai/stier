export * from './client.js'

import {createStierClient} from './client.js'

export function createStier(baseUrl?: string) {
	const client = createStierClient({
		baseUrl: baseUrl ?? 'https://api.stier-ai.workers.dev',
	})

	return {client}
}
