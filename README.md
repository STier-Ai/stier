# stier-ai

> **Free, unified LLM API Gateway** — configure your provider keys once, get one endpoint for everything.

Built on Cloudflare Workers, Workers AI, AI Gateway, D1, and KV. Bring your OpenAI, Gemini, Anthropic, or OpenRouter API keys. We route everything through a single `sk-stier-…` key and a fully OpenAI-compatible endpoint.

[![Deploy Status](https://img.shields.io/badge/status-live-brightgreen)](https://stier-ai.workers.dev)
[![Cloudflare Workers](https://img.shields.io/badge/cloudflare-workers-orange)](https://workers.cloudflare.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

---

## Live Services

| Service     | URL                                                                              |
| ----------- | -------------------------------------------------------------------------------- |
| **Web UI**  | [web.stier-ai.workers.dev](https://web.stier-ai.workers.dev)                     |
| **API**     | [api.stier-ai.workers.dev](https://api.stier-ai.workers.dev)                     |
| **Gateway** | [stier-gateway.stier-ai.workers.dev](https://stier-gateway.stier-ai.workers.dev) |

---

## Architecture

```
  ┌─────────────────────────────────────┐
  │        web.stier-ai.workers.dev     │  SolidJS SPA (Vite)
  │         Dashboard / Playground      │
  └──────────────┬──────────────────────┘
                 │ REST (JWT)
  ┌──────────────▼──────────────────────┐
  │        api.stier-ai.workers.dev     │  Hono · D1 · KV
  │   Auth · Keys · Providers · Usage   │
  └──────────────┬──────────────────────┘
                 │ X-Internal-Secret
  ┌──────────────▼──────────────────────┐
  │  stier-gateway.stier-ai.workers.dev │  Hono · KV
  │   OpenAI-compatible API surface     │
  └──────────────┬──────────────────────┘
                 │
  ┌──────────────▼──────────────────────┐
  │   Cloudflare AI Gateway             │  Caching · Rate limiting · Observability
  └──┬───────┬────────┬─────────────────┘
     │       │        │
   OpenAI  Gemini  Anthropic  OpenRouter  Workers AI
```

**How it works:**

1. Sign up at the web UI → get a `sk-stier-…` key
2. Add your provider API keys (OpenAI, Gemini, etc.) in the dashboard
3. Call `stier-gateway.stier-ai.workers.dev/v1/chat/completions` with your stier key
4. The gateway resolves your user, fetches the relevant provider key, and routes via Cloudflare AI Gateway

---

## Supported Providers

| Provider              | Model prefix  | Example model                               |
| --------------------- | ------------- | ------------------------------------------- |
| OpenAI                | `openai/`     | `openai/gpt-4o`                             |
| Gemini                | `gemini/`     | `gemini/gemini-2.0-flash`                   |
| Anthropic             | `anthropic/`  | `anthropic/claude-sonnet-4-5`               |
| OpenRouter            | `openrouter/` | `openrouter/auto`                           |
| Cloudflare Workers AI | `workers-ai/` | `workers-ai/@cf/meta/llama-3.1-8b-instruct` |

---

## Monorepo Packages

```
packages/
├── api/            @stier-ai/api          Cloudflare Worker — Hono backend (auth, keys, providers, usage)
├── stier-gateway/  @stier-ai/stier-gateway Cloudflare Worker — OpenAI-compat LLM gateway
├── web/            @stier-ai/web           SolidJS SPA served as Cloudflare Worker
├── plugin/         @stier-ai/plugin        LLM provider plugins (openai, gemini, anthropic, openrouter)
├── sdk/            @stier-ai/sdk           Auto-generated TypeScript client SDK
├── util/           @stier-ai/util          Shared utilities (crypto, schema, identifiers)
└── script/         @stier-ai/script        Operational scripts (deploy, migrate, seed)
```

---

## Quickstart

### Use the hosted gateway

```bash
# 1. Sign up at https://web.stier-ai.workers.dev
# 2. Add your OpenAI key in the dashboard
# 3. Create a stier API key

curl https://stier-gateway.stier-ai.workers.dev/v1/chat/completions \
  -H "Authorization: Bearer sk-stier-YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "openai/gpt-4o",
    "messages": [{"role": "user", "content": "Hello!"}]
  }'
```

### SDK (TypeScript)

```bash
npm install @stier-ai/sdk
```

```typescript
import {createStierClient} from '@stier-ai/sdk'

const client = createStierClient({
	baseUrl: 'https://stier-gateway.stier-ai.workers.dev',
	headers: {Authorization: 'Bearer sk-stier-YOUR_KEY'},
})

// List available models
const models = await client.listModels()

// Chat completion (streaming)
const response = await fetch(
	'https://stier-gateway.stier-ai.workers.dev/v1/chat/completions',
	{
		method: 'POST',
		headers: {
			Authorization: 'Bearer sk-stier-YOUR_KEY',
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			model: 'gemini/gemini-2.0-flash',
			messages: [
				{role: 'user', content: 'Explain Cloudflare Workers in one paragraph.'},
			],
			stream: true,
		}),
	},
)
```

### OpenAI SDK (drop-in compatible)

```typescript
import OpenAI from 'openai'

const client = new OpenAI({
	apiKey: 'sk-stier-YOUR_KEY',
	baseURL: 'https://stier-gateway.stier-ai.workers.dev/v1',
})

const completion = await client.chat.completions.create({
	model: 'anthropic/claude-3-5-haiku-latest',
	messages: [{role: 'user', content: 'Hello from stier!'}],
})
```

---

## API Reference

### Auth

| Method | Path              | Description                  |
| ------ | ----------------- | ---------------------------- |
| `POST` | `/auth/register`  | Register (email + Turnstile) |
| `POST` | `/auth/login`     | Email/password login → JWT   |
| `GET`  | `/oauth/github`   | GitHub OAuth redirect        |
| `GET`  | `/oauth/callback` | GitHub OAuth callback        |

### Stier API Keys

| Method   | Path        | Description                   |
| -------- | ----------- | ----------------------------- |
| `GET`    | `/keys`     | List your stier API keys      |
| `POST`   | `/keys`     | Create a new `sk-stier-…` key |
| `DELETE` | `/keys/:id` | Revoke a key                  |

### Provider Keys

| Method   | Path             | Description                               |
| -------- | ---------------- | ----------------------------------------- |
| `GET`    | `/providers`     | List configured providers                 |
| `POST`   | `/providers`     | Add a provider key `{ provider, apiKey }` |
| `DELETE` | `/providers/:id` | Remove a provider key                     |

Supported `provider` values: `openai`, `gemini`, `anthropic`, `openrouter`, `workers-ai`

### Usage

| Method | Path     | Description            |
| ------ | -------- | ---------------------- |
| `GET`  | `/usage` | Token usage statistics |

### Gateway (OpenAI-compatible)

| Method | Path                   | Description                           |
| ------ | ---------------------- | ------------------------------------- |
| `GET`  | `/v1/models`           | List available models                 |
| `POST` | `/v1/chat/completions` | Chat completion (streaming supported) |
| `GET`  | `/health`              | Health check                          |

---

## Local Development

### Prerequisites

- [Bun](https://bun.sh) ≥ 1.2
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/) ≥ 4
- Cloudflare account (free tier works)

### Setup

```bash
git clone https://github.com/stier-ai/stier-ai
cd stier-ai
bun install
```

Copy the environment file and fill in your values:

```bash
cp .env.example .env
```

### Run individual workers locally

```bash
# API worker (port 8787)
cd packages/api && wrangler dev

# Gateway worker (port 8788)
cd packages/stier-gateway && wrangler dev

# Web (Vite dev server, port 5173)
cd packages/web && bun run dev
```

### Turbo commands (monorepo-wide)

```bash
bun run typecheck   # Type-check all packages
bun run build       # Build all packages
bun run lint        # Lint all packages
bun run deploy      # Deploy all workers
```

---

## Deployment

### One-time Cloudflare setup

Create D1, KV namespaces, and AI Gateway in your Cloudflare dashboard, then update `packages/api/wrangler.toml` and `packages/stier-gateway/wrangler.toml` with the binding IDs.

### Set secrets

```bash
# API worker secrets
cd packages/api
wrangler secret put JWT_SECRET
wrangler secret put ENCRYPTION_KEY    # 32-byte base64 key
wrangler secret put TURNSTILE_SECRET_KEY
wrangler secret put GMAIL_PASSWORD
wrangler secret put GITHUB_CLIENT_SECRET
wrangler secret put INTERNAL_SECRET   # shared with gateway

# Gateway worker secrets
cd ../stier-gateway
wrangler secret put INTERNAL_SECRET   # same value as above
```

### Apply D1 migrations

```bash
cd packages/api
CI=true wrangler d1 migrations apply stier-db --remote
```

### Deploy

```bash
bun run deploy   # deploys api, stier-gateway, and web workers
```

---

## Environment Variables

| Variable                    | Used by        | Description                                          |
| --------------------------- | -------------- | ---------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`      | deploy scripts | Cloudflare API token                                 |
| `CLOUDFLARE_ACCOUNT_ID`     | deploy scripts | Cloudflare account ID                                |
| `CLOUDFLARE_AI_GATEWAY_ID`  | gateway        | AI Gateway identifier (`stier-gateway`)              |
| `GITHUB_TOKEN` / `GH_TOKEN` | CI             | GitHub personal access token                         |
| `JWT_SECRET`                | api            | Signs user JWT sessions                              |
| `ENCRYPTION_KEY`            | api            | AES-GCM key for encrypting provider API keys at rest |
| `TURNSTILE_SITE_KEY`        | web            | Cloudflare Turnstile widget (public)                 |
| `TURNSTILE_SECRET_KEY`      | api            | Cloudflare Turnstile (server-side verify)            |
| `GMAIL`                     | api            | Sender address for verification emails               |
| `GMAIL_PASSWORD`            | api            | Gmail app password for SMTP                          |
| `GITHUB_CLIENT_ID`          | api            | GitHub OAuth App client ID                           |
| `GITHUB_CLIENT_SECRET`      | api            | GitHub OAuth App client secret                       |
| `GITHUB_OAUTH_REDIRECT`     | api            | OAuth callback URL                                   |
| `INTERNAL_SECRET`           | api + gateway  | Shared secret for internal service calls             |

---

## Project Structure

```
stier-ai/
├── packages/
│   ├── api/             Hono backend Worker
│   │   ├── src/
│   │   │   ├── routes/  auth, keys, providers, usage, oauth
│   │   │   ├── db/      Drizzle ORM schema + D1 migrations
│   │   │   └── middleware/
│   │   └── wrangler.toml
│   ├── stier-gateway/   LLM gateway Worker
│   │   ├── src/index.ts OpenAI-compat API surface
│   │   └── wrangler.toml
│   ├── web/             SolidJS SPA (served as Worker)
│   │   ├── src/
│   │   │   ├── routes/  landing, auth, dashboard, playground
│   │   │   └── components/
│   │   └── wrangler.toml
│   ├── plugin/          LLM provider plugins
│   │   └── src/providers/ openai, gemini, anthropic, openrouter
│   ├── sdk/             TypeScript client SDK
│   ├── util/            Shared utilities (crypto, schema, ids)
│   └── script/          Deploy & migration scripts
├── turbo.json
├── package.json
└── .env.example
```

---

## Tech Stack

| Layer         | Tech                                                         |
| ------------- | ------------------------------------------------------------ |
| Runtime       | Cloudflare Workers (V8 isolates)                             |
| API framework | [Hono](https://hono.dev)                                     |
| Database      | Cloudflare D1 (SQLite at edge)                               |
| ORM           | [Drizzle ORM](https://orm.drizzle.team)                      |
| KV            | Cloudflare KV                                                |
| AI routing    | Cloudflare AI Gateway                                        |
| Frontend      | [SolidJS](https://solidjs.com) + Vite                        |
| Styling       | TailwindCSS v4                                               |
| Monorepo      | [Turborepo](https://turbo.build) + [Bun](https://bun.sh)     |
| SDK codegen   | [@hey-api/openapi-ts](https://github.com/hey-api/openapi-ts) |

---

## Contributing

1. Fork the repo and create a feature branch
2. `bun install`
3. Make your changes
4. `bun run typecheck && bun run lint`
5. Open a pull request

---

## License

MIT — see [LICENSE](LICENSE)
