# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**stier-ai is a BYOK (Bring Your Own Key) API gateway** — like Cloudflare AI Gateway or Kilo.
Users configure their own provider API keys (OpenAI, Gemini, Anthropic, Groq, Mistral, DeepSeek, xAI, OpenRouter, Workers AI) once and get a single `sk-stier-…` key pointing to one OpenAI-compatible endpoint. Everything runs on the Cloudflare edge.

**Platform-funded free tier = Workers AI ONLY** — via the Cloudflare `AI` binding ($0 cost). stier does NOT fund any external API calls. No `OPENROUTER_FREE_KEY` or equivalent platform key exists.

## Commands

Run all commands from the repository root unless noted.

```bash
bun install               # install dependencies
bun run dev               # start all workers in dev mode (Turbo)
bun run build             # build all packages (runs format + typecheck first via prebuild)
bun run typecheck         # type-check all packages
bun run lint              # lint all packages
bun run format            # format all files with Prettier
bun run format:check      # check formatting without writing
bun run deploy            # deploy all workers to Cloudflare
bun run migrate           # apply D1 migrations (remote)
```

> **Warning:** `bun run build` triggers `prebuild` which runs `format` + `lint:fix` + `typecheck`. This will reformat and modify source files before building.

### Per-package dev workflow

```bash
cd packages/api && wrangler dev           # API worker (port 8787)
cd packages/stier-gateway && wrangler dev # Gateway worker (port 8788)
cd packages/web && bun run dev            # Vite dev server (port 5173)
```

Per-package commands available for each package: `bun run dev`, `bun run build`, `bun run deploy`, `bun run typecheck`, `bun run lint`. Also `bun run migrate` and `bun run migrate:local` in `packages/api`.

### Tests

Root `bun test` is **intentionally disabled** (`bunfig.toml` redirects to a non-existent path). Run tests from package directories:

```bash
cd packages/sdk/js && bun test test/server.test.ts
```

### Migrations

```bash
cd packages/api
bun run migrate:local    # apply to local D1 (wrangler dev)
bun run migrate          # apply to remote D1 (production)
# Or directly:
CI=true wrangler d1 migrations apply stier-db --remote
```

## Architecture

Five layers, each a separate Cloudflare Worker or shared package:

```
web.stier-ai.workers.dev   (packages/web)          SolidJS SPA — Vite + Tailwind v4
        │ REST / JWT Bearer
api.stier-ai.workers.dev   (packages/api)           Hono · D1 (Drizzle) · KV · JWT
        │ X-Internal-Secret
stier-gateway.workers.dev  (packages/stier-gateway) Hono · KV — OpenAI-compatible surface
        │
Cloudflare AI Gateway                               Caching · Rate-limiting · Observability
        │
OpenAI · Gemini · Anthropic · OpenRouter · Workers AI · Kivest · OpenCode
```

### Monorepo Packages

| Package                  | Name                      | Role                                                                                                                              |
| ------------------------ | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `packages/api`           | `@stier-ai/api`           | Hono backend: auth, keys, providers, usage, OAuth, admin, tickets                                                                 |
| `packages/stier-gateway` | `@stier-ai/stier-gateway` | OpenAI-compatible `/v1/*` LLM gateway                                                                                             |
| `packages/web`           | `@stier-ai/web`           | SolidJS SPA served as a static-asset Worker                                                                                       |
| `packages/plugin`        | `@stier-ai/plugin`        | LLM provider strategy plugins (openai, gemini, anthropic, openrouter, groq, mistral, deepseek, xai, workers-ai, kivest, opencode) |
| `packages/util`          | `@stier-ai/util`          | Shared crypto, Zod schemas, ID generation — used by all backend packages                                                          |
| `packages/sdk/js`        | `@stier-ai/sdk`           | Auto-generated TypeScript client (do not hand-edit `src/gen/`)                                                                    |
| `packages/script`        | `@stier-ai/script`        | Ops scripts: deploy, migrate, seed                                                                                                |

### Key Data Flows

**Gateway auth (no D1 query):**

1. Hash `sk-stier-*` bearer token with SHA-256
2. `KV.get(hash)` → `userId` (KV namespace: `KEY_INDEX`)
3. **Workers AI path**: if provider is `workers-ai` → skip key fetch, use `AI` binding directly (platform-funded, no BYOK)
4. **BYOK path**: fetch decrypted provider key from `api` via `X-Internal-Secret` header
5. Route to provider plugin via `REGISTRY` map

**API key creation:**

- Full key AES-GCM encrypted → stored in D1
- `hash → userId` mirrored to KV for O(1) gateway auth

**Provider key storage:**

- AES-GCM encrypted at rest in D1
- Decrypted only when fetched via internal endpoint

## Critical Conventions

### Model routing format

All model IDs **must** use `provider/model` format (e.g., `openai/gpt-4o`, `gemini/gemini-2.0-flash`, `anthropic/claude-sonnet-4-5`). The gateway calls `parseModel()` from `packages/plugin/src/index.ts` to split and route requests. This format is not optional.

### Shared utilities — always use `@stier-ai/util`

Do not reimplement crypto, schemas, or identifiers in individual packages:

- **Crypto**: `@stier-ai/util/crypto` — `Crypto.sha256()`, `Crypto.encrypt()`/`decrypt()`, `Crypto.hashPassword()`/`verifyPassword()`, `Crypto.generateApiKey()`
- **Schemas**: `@stier-ai/util/schema` — `RegisterSchema`, `LoginSchema`, `ChatCompletionRequestSchema`, `SupportedProviderSchema`, etc.
- **IDs**: `@stier-ai/util/identifier` — `nanoid()`, `Identifier.ascending()`/`descending()`

### Internal service calls

Gateway → API calls use the `X-Internal-Secret` header. Use the `API_SERVICE` Cloudflare Service Binding (in-process) when available rather than HTTP.

### Web styling — Tailwind v4 CSS-first

Theme tokens are defined in `packages/web/src/app.css` via `@theme {}` and consumed as CSS variables. Light/dark themes use CSS variable overrides, not Tailwind class variants.

### API route composition

In `packages/api`, feature routers are mounted in `src/index.ts`. Middleware (`jwtMiddleware`, `turnstileMiddleware`, `totp`) is applied at the router or route level, not globally. The `Env` type on the Hono app declares all Workers bindings; handlers access them via `c.env.*`.

## Cloudflare Workers Rules

These apply to all Worker packages (`api`, `stier-gateway`, `status-page`):

- **Stream large payloads** — never `await response.text()` on unbounded data (128 MB memory limit)
- **Use `ctx.waitUntil()`** for fire-and-forget post-response work (e.g., usage logging)
- **No module-level mutable state** — cross-request data leaks in V8 isolates
- **All crypto via Web Crypto API** — `crypto.subtle.*` only; no Node.js `crypto` module
- **No `Math.random()` for tokens** — use `Crypto.generateApiKey()` from `@stier-ai/util/crypto`
- **No `passThroughOnException()`** — this hides bugs
- Every `Promise` must be `await`ed, `return`ed, `void`ed, or passed to `ctx.waitUntil()`

## Database

Uses **Drizzle ORM** with **Cloudflare D1** (SQLite at the edge). Schema defined in `packages/api/src/db/schema.ts`. Migrations are sequential SQL files in `packages/api/src/db/migrations/`.

- Use `getDb(env.DB)` factory from `packages/api/src/db/index.ts` to get a typed Drizzle instance
- Use `withSession('first-primary')` on D1 for write-consistency
- No raw SQL in application code — use Drizzle query builder

## ESLint & TypeScript Notes

- ESLint v9 flat config (`eslint.config.js`) — TypeScript strict rules with inline type imports enforced (`consistent-type-imports`)
- `no-explicit-any` is a **warning** not an error — avoid it, but the linter won't block builds
- `no-namespace` is disabled for `packages/util/src/` — the util package uses TypeScript namespaces intentionally
- SolidJS-specific ESLint rules apply only to `packages/web/src/`
