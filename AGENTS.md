# Agent Instructions for STIER-AI

This document provides instructions and guidelines for AI agents working with the STIER-AI monorepo.

## Project Overview

STIER-AI is a monorepo containing multiple packages for an AI-powered development tool:

- **packages/api** - Backend API built with Cloudflare Workers + Hono
- **packages/gateway** - Gateway service
- **packages/plugin** - Plugin system
- **packages/script** - Script utilities
- **packages/sdk/js** - JavaScript SDK
- **packages/util** - Shared utilities

---

## Useful Commands

### Package Management

```bash
# Install dependencies (Bun)
bun install

# Add a dependency to root
bun add <package>

# Add a dev dependency
bun add -d <package>

# Run scripts from root
bun run <script>
```

### Build & Development

```bash
# Build all packages
bun run build

# Run dev mode (turbo)
bun run dev

# Deploy all packages
bun run deploy

# Type check all packages
bun run typecheck

# Format code
bun run format

# Check formatting without changes
bun run format:check

# Run linter
bun run lint

# Run database migrations
bun run migrate
```

### Cloudflare Workers

```bash
# Start local development server
wrangler dev

# Deploy to Cloudflare
wrangler deploy

# View live logs
wrangler tail

# Generate TypeScript types
wrangler types

# Validate configuration
wrangler check
```

### Testing

```bash
# Run tests
bun test

# Run tests in watch mode
bun test --watch

# Run tests with coverage
bun test --coverage
```

---

## Technologies

### Core Stack

| Category          | Technology               |
| ----------------- | ------------------------ |
| **Runtime**       | Bun                      |
| **Language**      | TypeScript               |
| **Frontend**      | SolidJS, SolidStart      |
| **Backend**       | Cloudflare Workers, Hono |
| **Database**      | D1 (SQLite)              |
| **ORM**           | Drizzle ORM              |
| **UI Components** | Kobalte                  |
| **Styling**       | TailwindCSS 4            |
| **AI SDK**        | Vercel AI SDK            |
| **Auth**          | OpenAuth.js              |

### Development Tools

| Tool         | Purpose                |
| ------------ | ---------------------- |
| **Turbo**    | Monorepo orchestration |
| **Prettier** | Code formatting        |
| **ESLint**   | Code linting           |
| **Wrangler** | Cloudflare CLI         |

### Key Dependencies

```json
{
 "ai": "5.0.124",
 "hono": "4.10.7",
 "solid-js": "1.9.10",
 "drizzle-orm": "1.0.0-beta.12-a5629fb",
 "zod": "4.3.6",
 "tailwindcss": "4.1.11",
 "@openauthjs/openauth": "0.0.0-20250322224806"
}
```

---

## Best Practices and Guidelines

### 1. Code Quality

#### TypeScript

- **Always use strict mode** - Enable all strict TypeScript options
- **Never use `any`** - Use proper types or `unknown` with type guards
- **Define interfaces** for all data structures
- **Export types** from shared packages for cross-package usage

```typescript
// Good
interface User {
 id: string
 name: string
 email: string
}

// Avoid
const user: any = getUser()
```

#### ESLint & Prettier

- Run `bun run format` before committing
- Run `bun run lint` to check for issues
- Run `bun run typecheck` to verify TypeScript

### 2. Cloudflare Workers

#### Configuration

- Use `wrangler.jsonc` for configuration
- Set `compatibility_date` to a recent date
- Enable `nodejs_compat_v2` compatibility flag
- Generate types after config changes: `wrangler types`

```jsonc
{
 "$schema": "./node_modules/wrangler/config-schema.json",
 "name": "my-worker",
 "main": "src/index.ts",
 "compatibility_date": "2026-01-01",
 "compatibility_flags": ["nodejs_compat_v2"],
}
```

#### Best Practices

- **Stream large payloads** - Never `await response.text()` on unbounded data
- **Use waitUntil** - For post-response work using `ctx.waitUntil()`
- **No global state** - Never store request-scoped data in module-level variables
- **Handle floating promises** - Every Promise must be `await`ed, `return`ed, `void`ed, or passed to `ctx.waitUntil()`
- **Use bindings** - Prefer in-process bindings (KV, R2, D1) over REST API calls
- **Secrets** - Use `wrangler secret put`, never hardcode secrets

#### Anti-Patterns to Avoid

| Anti-pattern                                 | Why                                    |
| -------------------------------------------- | -------------------------------------- |
| `await response.text()` on unbounded data    | Memory exhaustion (128 MB limit)       |
| Hardcoded secrets                            | Credential leak via version control    |
| `Math.random()` for tokens                   | Not cryptographically secure           |
| Bare `fetch()` without await                 | Floating promise, dropped result       |
| Module-level mutable variables               | Cross-request data leaks               |
| `passThroughOnException()` as error handling | Hides bugs, makes debugging impossible |

### 3. Database (D1)

#### Schema Design

- Use Drizzle ORM for type-safe queries
- Define migrations in `migrations/` directory
- Use proper indexes for frequently queried columns

#### Queries

```typescript
// Good - using Drizzle
import {users} from './schema'
import {db} from './db'

const user = await db.select().from(users).where(eq(users.id, id))

// Avoid - raw SQL when not needed
const user = await db.exec('SELECT * FROM users WHERE id = ?', id)
```

### 4. React/UI Development (SolidJS)

#### Component Guidelines

- Keep components small and focused (max 300 lines)
- Use proper TypeScript types for props
- Extract business logic into hooks or services

#### State Management

- Use SolidJS stores for global state
- Prefer derived signals over memoization when possible

#### Performance

- Lazy load heavy components
- Use `createResource` for async data fetching
- Avoid unnecessary re-renders with proper reactivity

### 5. API Design

#### REST Conventions

- Use proper HTTP methods (GET, POST, PUT, DELETE)
- Return appropriate status codes
- Use consistent URL patterns

```typescript
// Good
app.get('/api/users', getUsers)
app.post('/api/users', createUser)
app.put('/api/users/:id', updateUser)
app.delete('/api/users/:id', deleteUser)
```

#### Validation

- Use Zod for request validation
- Validate all user inputs
- Return meaningful error messages

### 6. Security

#### Secrets Management

- Never commit secrets to version control
- Use environment variables for local development
- Use `wrangler secret` for production secrets

#### Input Validation

- Always validate user inputs
- Sanitize data before database operations
- Use parameterized queries (Drizzle handles this)

#### HTTPS

- All production URLs must use HTTPS
- Never hardcode HTTP URLs

### 7. Error Handling

#### Best Practices

- Use try-catch for all async operations
- Log errors with appropriate context
- Return meaningful error responses to clients

```typescript
// Good
try {
 const result = await service.doSomething()
 return result
} catch (error) {
 console.error('[ServiceName] Error:', error)
 throw error // Or handle gracefully
}
```

### 8. Testing

- Write tests for critical functionality
- Use descriptive test names
- Test edge cases and error conditions

### 9. Git Workflow

- Create feature branches for new features
- Write meaningful commit messages
- Run all checks before pushing

### 10. Documentation

- Document complex logic with comments
- Update README files when needed
- Keep API documentation in sync with code

---

## Project Structure

```
.
├── packages/
│   ├── api/           # Backend API (Workers + Hono)
│   ├── gateway/       # Gateway service
│   ├── plugin/        # Plugin system
│   ├── script/        # Script utilities
│   ├── sdk/js/        # JavaScript SDK
│   └── util/          # Shared utilities
├── .claude/           # Claude-specific configs
│   ├── agents/        # Claude agent definitions
│   └── skills/        # Claude skill definitions
├── .gemini/           # Gemini-specific configs
│   ├── agents/        # Gemini agent definitions
│   └── skills/        # Gemini skill definitions
└── .github/          # GitHub configs and workflows
```

---

## Available Skills

The project includes specialized skills for different tasks:

### Claude Skills

- `workers-best-practices` - Cloudflare Workers best practices
- `cloudflare` - Cloudflare platform reference
- `react-best-practices` - React/SolidJS performance optimization
- `bun-development` - Bun runtime guidelines
- `wrangler` - Wrangler CLI reference

### Gemini Skills

Similar skills available for Gemini with additional agents.

---

## References

- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
- [Bun Documentation](https://bun.sh/docs)
- [SolidJS Documentation](https://www.solidjs.com/docs)
- [Drizzle ORM Docs](https://orm.drizzle.team/)
- [TailwindCSS v4 Docs](https://tailwindcss.com/docs)

---

## Quick Start for New Agents

1. **Read this file** to understand the project structure
2. **Check package.json** for available scripts and dependencies
3. **Review existing code** in the relevant package
4. **Run `bun install`** to set up dependencies
5. **Run typecheck and format** before making changes
6. **Test your changes** locally before committing
