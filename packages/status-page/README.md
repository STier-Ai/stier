## Status Page Package

Cloudflare Worker status page integrated into the STIER-AI monorepo.

It performs scheduled health checks, stores monitor state in KV, serves an HTML dashboard, and exposes a JSON API.

## What Changed

- Migrated from legacy Flareact/JS setup to Bun + TypeScript package tooling.
- Added workspace-standard scripts: `dev`, `build`, `deploy`, `lint`, `lint:fix`, `typecheck`.
- Reworked worker entrypoint to module syntax (`src/worker.ts`) with:
  - `GET /api/status` for JSON status payload
  - `POST /api/trigger-cron` for manual cron execution
  - scheduled cron handler for monitor checks
- Removed hardcoded account-level Wrangler identifiers; KV namespace ID is now a placeholder to be configured.

## Commands

Run from repository root:

```bash
bun run --filter @stier-ai/status lint
bun run --filter @stier-ai/status typecheck
bun run --filter @stier-ai/status build
bun run --filter @stier-ai/status dev
bun run --filter @stier-ai/status deploy
```

Or from this package directory:

```bash
bun run lint
bun run typecheck
bun run build
bun run dev
bun run deploy
```

## Required Wrangler Setup

1. Create a KV namespace for status data.
2. Update `wrangler.toml`:
   - set `[[kv_namespaces]].id` to your KV namespace ID.
3. Optional notification secrets:
   - `SECRET_SLACK_WEBHOOK_URL`
   - `SECRET_DISCORD_WEBHOOK_URL`
   - `SECRET_TELEGRAM_API_TOKEN`
   - `SECRET_TELEGRAM_CHAT_ID`

Set secrets with Wrangler:

```bash
wrangler secret put SECRET_SLACK_WEBHOOK_URL
wrangler secret put SECRET_DISCORD_WEBHOOK_URL
wrangler secret put SECRET_TELEGRAM_API_TOKEN
wrangler secret put SECRET_TELEGRAM_CHAT_ID
```

## Notes

- Monitor definitions are in `src/config.ts`.
- KV state key is `monitors_data_v1_1`.
- The dashboard is server-rendered HTML generated in `src/render.tsx`.
