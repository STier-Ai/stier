export * from './client.js'
export * from './helpers.js'

import {freeUsage, type FreeUsage} from './helpers.js'
import {createStierClient} from './client.js'

export function createStier(baseUrl?: string) {
	const apiBase = baseUrl ?? 'https://api.stier-ai.workers.dev'
	const client = createStierClient({baseUrl: apiBase})

	return {
		client,
		/**
		 * Get free-tier usage for the authenticated user.
		 * @param token - Bearer token (`sk-stier-*`)
		 */
		freeUsage: (token: string): Promise<FreeUsage> => freeUsage(apiBase, token),
	}
}
