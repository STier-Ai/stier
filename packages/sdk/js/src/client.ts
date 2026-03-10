export * from './gen/types.gen.js'

import {KiloClient as StierClient} from './gen/sdk.gen.js'
import {createClient} from './gen/client/client.gen.js'
import {type Config} from './gen/client/types.gen.js'
export {type Config as StierClientConfig, StierClient}

export function createStierClient(config?: Config & {directory?: string}) {
	if (!config?.fetch) {
		const customFetch: any = (req: any) => {
			// @ts-ignore
			req.timeout = false
			return fetch(req)
		}
		config = {
			...config,
			fetch: customFetch,
		}
	}

	if (config?.directory) {
		config.headers = {
			...config.headers,
			'x-opencode-directory': encodeURIComponent(config.directory),
		}
	}

	const client = createClient(config)
	return new StierClient({client})
}
