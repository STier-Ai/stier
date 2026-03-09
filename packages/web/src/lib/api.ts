const API_BASE =
	import.meta.env.VITE_API_URL ?? 'https://api.stier-ai.workers.dev'

// ─── Token management (localStorage) ────────────────────────────
const TOKEN_KEY = 'stier:token'

export function getToken(): string | null {
	if (typeof window === 'undefined') return null
	return window.localStorage?.getItem(TOKEN_KEY) ?? null
}

export function setToken(token: string): void {
	if (typeof window !== 'undefined')
		window.localStorage?.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
	if (typeof window !== 'undefined') window.localStorage?.removeItem(TOKEN_KEY)
}

export function isAuthenticated(): boolean {
	return !!getToken()
}

// ─── Base fetch ──────────────────────────────────────────────────
async function req<T>(path: string, init?: RequestInit): Promise<T> {
	const token = getToken()
	const res = await fetch(`${API_BASE}${path}`, {
		...init,
		credentials: 'include',
		headers: {
			'Content-Type': 'application/json',
			...(token ? {Authorization: `Bearer ${token}`} : {}),
			...init?.headers,
		},
	})
	if (!res.ok) {
		const body = await res
			.json()
			.catch(() => ({error: {message: res.statusText}}))
		throw new Error((body as any)?.error?.message ?? res.statusText)
	}
	return res.json() as T
}

// ─── Auth ────────────────────────────────────────────────────────
export const auth = {
	register: (data: {
		email: string
		username: string
		password: string
		token: string
	}) => req('/auth/register', {method: 'POST', body: JSON.stringify(data)}),
	login: async (data: {email: string; password: string}) => {
		const result = await req<{
			token: string
			user: {id: string; email: string}
		}>('/auth/login', {
			method: 'POST',
			body: JSON.stringify(data),
		})
		setToken(result.token)
		return result
	},
	logout: async () => {
		clearToken()
		return req('/auth/logout', {method: 'POST'})
	},
	loginWithGitHub: () => {
		window.location.href = `${API_BASE}/oauth/github`
	},
}

// ─── API Keys ────────────────────────────────────────────────────
export type ApiKey = {
	id: string
	prefix: string
	createdAt: string
	lastUsedAt: string | null
}
export const keys = {
	list: () => req<{keys: ApiKey[]}>('/keys'),
	create: (name?: string) =>
		req<{key: string; id: string}>('/keys', {
			method: 'POST',
			body: JSON.stringify({name}),
		}),
	delete: (id: string) => req(`/keys/${id}`, {method: 'DELETE'}),
}

// ─── Providers ───────────────────────────────────────────────────
export type ProviderEntry = {id: string; provider: string; createdAt: string}
export const providers = {
	list: () => req<{providers: ProviderEntry[]}>('/providers'),
	save: (provider: string, apiKey: string) =>
		req('/providers', {
			method: 'POST',
			body: JSON.stringify({provider, apiKey}),
		}),
	delete: (provider: string) =>
		req(`/providers/${provider}`, {method: 'DELETE'}),
}

// ─── Usage ───────────────────────────────────────────────────────
export type UsageEntry = {
	model: string
	provider: string
	totalTokens: number
	createdAt: string
}
export type UsageSummary = {
	provider: string
	requests: number
	totalTokens: number
}
export const usage = {
	list: (limit = 50) => req<{usage: UsageEntry[]}>(`/usage?limit=${limit}`),
	summary: () => req<{summary: UsageSummary[]}>('/usage/summary'),
}

// ─── Profile ─────────────────────────────────────────────────────
export type UserProfile = {
	id: string
	email: string
	username: string | null
	githubId: string | null
	totpEnabled: boolean
	verified: boolean
	hasPassword: boolean
	createdAt: string
}
export const profile = {
	get: () => req<{user: UserProfile}>('/profile'),
	updateEmail: (email: string) =>
		req('/profile/email', {method: 'PATCH', body: JSON.stringify({email})}),
	updatePassword: (data: {currentPassword?: string; newPassword: string}) =>
		req('/profile/password', {method: 'PATCH', body: JSON.stringify(data)}),
	setup2fa: () => req<{secret: string; uri: string}>('/profile/2fa/setup'),
	enable2fa: (code: string) =>
		req('/profile/2fa/enable', {method: 'POST', body: JSON.stringify({code})}),
	disable2fa: (code: string) =>
		req('/profile/2fa/disable', {method: 'POST', body: JSON.stringify({code})}),
}
