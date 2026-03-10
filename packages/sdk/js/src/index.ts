export * from './client.js'
export * from './server.js'

import type {ServerOptions} from './server.js'
import {createStierServer} from './server.js'
import {createStierClient} from './client.js'

export async function createStier(options?: ServerOptions) {
	const server = await createStierServer({
		...options,
	})

	const client = createStierClient({
		baseUrl: server.url,
	})

	return {
		client,
		server,
	}
}
