# Implementation Plan: Future Roadmap

This plan outlines the next phase of development for STIER-AI, focusing on Medium Impact priorities and foundational "Future" features.

## Objective

Implement foundational features for monetization (Pricing), reliability (Health checks & Rate limiting), and expanded capabilities (Embeddings & Images).

## Key Files & Context

- `packages/web/src/routes/pricing.tsx`: Update with accurate free tier limits and future tiers.
- `packages/status-page/src/config.ts`: Add provider-specific health checks.
- `packages/stier-gateway/src/index.ts`: Implement global per-user rate limiting.
- `packages/plugin/src/types.ts`: Update `LLMProvider` interface to support embeddings and images.
- `packages/plugin/src/providers/`: Implement new endpoints in key providers.
- `DEV-Status.md`: Update with new roadmap items.

## Implementation Steps

### 1. Pricing Page Refinement

- **Document Free Tier Limits**:
  - Clearly state the 1,000 requests/day limit.
  - Mention the 100 requests/day Workers AI quota.
  - Add a "Fair Use Policy" link or text.
- **Add "Future" Plans**:
  - Mark "Pro" and "Team" as "Coming Soon - Q3 2025".
  - Mention Stripe integration as the upcoming payment method.

### 2. Provider Health Checks

- **Update Status Page Config**:
  - Add monitors for OpenAI, Gemini, Anthropic, and Groq APIs.
  - Use public status endpoints or simple connectivity checks where possible.
  - Group them under a "Upstream Providers" section in the status page UI.

### 3. Global Rate Limiting

- **Create `packages/util/src/rate-limit.ts`**:
  - Implement a KV-based rate limiter with a 10-minute sliding window or simpler fixed window.
- **Update Gateway**:
  - Add `checkGlobalRateLimit(userId)` call at the start of `/v1/chat/completions`.
  - Return `429 Too Many Requests` with a clear message and `Retry-After` header.
  - Make the limit configurable via `GLOBAL_RATE_LIMIT_DAILY` env var.

### 4. Embeddings & Image Generation (Gateway & Plugin System)

- **Extend `LLMProvider` Interface**:
  - Add `embeddings(req, ctx)` and `images(req, ctx)` methods.
- **Update Gateway Routes**:
  - Implement `/v1/embeddings` route.
  - Implement `/v1/images/generations` route.
- **Initial Implementation**:
  - Implement embeddings in `openai` and `workers-ai` plugins.
  - Implement image generation in `kivest` and `workers-ai` (if available via CF).

### 5. Developer Status Update

- Update `DEV-Status.md` with:
  - New "High Impact" items: Rate limiting, Health checks.
  - New "Future" items: Function calling, Multimodal support, IP whitelisting.

## Verification & Testing

- **Rate Limiting**: Test by sending multiple requests from the playground and verifying 429 response.
- **Health Checks**: Verify that the status page shows the new providers and correctly reports their status.
- **Embeddings/Images**: Use `curl` to test the new endpoints.
- **Build & Deploy**: Run the full verification pipeline before deployment.

## Rollback Plan

- Disable rate limiting via env var if it causes issues.
- Revert plugin changes if new endpoints are unstable.
