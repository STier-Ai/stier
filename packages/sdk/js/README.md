# @stier-ai/sdk

Official TypeScript SDK for S-Tier AI.

## Installation

```bash
npm install @stier-ai/sdk
# or
bun add @stier-ai/sdk
```

## Usage

### Connecting to S-Tier API

```typescript
import {createStierClient} from '@stier-ai/sdk'

const client = createStierClient({
	baseUrl: 'https://api.stier.ai/v1', // Or your self-hosted instance
	headers: {
		Authorization: 'Bearer <YOUR_API_KEY>',
	},
})

// Create a session
const session = await client.session.create()

// Send a prompt
const response = await client.session.prompt({
	path: {id: session.data.id},
	body: {
		parts: [
			{
				type: 'text',
				text: 'Hello, world!',
			},
		],
	},
})

console.log(response.data)
```

### Using Local Server (Requires `kilo` CLI)

If you have the `kilo` CLI installed and available in your PATH:

```typescript
import {createStierClient, createStierServer} from '@stier-ai/sdk'

// Start a local server instance
const server = await createStierServer()

// Connect client to local server
const client = createStierClient({baseUrl: server.url})

// Use client as usual...
```
