import {
	admin,
	getToken,
	type AdminUser,
	type AdminUsersResponse,
} from '~/lib/api'
import {createResource, createSignal, For, Show, Suspense} from 'solid-js'
import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {AdminSubnav} from '~/components/layout/AdminSubnav'
type EditDraft = {
	email: string
	username: string
	role: 'user' | 'moderator' | 'admin'
	verified: boolean
}

function getCurrentUserIdFromToken(): string | null {
	const token = getToken()
	if (!token) return null
	try {
		const part = token.split('.')[1]
		if (!part) return null
		const payload = JSON.parse(atob(part)) as {sub?: string}
		return payload.sub ?? null
	} catch {
		return null
	}
}

function RoleBadge(props: {role: string}) {
	const isAdmin = () => props.role === 'admin'
	const isModerator = () => props.role === 'moderator'
	return (
		<span
			class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
			classList={{
				'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300':
					isAdmin(),
				'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300':
					isModerator(),
				'bg-[var(--bg)] text-[var(--fg-muted)]': !isAdmin() && !isModerator(),
			}}
		>
			{props.role}
		</span>
	)
}

function VerifiedBadge(props: {verified: boolean}) {
	return (
		<span
			class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
			classList={{
				'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300':
					props.verified,
				'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300':
					!props.verified,
			}}
		>
			{props.verified ? 'yes' : 'no'}
		</span>
	)
}

export default function AdminUsers() {
	const [page, setPage] = createSignal(1)
	const [search, setSearch] = createSignal('')
	const [searchInput, setSearchInput] = createSignal('')
	const [updatingId, setUpdatingId] = createSignal<string | null>(null)
	const [editingId, setEditingId] = createSignal<string | null>(null)
	const [editDraft, setEditDraft] = createSignal<EditDraft | null>(null)
	const [actionError, setActionError] = createSignal<string | null>(null)
	const [planEditingId, setPlanEditingId] = createSignal<string | null>(null)
	const currentUserId = getCurrentUserIdFromToken()

	type UserFilters = {page: number; search: string}

	const [data, {refetch}] = createResource<AdminUsersResponse, UserFilters>(
		() => ({page: page(), search: search()}),
		({page, search}: UserFilters) =>
			admin.users({page, search, limit: 20}) as Promise<AdminUsersResponse>,
	)

	function isSelf(userId: string) {
		return currentUserId === userId
	}

	function startEdit(user: AdminUser) {
		setActionError(null)
		setEditingId(user.id)
		setEditDraft({
			email: user.email,
			username: user.username ?? '',
			role:
				user.role === 'admin'
					? 'admin'
					: user.role === 'moderator'
						? 'moderator'
						: 'user',
			verified: user.verified,
		})
	}

	function cancelEdit() {
		setEditingId(null)
		setEditDraft(null)
	}

	function updateDraft(patch: Partial<EditDraft>) {
		setEditDraft(prev => (prev ? {...prev, ...patch} : prev))
	}

	async function saveEdit(userId: string) {
		const draft = editDraft()
		if (!draft) return
		setActionError(null)
		setUpdatingId(userId)
		try {
			await admin.updateUser(userId, {
				email: draft.email.trim().toLowerCase(),
				username: draft.username.trim() || null,
				role: draft.role,
				verified: draft.verified,
			})
			await refetch()
			cancelEdit()
		} catch (error) {
			setActionError(
				error instanceof Error ? error.message : 'Failed to update user.',
			)
		} finally {
			setUpdatingId(null)
		}
	}

	async function deleteUser(user: AdminUser, mode: 'soft' | 'hard') {
		if (isSelf(user.id)) {
			setActionError('You cannot modify your own account from this view.')
			return
		}

		const actionLabel =
			mode === 'soft'
				? 'disable this account'
				: 'permanently delete this account'
		if (!confirm(`Are you sure you want to ${actionLabel}?`)) return
		if (
			mode === 'hard' &&
			!confirm('Hard delete is irreversible and removes user data. Continue?')
		) {
			return
		}

		setActionError(null)
		setUpdatingId(user.id)
		try {
			await admin.deleteUser(user.id, mode)
			if (editingId() === user.id) cancelEdit()
			await refetch()
		} catch (error) {
			setActionError(
				error instanceof Error ? error.message : 'Failed to delete user.',
			)
		} finally {
			setUpdatingId(null)
		}
	}

	async function setUserPlan(
		userId: string,
		plan: 'free' | 'pro' | 'enterprise',
	) {
		const status = plan === 'free' ? 'cancelled' : 'active'
		if (
			!confirm(
				`Set user plan to "${plan}"${status === 'active' ? ' (active, +30 days)' : ' (free)'}?`,
			)
		)
			return
		setActionError(null)
		setUpdatingId(userId)
		try {
			await admin.setUserPlan(userId, plan, status)
			setPlanEditingId(null)
			await refetch()
		} catch (error) {
			setActionError(
				error instanceof Error ? error.message : 'Failed to update plan.',
			)
		} finally {
			setUpdatingId(null)
		}
	}

	return (
		<DashboardLayout>
			<div class="max-w-5xl mx-auto p-6 space-y-6">
				<div class="space-y-3">
					<div class="flex items-center justify-between gap-4 flex-wrap">
						<div>
							<h1 class="text-2xl font-bold text-[var(--fg)]">Users</h1>
							<p class="text-[var(--fg-muted)] text-sm mt-0.5">
								Manage user accounts and roles
							</p>
						</div>
						<div class="flex gap-2">
							<input
								type="text"
								placeholder="Search by email…"
								value={searchInput()}
								onInput={e => setSearchInput(e.currentTarget.value)}
								onKeyDown={e => {
									if (e.key === 'Enter') {
										setSearch(searchInput())
										setPage(1)
									}
								}}
								class="border border-[var(--border)] bg-[var(--bg-card)] text-[var(--fg)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--primary)] w-56"
							/>
							<button
								onClick={() => {
									setSearch(searchInput())
									setPage(1)
								}}
								class="px-4 py-2 bg-[var(--primary)] text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
							>
								Search
							</button>
						</div>
					</div>
					<AdminSubnav />
				</div>

				<Show when={actionError()}>
					<p class="rounded-lg border border-red-200 bg-red-50 text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-300 px-3 py-2 text-sm">
						{actionError()}
					</p>
				</Show>

				<Suspense
					fallback={
						<div class="space-y-2">
							{[...Array(5)].map(() => (
								<div class="h-12 bg-[var(--bg-card)] border border-[var(--border)] rounded-lg animate-pulse" />
							))}
						</div>
					}
				>
					<Show
						when={data()}
						fallback={<p class="text-red-500">Failed to load users</p>}
					>
						{d => (
							<>
								<div class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl overflow-hidden">
									<table class="w-full text-sm">
										<thead class="border-b border-[var(--border)]">
											<tr>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Email
												</th>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Username
												</th>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Role
												</th>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Verified
												</th>
												<th class="text-right px-4 py-3 text-[var(--fg-muted)] font-medium">
													Keys
												</th>
												<th class="text-right px-4 py-3 text-[var(--fg-muted)] font-medium">
													Requests
												</th>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Joined
												</th>
												<th class="text-right px-4 py-3 text-[var(--fg-muted)] font-medium">
													Actions
												</th>
											</tr>
										</thead>
										<tbody>
											<For each={d().users}>
												{user => (
													<tr class="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg)] transition-colors">
														<td class="px-4 py-3 text-[var(--fg)]">
															<Show
																when={editingId() === user.id}
																fallback={user.email}
															>
																<input
																	type="email"
																	value={editDraft()?.email ?? ''}
																	onInput={e =>
																		updateDraft({email: e.currentTarget.value})
																	}
																	class="w-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] rounded-lg px-2 py-1.5 text-sm outline-none focus:border-[var(--primary)]"
																/>
															</Show>
														</td>
														<td class="px-4 py-3 text-[var(--fg-muted)]">
															<Show
																when={editingId() === user.id}
																fallback={user.username ?? '—'}
															>
																<input
																	type="text"
																	value={editDraft()?.username ?? ''}
																	onInput={e =>
																		updateDraft({
																			username: e.currentTarget.value,
																		})
																	}
																	class="w-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] rounded-lg px-2 py-1.5 text-sm outline-none focus:border-[var(--primary)]"
																/>
															</Show>
														</td>
														<td class="px-4 py-3">
															<Show
																when={editingId() === user.id}
																fallback={<RoleBadge role={user.role} />}
															>
																<select
																	value={editDraft()?.role ?? 'user'}
																	onChange={e =>
																		updateDraft({
																			role: e.currentTarget.value as
																				| 'user'
																				| 'moderator'
																				| 'admin',
																		})
																	}
																	class="border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] rounded-lg px-2 py-1.5 text-sm outline-none focus:border-[var(--primary)]"
																>
																	<option value="user">user</option>
																	<option value="moderator">moderator</option>
																	<option value="admin">admin</option>
																</select>
															</Show>
														</td>
														<td class="px-4 py-3">
															<Show
																when={editingId() === user.id}
																fallback={
																	<VerifiedBadge verified={user.verified} />
																}
															>
																<label class="inline-flex items-center gap-2 text-xs text-[var(--fg-muted)]">
																	<input
																		type="checkbox"
																		checked={editDraft()?.verified ?? false}
																		onChange={e =>
																			updateDraft({
																				verified: e.currentTarget.checked,
																			})
																		}
																	/>
																	verified
																</label>
															</Show>
														</td>
														<td class="px-4 py-3 text-right text-[var(--fg-muted)]">
															{user.keyCount}
														</td>
														<td class="px-4 py-3 text-right text-[var(--fg-muted)]">
															{user.requestCount.toLocaleString()}
														</td>
														<td class="px-4 py-3 text-[var(--fg-muted)]">
															{new Date(user.createdAt).toLocaleDateString()}
														</td>
														<td class="px-4 py-3">
															<div class="flex items-center justify-end gap-2 flex-wrap">
																<Show
																	when={editingId() === user.id}
																	fallback={
																		<button
																			onClick={() => startEdit(user)}
																			disabled={updatingId() === user.id}
																			class="text-xs px-2 py-1 rounded border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--primary)] transition-colors disabled:opacity-50"
																		>
																			Edit
																		</button>
																	}
																>
																	<button
																		onClick={() => void saveEdit(user.id)}
																		disabled={updatingId() === user.id}
																		class="text-xs px-2 py-1 rounded bg-[var(--primary)] text-white hover:opacity-90 transition-opacity disabled:opacity-50"
																	>
																		{updatingId() === user.id
																			? 'Saving…'
																			: 'Save'}
																	</button>
																	<button
																		onClick={cancelEdit}
																		disabled={updatingId() === user.id}
																		class="text-xs px-2 py-1 rounded border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors disabled:opacity-50"
																	>
																		Cancel
																	</button>
																</Show>
																{/* Plan management */}
																<Show
																	when={planEditingId() === user.id}
																	fallback={
																		<button
																			onClick={() => setPlanEditingId(user.id)}
																			disabled={updatingId() === user.id}
																			class="text-xs px-2 py-1 rounded border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--primary)] transition-colors disabled:opacity-50"
																		>
																			Plan
																		</button>
																	}
																>
																	<div class="flex gap-1 flex-wrap">
																		<button
																			onClick={() =>
																				void setUserPlan(user.id, 'free')
																			}
																			disabled={updatingId() === user.id}
																			class="text-xs px-2 py-1 rounded border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors disabled:opacity-50"
																		>
																			Free
																		</button>
																		<button
																			onClick={() =>
																				void setUserPlan(user.id, 'pro')
																			}
																			disabled={updatingId() === user.id}
																			class="text-xs px-2 py-1 rounded border border-blue-300 text-blue-600 hover:bg-blue-50 dark:border-blue-900/40 dark:text-blue-300 dark:hover:bg-blue-900/20 transition-colors disabled:opacity-50"
																		>
																			Pro
																		</button>
																		<button
																			onClick={() =>
																				void setUserPlan(user.id, 'enterprise')
																			}
																			disabled={updatingId() === user.id}
																			class="text-xs px-2 py-1 rounded border border-amber-300 text-amber-600 hover:bg-amber-50 dark:border-amber-900/40 dark:text-amber-300 dark:hover:bg-amber-900/20 transition-colors disabled:opacity-50"
																		>
																			Ent.
																		</button>
																		<button
																			onClick={() => setPlanEditingId(null)}
																			disabled={updatingId() === user.id}
																			class="text-xs px-2 py-1 rounded border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors disabled:opacity-50"
																		>
																			✕
																		</button>
																	</div>
																</Show>
																<button
																	onClick={() => void deleteUser(user, 'soft')}
																	disabled={
																		updatingId() === user.id || isSelf(user.id)
																	}
																	class="text-xs px-2 py-1 rounded border border-orange-300 text-orange-600 hover:bg-orange-50 dark:border-orange-900/40 dark:text-orange-300 dark:hover:bg-orange-900/20 transition-colors disabled:opacity-50"
																>
																	Disable
																</button>
																<button
																	onClick={() => void deleteUser(user, 'hard')}
																	disabled={
																		updatingId() === user.id || isSelf(user.id)
																	}
																	class="text-xs px-2 py-1 rounded border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:text-red-300 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
																>
																	Delete
																</button>
															</div>
														</td>
													</tr>
												)}
											</For>
										</tbody>
									</table>
									<Show when={d().users.length === 0}>
										<p class="text-center text-[var(--fg-muted)] py-8 text-sm">
											No users found
										</p>
									</Show>
								</div>

								<Show when={d().pages > 1}>
									<div class="flex items-center justify-between text-sm text-[var(--fg-muted)]">
										<span>
											Page {d().page} of {d().pages} ·{' '}
											{d().total.toLocaleString()} users
										</span>
										<div class="flex gap-2">
											<button
												disabled={page() <= 1}
												onClick={() => setPage(p => p - 1)}
												class="px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
											>
												← Prev
											</button>
											<button
												disabled={page() >= d().pages}
												onClick={() => setPage(p => p + 1)}
												class="px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--bg)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
											>
												Next →
											</button>
										</div>
									</div>
								</Show>
							</>
						)}
					</Show>
				</Suspense>
			</div>
		</DashboardLayout>
	)
}
