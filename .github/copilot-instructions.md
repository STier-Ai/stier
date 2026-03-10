## STIER-AI Copilot Instructions

### Build, lint, typecheck, and test commands

Run from repository root unless noted.

#### Workspace commands

- Install dependencies: `bun install`
- Dev (all packages via Turbo): `bun run dev`
- Lint workspace: `bun run lint`
- Typecheck workspace: `bun run typecheck`
- Build workspace: `bun run build`
- Deploy workspace: `bun run deploy`
- Run migrations via scripts: `bun run migrate`

#### Package-level command matrix

| Package                  | Primary commands                                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `packages/api`           | `bun run dev`, `bun run lint`, `bun run typecheck`, `bun run build`, `bun run deploy`, `bun run migrate`, `bun run migrate:local` |
| `packages/stier-gateway` | `bun run dev`, `bun run lint`, `bun run typecheck`, `bun run build`, `bun run deploy`                                             |
| `packages/web`           | `bun run dev`, `bun run lint`, `bun run typecheck`, `bun run build`, `bun run deploy`                                             |
| `packages/plugin`        | `bun run lint`, `bun run typecheck`                                                                                               |
| `packages/util`          | `bun run lint`, `bun run typecheck`                                                                                               |
| `packages/script`        | `bun run typecheck`, `bun run deploy`, `bun run migrate`, `bun run seed`                                                          |
| `packages/sdk/js`        | `bun run build`, `bun run typecheck`                                                                                              |

#### Test execution

- Single test file (existing test): `cd packages/sdk/js && bun test test/server.test.ts`
- Important: root `bun test` is intentionally disabled by `bunfig.toml` (`[test].root = "./do-not-run-tests-from-root"`). Run tests from package directories.

### High-level architecture

**stier-ai is a BYOK (Bring Your Own Key) API gateway** — like Cloudflare AI Gateway or Kilo. Users configure their own provider keys and get one unified `sk-stier-*` endpoint. stier does NOT fund any external API calls. Platform-funded free tier = **Workers AI ONLY** via the Cloudflare `AI` binding ($0 cost).

STIER-AI is a Cloudflare-first monorepo with three request-facing workers and shared packages:

1. **Web app (`packages/web`)**  
   SolidJS SPA calls API endpoints through `packages/web/src/lib/api.ts` (JWT bearer token in local storage + cookie credentials).
2. **API worker (`packages/api`)**  
   Hono routers handle auth, key management, provider key storage, usage, profile, OAuth, and referrals. D1 stores relational data; KV stores hot lookup data (`KEY_INDEX`) and short-lived session data (`SESSIONS`).
3. **Gateway worker (`packages/stier-gateway`)**  
   OpenAI-compatible `/v1/*` surface authenticates `sk-stier-*` keys via KV hash lookup. For `workers-ai/*` models: uses `AI` binding directly (platform-funded, no user key needed). For all other providers (BYOK): fetches decrypted user key from API internal endpoints, then dispatches to provider plugins through Cloudflare AI Gateway.
4. **Provider plugin layer (`packages/plugin`)**  
   Each provider implements a shared `LLMProvider` interface (`chat`, `stream`, `models`). `parseModel()` splits `provider/model` and routes requests. Supported BYOK providers: openai, gemini, anthropic, openrouter, groq, mistral, deepseek, xai, cohere, perplexity, together, fireworks, azure-openai, **kivest** (ai.ezif.in), **opencode** (api.opencode.ai/zen).
5. **Shared contracts/utilities (`packages/util`)**  
   Zod schemas, crypto helpers (key generation/hash/encryption), response helpers, and ID generation are reused across API/gateway/plugins.

### Key repository conventions

- **Model routing format is mandatory:** model IDs are expected in `provider/model` form (for example `openai/gpt-4o`, `workers-ai/@cf/meta/llama-3.1-8b-instruct`). Routing depends on `parseModel()` in `packages/plugin/src/index.ts`.
- **Workers AI is the only platform-funded tier:** `workers-ai/*` models use the Cloudflare `AI` binding — no user key required, per-user daily quota enforced in KV. No other provider is platform-funded.
- **Stier key flow uses hashed lookup:** API key creation stores hash in D1 and mirrors `hash -> userId` in KV; gateway never does relational lookup for auth, it hashes bearer key and reads `KEY_INDEX`.
- **Internal service calls are secret-gated:** gateway uses `X-Internal-Secret` when calling API internal routes (`/providers/internal/...`, `/usage/internal`).
- **Use shared util package for contracts and crypto:** API routes use `@stier-ai/util/schema`, `@stier-ai/util/crypto`, and `@stier-ai/util/identifier` instead of redefining request schemas or key logic.
- **API route composition is router-first:** top-level app in `packages/api/src/index.ts` mounts feature routers (`/auth`, `/keys`, `/providers`, `/usage`, `/oauth`, `/profile`, `/referrals`) and applies route-level middleware (`jwtMiddleware`, `turnstileMiddleware`, `totp`).
- **Workspace build behavior:** root `build` runs `prebuild` first (`format` + `typecheck`) before Turbo build; running `bun run build` can reformat files.
- **Web styling is Tailwind v4 CSS-first:** tokens are defined in `packages/web/src/app.css` via `@theme` and consumed through CSS variables for light/dark themes.
