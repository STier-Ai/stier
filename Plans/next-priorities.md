# Implementation Plan: Next Development Priorities

This plan addresses the high-impact priorities identified in `DEV-Status.md`, cleans up the SDK, and polishes the user interface for free models and the playground.

## Objective

Implement the "Next Development Priorities" from `DEV-Status.md` and ensure a clean, verified codebase.

## Key Files & Context

- `packages/sdk/js/src/`: SDK source files (to be cleaned up).
- `packages/web/src/routes/dashboard/free-models.tsx`: Free models page (quota UI improvements).
- `packages/web/src/routes/playground.tsx`: Playground page (functionality polish).
- `packages/api/src/routes/admin.ts`: Admin routes (newsletter/Resend verification).
- `DEV-Status.md`: Current project status and priorities.

## Implementation Steps

### 1. SDK Cleanup

- **Update `packages/sdk/js/src/index.ts`**:
  - Change exports to point exclusively to `./v2/index.js`.
- **Remove legacy files**:
  - Delete `packages/sdk/js/src/gen/` directory.
  - Delete `packages/sdk/js/src/client.ts`.
  - Delete `packages/sdk/js/src/server.ts`.
- **Verify `v2/index.ts`**: Ensure it provides the same or better functionality than the old index.

### 2. Free Models Quota UI Improvements

- **Update `packages/web/src/routes/dashboard/free-models.tsx`**:
  - Add a "Guest Notice" in the `QuotaCard` when the user is not authenticated (as mentioned in Known Issues).
  - Improve the visibility of "Remaining" quota.
  - Ensure `ErrorBoundary` and `Suspense` are properly configured for a smooth experience.

### 3. Playground Page Polish

- **Update `packages/web/src/routes/playground.tsx`**:
  - Implement a dropdown or selector to allow users to pick from their existing `sk-stier-*` keys (fetched via `keys.list()`).
  - Auto-populate the API key field if a key is selected or if there's only one key.
  - Add a "Streaming" toggle (gateway already supports it).
  - Minor UI/UX improvements to make it feel less like a "stub".

### 4. Email Delivery Verification (Resend)

- **Review `packages/api/src/routes/admin.ts`**:
  - Add more detailed logging for newsletter delivery failures.
  - Ensure the `from` address is configurable via environment variables (`RESEND_FROM_EMAIL`).
  - (Optional) Add a `/admin/newsletter/test` endpoint to send a test email to the admin's own email.

### 5. Update Documentation

- **Update `DEV-Status.md`**: Move the completed tasks to "Implemented" and update the "Known Issues" table.

## Verification & Testing

### 1. Build & Linting

- Run `bun run format` to ensure consistent styling.
- Run `bun run lint` to check for code quality issues.
- Run `bun run typecheck` to verify type safety across all packages.

### 2. Testing

- Run tests in `packages/sdk/js` to ensure the cleaned-up SDK still works (if applicable).
- Manually verify the Playground and Free Models pages in the local development environment (`bun run dev`).

### 3. Build & Deployment

- Run `bun run build` to ensure all packages compile correctly.
- If everything passes, deploy all workers using `bun run deploy`.

## Rollback Plan

- Revert changes via Git if any critical failures occur during or after deployment.
- Re-deploy previous known-good versions of the workers.
