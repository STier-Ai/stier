import {createResource, createSignal, For, Show, Suspense} from 'solid-js'
import {admin, type AdminUser, type AdminUsersResponse} from '~/lib/api'

function RoleBadge(props: {role: string}) {
	const isAdmin = () => props.role === 'admin'
	return (
		<span
			class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium"
			classList={{
				'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300':
					isAdmin(),
				'bg-[var(--bg)] text-[var(--fg-muted)]': !isAdmin(),
			}}
		>
			{props.role}
		</span>
	)
}

export default function AdminUsers() {
	const [page, setPage] = createSignal(1)
	const [search, setSearch] = createSignal('')
	const [searchInput, setSearchInput] = createSignal('')
	const [updatingId, setUpdatingId] = createSignal<string | null>(null)

	type UserFilters = {page: number; search: string}

	const [data, {refetch}] = createResource<AdminUsersResponse, UserFilters>(
		() => ({page: page(), search: search()}),
		({page, search}: UserFilters) =>
			admin.users({page, search, limit: 20}) as Promise<AdminUsersResponse>,
	)

	async function toggleRole(user: AdminUser) {
		const newRole = user.role === 'admin' ? 'user' : 'admin'
		if (!confirm(`Change ${user.email} to ${newRole}?`)) return
		setUpdatingId(user.id)
		try {
			await admin.setRole(user.id, newRole as 'user' | 'admin')
			await refetch()
		} finally {
			setUpdatingId(null)
		}
	}

	return (
		<div class="max-w-5xl mx-auto p-6 space-y-6">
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
											<th class="text-right px-4 py-3 text-[var(--fg-muted)] font-medium">
												Keys
											</th>
											<th class="text-right px-4 py-3 text-[var(--fg-muted)] font-medium">
												Requests
											</th>
											<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
												Joined
											</th>
											<th class="px-4 py-3" />
										</tr>
									</thead>
									<tbody>
										<For each={d().users}>
											{user => (
												<tr class="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg)] transition-colors">
													<td class="px-4 py-3 text-[var(--fg)]">
														<span class="flex items-center gap-1.5">
															{user.email}
															<Show when={!user.verified}>
																<span class="text-xs text-yellow-500">
																	unverified
																</span>
															</Show>
														</span>
													</td>
													<td class="px-4 py-3 text-[var(--fg-muted)]">
														{user.username ?? '—'}
													</td>
													<td class="px-4 py-3">
														<RoleBadge role={user.role} />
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
														<button
															onClick={() => toggleRole(user)}
															disabled={updatingId() === user.id}
															class="text-xs px-2 py-1 rounded border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--primary)] transition-colors disabled:opacity-50"
														>
															{updatingId() === user.id
																? '…'
																: user.role === 'admin'
																	? 'Demote'
																	: 'Promote'}
														</button>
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
	)
}
