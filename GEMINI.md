# STIER-AI: AI-Powered Development Tool

## Project Overview

STIER-AI is a high-performance monorepo for building AI-powered development tools, leveraging the Cloudflare ecosystem. It uses a modern, type-safe stack designed for edge performance.

### Core Architecture

- **Runtime:** [Bun](https://bun.sh/) (package management and script execution)
- **Monorepo Tool:** [Turborepo](https://turbo.build/) (build pipeline orchestration)
- **Language:** [TypeScript](https://www.typescriptlang.org/) (strict mode throughout)
- **Frontend:** [SolidStart](https://start.solidjs.com/) (SolidJS framework using Vinxi)
- **Backend:** [Hono](https://hono.dev/) on [Cloudflare Workers](https://workers.cloudflare.com/)
- **Database:** [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite at the edge)
- **ORM:** [Drizzle ORM](https://orm.drizzle.team/)
- **Styling:** [TailwindCSS v4](https://tailwindcss.com/)
- **Authentication:** [OpenAuth.js](https://openauth.js.org/)

### Monorepo Structure

- `packages/api`: Backend Hono API running on Cloudflare Workers.
- `packages/web`: SolidStart frontend application.
- `packages/stier-gateway`: API Gateway service.
- `packages/plugin`: Plugin system core.
- `packages/sdk/js`: JavaScript/TypeScript SDK for interacting with the platform.
- `packages/util`: Shared utility functions.
- `packages/script`: Automation and build scripts.

---

## Building and Running

### Prerequisites

- **Bun:** Ensure Bun is installed (`curl -fsSL https://bun.sh/install | bash`)
- **Wrangler:** Cloudflare CLI (`npm install -g wrangler`)

### Key Commands

Run these from the root directory:

```bash
# Install all dependencies
bun install

# Start development servers for all packages
bun run dev

# Build all packages for production
bun run build

# Run type-checking across the workspace
bun run typecheck

# Format all files using Prettier
bun run format

# Run linters (TypeScript noEmit)
bun run lint

# Deploy all Cloudflare services
bun run deploy

# Database migrations (D1)
bun run migrate
```

---

## Development Conventions

### 1. TypeScript & Code Quality

- **Strict Typing:** Never use `any`. Define clear interfaces for all data structures.
- **Strict Mode:** TypeScript `strict: true` is mandatory.
- **Formatting:** Prettier is used for consistent style. Run `bun run format` before every commit.
- **ESLint:** Tailwind CSS rules must be respected.

### 2. Cloudflare Edge Standards

- **Wrangler Configuration:** Use `wrangler.toml` (or `wrangler.jsonc`) in each package.
- **Compatibility:** Always check `compatibility_date` and `compatibility_flags` (e.g., `nodejs_compat_v2`).
- **Memory Management:** Be mindful of the 128MB Worker memory limit. Avoid `await response.text()` on large payloads; use streams.
- **Async Execution:** Use `ctx.waitUntil()` for background tasks that shouldn't block the response.

### 3. SolidJS / Frontend

- **Signals over Effects:** Prefer derived signals (`createMemo`) over `createEffect` where possible.
- **Component Size:** Keep components small and modular (ideally < 200 lines).
- **Styling:** Use TailwindCSS utility classes directly. Follow the Zinc/Indigo theme established in the project.

### 4. Database (Drizzle + D1)

- **Schema First:** Define schemas in `schema.ts` within the package.
- **Type Safety:** Always use the Drizzle query builder for database interactions.
- **Migrations:** Use `drizzle-kit` to generate migrations and `wrangler d1` to apply them.

### 5. AI Agent Guidelines (Internal)

- **Strategic Orchestration:** Use sub-agents for heavy research or batch refactoring.
- **Context Management:** Read only what is necessary. Prefer `grep_search` over reading large files.
- **Verification:** Never claim a task is complete until `bun run typecheck` and `bun run format` pass.
- **Security:** Rigorously protect `.env` files and never log secrets.

---

For more detailed agent-specific instructions, see `AGENTS.md`.
