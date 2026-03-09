# @stier-ai/stier-gateway

Unified Gateway package for OpenCode providing authentication, AI provider integration, and API access.

## Features

- **Authentication**: Device authorization flow for Stier Gateway
- **AI Provider**: OpenRouter-based provider with Kilo Gateway integration
- **API Integration**: Profile, balance, and model management
- **TUI Helpers**: Utilities for terminal UI components

## Installation

```bash
bun add @stier-ai/stier-gateway
```

## Usage

### Plugin Registration

```typescript
import {StierAuthPlugin} from '@stier-ai/stier-gateway'

// Register with OpenCode
const plugins = [StierAuthPlugin]
```

### Provider Usage

```typescript
import {createStier} from '@stier-ai/stier-gateway'

const provider = createStier({
	StierToken: process.env.STIER_API_KEY,
	StierOrganizationId: 'org-123',
})

const model = provider.languageModel('anthropic/claude-sonnet-4')
```

### API Access

```typescript
import {fetchProfile, fetchBalance} from '@stier-ai/stier-gateway'

const profile = await fetchProfile(token)
const balance = await fetchBalance(token)
```

## License

MIT
