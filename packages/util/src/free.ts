/** Provider IDs that are routed as free (no user-supplied API key required). */
export const FREE_PROVIDERS = new Set(['workers-ai'] as const)

/** Default daily request cap for the free tier. */
export const FREE_DAILY_LIMIT = 100
