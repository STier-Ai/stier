const API_BASE =
	import.meta.env.VITE_API_URL ?? 'https://api.stier-ai.workers.dev'

// ─── Token management (localStorage) ────────────────────────────
import {createSignal} from 'solid-js'

const TOKEN_KEY = 'stier:token'

export function getToken(): string | null {
	if (typeof window === 'undefined') return null
	return window.localStorage?.getItem(TOKEN_KEY) ?? null
}

// Reactive auth state — updates when user logs in or out
const [authState, _setAuthState] = createSignal(
	typeof window !== 'undefined'
		? !!window.localStorage?.getItem(TOKEN_KEY)
		: false,
)
export {authState}

export function setToken(token: string): void {
	if (typeof window !== 'undefined') {
		window.localStorage?.setItem(TOKEN_KEY, token)
		_setAuthState(true)
	}
}

export function clearToken(): void {
	if (typeof window !== 'undefined') {
		window.localStorage?.removeItem(TOKEN_KEY)
		_setAuthState(false)
	}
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
		const body = await res.json().catch(() => ({error: res.statusText}))
		const err = (body as {error?: string | {message?: string}})?.error
		throw new Error(
			typeof err === 'string' ? err : (err?.message ?? res.statusText),
		)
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
		referralCode?: string
	}) => req('/auth/register', {method: 'POST', body: JSON.stringify(data)}),
	login: async (data: {
		email: string
		password: string
	}): Promise<
		| {requires2fa: true; tempToken: string}
		| {requires2fa: false; token: string; user: {id: string; email: string}}
	> => {
		const result = await req<
			| {requires2fa: true; tempToken: string}
			| {token: string; user: {id: string; email: string}}
		>('/auth/login', {
			method: 'POST',
			body: JSON.stringify(data),
		})
		if ('requires2fa' in result && result.requires2fa) {
			return {requires2fa: true, tempToken: result.tempToken}
		}
		const full = result as {token: string; user: {id: string; email: string}}
		setToken(full.token)
		return {requires2fa: false, ...full}
	},
	login2fa: async (data: {
		tempToken: string
		code: string
	}): Promise<{token: string; user: {id: string; email: string}}> => {
		const result = await req<{
			token: string
			user: {id: string; email: string}
		}>('/auth/login-2fa', {method: 'POST', body: JSON.stringify(data)})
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
	name: string
	prefix: string
	hasStoredKey: boolean
	createdAt: string
	lastUsedAt: string | null
}
export type RevealedApiKey = {
	id: string
	name: string
	prefix: string
	key: string
}
export const keys = {
	list: () => req<{keys: ApiKey[]}>('/keys'),
	create: (name?: string) =>
		req<{key: string; id: string; name: string; prefix: string}>('/keys', {
			method: 'POST',
			body: JSON.stringify({name}),
		}),
	reveal: (id: string) => req<RevealedApiKey>(`/keys/${id}/reveal`),
	updateName: (id: string, name: string) =>
		req<{id: string; name: string}>(`/keys/${id}`, {
			method: 'PATCH',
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
	test: (provider: string) =>
		req<{valid: boolean; message?: string}>(`/providers/test/${provider}`),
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
export type FreeUsage = {used: number; limit: number; resetsAt: string}
export const usage = {
	list: (limit = 50) => req<{usage: UsageEntry[]}>(`/usage?limit=${limit}`),
	summary: () => req<{summary: UsageSummary[]}>('/usage/summary'),
	free: () => req<FreeUsage>('/usage/free'),
}

// ─── Referrals ───────────────────────────────────────────────────
export type ReferralTier = {referrals: number; reward: string}
export type ReferralStats = {
	referralCode: string | null
	shareUrl: string | null
	stats: {total: number; rewarded: number}
	tiers: ReferralTier[]
	nextTier: ReferralTier | null
}
export const referrals = {
	stats: () => req<ReferralStats>('/referrals/stats'),
	use: (code: string) =>
		req('/referrals/use', {method: 'POST', body: JSON.stringify({code})}),
}
export type UserProfile = {
	id: string
	email: string
	username: string | null
	githubId: string | null
	totpEnabled: boolean
	verified: boolean
	hasPassword: boolean
	role: string
	createdAt: string
	emailNotifications: boolean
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
	updateNotifications: (emailNotifications: boolean) =>
		req('/profile/notifications', {
			method: 'PATCH',
			body: JSON.stringify({emailNotifications}),
		}),
}

// ---------- Admin types ----------
export type AdminStats = {
	totalUsers: number
	totalRequests: number
	requestsToday: number
	activeUsers7d: number
	topProviders: {provider: string; count: number; totalTokens: number}[]
}
export type AdminUser = {
	id: string
	email: string
	username: string | null
	role: string
	verified: boolean
	totpEnabled: boolean
	createdAt: string
	keyCount: number
	requestCount: number
}
export type AdminUserDetail = {
	user: {
		id: string
		email: string
		username: string | null
		role: string
		verified: boolean
		totpEnabled: boolean
		createdAt: string
		updatedAt: string
	}
	keys: {
		id: string
		name: string
		keyPrefix: string
		lastUsedAt: string | null
		createdAt: string
	}[]
	providers: {id: string; provider: string; label: string; createdAt: string}[]
	recentLogs: AdminLog[]
}
export type AdminLog = {
	id: string
	userId: string
	provider: string
	model: string
	promptTokens: number
	completionTokens: number
	totalTokens: number
	durationMs?: number | null
	statusCode?: number | null
	createdAt: string
}
export type AdminLogsResponse = {
	logs: AdminLog[]
	total: number
	page: number
	limit: number
	pages: number
}
export type AdminUsersResponse = {
	users: AdminUser[]
	total: number
	page: number
	limit: number
	pages: number
}
export type AdminUpdateUserInput = {
	email?: string
	username?: string | null
	role?: 'user' | 'moderator' | 'admin'
	verified?: boolean
}
export const admin = {
	stats: () => req<AdminStats>('/admin/stats'),
	users: (params?: {page?: number; limit?: number; search?: string}) => {
		const qs = new URLSearchParams()
		if (params?.page) qs.set('page', String(params.page))
		if (params?.limit) qs.set('limit', String(params.limit))
		if (params?.search) qs.set('search', params.search)
		const q = qs.toString()
		return req<AdminUsersResponse>(`/admin/users${q ? '?' + q : ''}`)
	},
	user: (id: string) => req<AdminUserDetail>(`/admin/users/${id}`),
	updateUser: (id: string, input: AdminUpdateUserInput) =>
		req<{
			ok: boolean
			user: {
				id: string
				email: string
				username: string | null
				role: string
				verified: boolean
			}
		}>(`/admin/users/${id}`, {method: 'PATCH', body: JSON.stringify(input)}),
	setRole: (id: string, role: 'user' | 'moderator' | 'admin') =>
		admin.updateUser(id, {role}),
	deleteUser: (id: string, mode: 'soft' | 'hard') =>
		req<{ok: boolean; mode: 'soft' | 'hard'}>(`/admin/users/${id}`, {
			method: 'DELETE',
			body: JSON.stringify({mode}),
		}),
	setUserPlan: (
		id: string,
		plan: 'free' | 'pro' | 'enterprise',
		status: 'active' | 'cancelled' | 'pending' = 'active',
	) =>
		req<{ok: boolean; plan: string; status: string}>(
			`/admin/users/${id}/plan`,
			{method: 'POST', body: JSON.stringify({plan, status})},
		),
	logs: (params?: {
		page?: number
		limit?: number
		userId?: string
		provider?: string
		model?: string
		since?: string
	}) => {
		const qs = new URLSearchParams()
		if (params?.page) qs.set('page', String(params.page))
		if (params?.limit) qs.set('limit', String(params.limit))
		if (params?.userId) qs.set('userId', params.userId)
		if (params?.provider) qs.set('provider', params.provider)
		if (params?.model) qs.set('model', params.model)
		if (params?.since) qs.set('since', params.since)
		const q = qs.toString()
		return req<AdminLogsResponse>(`/admin/logs${q ? '?' + q : ''}`)
	},
	sendNewsletter: (subject: string, body: string) =>
		req<{sent: number; failed: number; total: number}>('/admin/newsletter', {
			method: 'POST',
			body: JSON.stringify({subject, body}),
		}),
	createNotification: (
		title: string,
		body: string,
		type: 'info' | 'warning' | 'success' | 'error',
		target?: 'all' | 'pro' | 'free',
		expiresAt?: string,
	) =>
		req<{ok: boolean; id: string}>('/admin/notifications', {
			method: 'POST',
			body: JSON.stringify({
				title,
				body,
				type,
				target: target ?? 'all',
				expiresAt,
			}),
		}),
}

// ─── Notifications ──────────────────────────────────────────────
export type AppNotification = {
	id: string
	title: string
	body: string
	type: 'info' | 'warning' | 'success' | 'error'
	target: 'all' | 'pro' | 'free'
	createdAt: string
	expiresAt: string | null
	read: boolean
}

export const notifications = {
	list: () => req<AppNotification[]>('/notifications'),
	unreadCount: () => req<{count: number}>('/notifications/unread-count'),
	markRead: (id: string) =>
		req<{ok: boolean}>(`/notifications/${id}/read`, {method: 'POST'}),
	markAllRead: () =>
		req<{ok: boolean; marked: number}>('/notifications/read-all', {
			method: 'POST',
		}),
}

// ─── Subscriptions ───────────────────────────────────────────────
export type SubscriptionInfo = {
	id: string | null
	plan: 'free' | 'pro' | 'enterprise'
	status: 'active' | 'cancelled' | 'pending'
	currentPeriodEnd: string | null
	paypalSubscriptionId: string | null
}
export type SubscriptionState = {
	subscription: SubscriptionInfo
	billing: {
		upgradesEnabled: boolean
	}
}
export const subscriptions = {
	get: () => req<SubscriptionState>('/subscriptions'),
	create: (plan: 'pro' | 'enterprise') =>
		req<{
			paymentUrl: string | null
			plan: string
			amount: string
			instructions: string
		}>('/subscriptions/create', {
			method: 'POST',
			body: JSON.stringify({plan}),
		}),
	stripeCheckout: (plan: 'pro' | 'enterprise') =>
		req<{url: string}>('/subscriptions/checkout', {
			method: 'POST',
			body: JSON.stringify({plan}),
		}),
	cancel: () =>
		req<{message: string}>('/subscriptions/cancel', {method: 'POST'}),
}

// ─── Helpers ─────────────────────────────────────────────────────
export function getUserRole(): string {
	const token = getToken()
	if (!token) return 'user'
	try {
		const part = token.split('.')[1]
		if (!part) return 'user'
		const payload = JSON.parse(atob(part)) as {role?: string}
		return payload.role ?? 'user'
	} catch {
		return 'user'
	}
}

export type TicketStatus = 'open' | 'in_progress' | 'closed'

export type TicketSummary = {
	id: string
	userId?: string
	userEmail?: string
	subject: string
	category: string
	status: TicketStatus
	attachments: string[]
	createdAt: string
	updatedAt: string
}

export type TicketReply = {
	id: string
	ticketId: string
	authorUserId: string
	authorRole: string
	authorEmail?: string | null
	message: string
	createdAt: string
}

export type TicketDetailResponse = {
	ticket: TicketSummary & {attachmentsJson?: string}
	replies: TicketReply[]
}

export const tickets = {
	listMine: () => req<{tickets: TicketSummary[]}>('/tickets'),
	create: (input: {
		subject: string
		category?: string
		message: string
		attachments?: string[]
	}) =>
		req<{ok: boolean; id: string}>('/tickets', {
			method: 'POST',
			body: JSON.stringify(input),
		}),
	getMine: (id: string) => req<TicketDetailResponse>(`/tickets/${id}`),
	replyMine: (id: string, message: string) =>
		req<{ok: boolean}>(`/tickets/${id}/replies`, {
			method: 'POST',
			body: JSON.stringify({message}),
		}),
	listStaff: (params?: {
		status?: TicketStatus
		page?: number
		limit?: number
	}) => {
		const qs = new URLSearchParams()
		if (params?.status) qs.set('status', params.status)
		if (params?.page) qs.set('page', String(params.page))
		if (params?.limit) qs.set('limit', String(params.limit))
		const q = qs.toString()
		return req<{
			tickets: TicketSummary[]
			total: number
			page: number
			limit: number
			pages: number
		}>(`/tickets/staff${q ? '?' + q : ''}`)
	},
	getStaff: (id: string) => req<TicketDetailResponse>(`/tickets/staff/${id}`),
	replyStaff: (id: string, message: string) =>
		req<{ok: boolean}>(`/tickets/staff/${id}/replies`, {
			method: 'POST',
			body: JSON.stringify({message}),
		}),
	setStatus: (id: string, status: TicketStatus) =>
		req<{ok: boolean; id: string; status: TicketStatus}>(
			`/tickets/staff/${id}/status`,
			{
				method: 'PATCH',
				body: JSON.stringify({status}),
			},
		),
}

export function isStaffRole(role: string | null | undefined): boolean {
	return role === 'admin' || role === 'moderator'
}
