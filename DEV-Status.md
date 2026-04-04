# S-Tier AI — Developer Status

> Last updated: 2025-07 · Platform: Cloudflare Workers (free tier only)

## What Is S-Tier AI?

A **zero-budget, BYOK LLM API gateway** running entirely on Cloudflare's free tier. Users bring their own API keys for any supported provider and get a single `sk-stier-*` key that works as an OpenAI-compatible endpoint — like a self-hosted Cloudflare AI Gateway or Kilo.ai.

**Platform-funded free models**: Cloudflare Workers AI (free quota) — no user key required.

---

## Live Workers

| Worker      | URL                                          | Status  |
| ----------- | -------------------------------------------- | ------- |
| Web (SPA)   | <https://web.stier-ai.workers.dev>           | ✅ Live |
| API         | <https://api.stier-ai.workers.dev>           | ✅ Live |
| Gateway     | <https://stier-gateway.stier-ai.workers.dev> | ✅ Live |
| Status page | <https://status-page.stier-ai.workers.dev>   | ✅ Live |

---

## Supported Providers

### BYOK (user brings their own free key)

| Provider      | Prefix        | Key Secret         | Notes                                                                                           |
| ------------- | ------------- | ------------------ | ----------------------------------------------------------------------------------------------- |
| OpenAI        | `openai/`     | User's own key     | BYOK                                                                                            |
| Gemini        | `gemini/`     | User's own key     | BYOK                                                                                            |
| Anthropic     | `anthropic/`  | User's own key     | BYOK                                                                                            |
| OpenRouter    | `openrouter/` | User's own key     | BYOK, free models available                                                                     |
| Groq          | `groq/`       | User's own key     | BYOK, free tier                                                                                 |
| Mistral       | `mistral/`    | User's own key     | BYOK                                                                                            |
| DeepSeek      | `deepseek/`   | User's own key     | BYOK                                                                                            |
| xAI / Grok    | `xai/`        | User's own key     | BYOK                                                                                            |
| **Kivest AI** | `kivest/`     | `KIVEST_API_KEY`   | Free keys at ai.ezif.in — gpt-5.2, claude-opus-4.5, gemini-3-flash, qwen3.5 variants, kimi, glm |
| **OpenCode**  | `opencode/`   | `OPENCODE_API_KEY` | Free key at api.opencode.ai                                                                     |

### Platform-Funded Free (no user key)

| Provider       | Prefix        | Notes                                                 |
| -------------- | ------------- | ----------------------------------------------------- |
| **Workers AI** | `workers-ai/` | Cloudflare free quota, 5 models, daily limit per user |

---

## Free Models (Workers AI)

Available at `/dashboard/free-models` — no key needed:

- `workers-ai/@cf/meta/llama-3.1-8b-instruct`
- `workers-ai/@cf/meta/llama-3.3-70b-instruct-fp8-fast`
- `workers-ai/@cf/google/gemma-3-12b-it`
- `workers-ai/@cf/mistral/mistral-7b-instruct-v0.2`
- `workers-ai/@cf/deepseek-ai/deepseek-r1-distill-qwen-32b`

Daily quota tracked in KV (`freeQuota:{userId}:{YYYY-MM-DD}`). Configurable via `FREE_DAILY_LIMIT` env var.

---

## Database (D1 — `stier-db`)

Applied migrations:

| Migration | Description                                            |
| --------- | ------------------------------------------------------ |
| 0001      | Initial schema (users, api_keys, provider_keys, usage) |
| 0002–0007 | Referrals, OAuth, TOTP, admin flags                    |
| 0008      | Support tickets table                                  |
| 0009      | `is_free` column on usage table                        |
| 0010      | `email_notifications` column on users table            |

---

## Wrangler Secrets

### API worker

- `JWT_SECRET` — JWT signing key
- `ENCRYPTION_KEY` — AES-GCM key for provider key encryption
- `INTERNAL_SECRET` — gateway ↔ API auth header
- `RESEND_API_KEY` — Resend.com for email newsletters

### Gateway worker

- `INTERNAL_SECRET` — matches API worker
- `KIVEST_API_KEY` — Kivest AI free key (ai.ezif.in)
- `OPENCODE_API_KEY` — OpenCode AI free key

---

## Features Implemented

- [x] User registration + login (email/password, OAuth GitHub/Google)
- [x] TOTP 2FA
- [x] API key creation and management (AES-GCM encrypted in D1, hash in KV)
- [x] BYOK provider key storage (encrypted)
- [x] OpenAI-compatible gateway (`/v1/chat/completions`, `/v1/models`)
- [x] Streaming responses
- [x] Usage logging (D1)
- [x] Free models page (Workers AI, daily quota)
- [x] Kivest AI provider integration
- [x] OpenCode provider integration
- [x] "Suggest a Provider" support ticket form
- [x] Admin dashboard (user management, support tickets)
- [x] Email notifications opt-in (profile toggle)
- [x] Admin newsletter (Resend.com, opt-in users only)
- [x] TypeScript SDK (`@stier-ai/sdk` — v2 consolidated)
- [x] Referral system
- [x] Status page worker
- [x] llms.txt + docs page with Markdown export
- [x] Playground page with streaming support and key selector
- [x] Stripe subscription integration (Pro/Enterprise tiers)

---

## Known Issues / Tech Debt

| Issue                                                  | Priority | Notes                                                              |
| ------------------------------------------------------ | -------- | ------------------------------------------------------------------ |
| Resend sender domain not verified                      | Medium   | Production email may go to spam; verify domain in Resend dashboard |
| No CI/CD pipeline (GitHub Actions)                     | Medium   | All deploys are manual via `bun run deploy`                        |
| No automated tests                                     | Medium   | No unit or integration tests yet                                   |
| Workers AI daily limit not enforced on gateway restart | Low      | KV TTL handles expiry; edge case on very first request             |

---

## Next Development Priorities

### High Impact (do next)

1. **Verify email delivery** — confirm Resend domain setup; test newsletter end-to-end
2. **Usage analytics page** — charts for token usage over time
3. **Model listing endpoint polish** — `/v1/models` returns all BYOK + free models merged
4. **Global per-user rate limiting** — enforce daily request limits at gateway level
5. **Provider health checks** — show live status per provider on status page

### Medium Impact

1. **Pricing/plans page** — accurately document free tier vs coming soon paid tiers
2. **Embeddings support** — `/v1/embeddings` via Workers AI and OpenAI plugins
3. **Image generation support** — `/v1/images/generations` via Kivest and Workers AI
4. **Function calling support** — support `tools` / `tool_choice` across major providers
5. **Multimodal chat support** — enable image inputs for Gemini and GPT-4o models

### Lower Priority / Future

1. **Custom domain** — move from `.workers.dev` to `stier.ai`
2. **Stripe integration** — paid plans for higher quotas and enterprise tier
3. **Custom Model Aliases** — allow users to map shortnames to any provider/model
4. **IP Whitelisting** — restrict API key usage to specific CIDR ranges
5. **User Teams** — collaborative projects and shared billing
6. **Request Replay** — re-run previous requests directly from logs for debugging
7. **Durable Objects** — for real-time monitoring and higher-performance rate limiting
8. **SDK expansion** — support Python, Go, and Rust SDKs

---

## Development Commands

```bash
# Install
bun install

# Dev (all packages)
bun run dev

# Build (runs format + lint + typecheck first)
bun run build

# Deploy all workers
bun run deploy

# Migrations
cd packages/api && bun run migrate:local   # local D1
cd packages/api && bun run migrate         # remote D1 (production)

# Per-package dev
cd packages/api && wrangler dev            # port 8787
cd packages/stier-gateway && wrangler dev  # port 8788
cd packages/web && bun run dev             # port 5173

# Secrets
wrangler secret bulk --file .env -c packages/api/wrangler.toml
wrangler secret bulk --file .env -c packages/stier-gateway/wrangler.toml
```

---

## Architecture Overview

```
Browser (SolidJS SPA)
    ↓ REST / JWT Bearer
API Worker (Hono + D1 + KV)
    ↓ X-Internal-Secret (Service Binding)
Gateway Worker (Hono + KV)
    ↓
Cloudflare AI Gateway (caching / observability)
    ↓
OpenAI · Gemini · Anthropic · Workers AI · Kivest · OpenCode · ...
```

Key design decisions:

- **Gateway never touches D1** — auth via KV hash lookup only (`hash → userId`)
- **Provider keys AES-GCM encrypted** in D1; decrypted only on demand via internal endpoint
- **Workers AI is the only truly free provider** — all others require the user's own key
- **Free daily quota** tracked in KV with 24h TTL (no cron needed)
