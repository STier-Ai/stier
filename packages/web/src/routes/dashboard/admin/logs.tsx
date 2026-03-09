import {createResource, createSignal, For, Show, Suspense} from 'solid-js'
import {admin, type AdminLog, type AdminLogsResponse} from '~/lib/api'
import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {AdminSubnav} from '~/components/layout/AdminSubnav'

function StatusBadge(props: {status: number}) {
	const ok = () => props.status >= 200 && props.status < 300
	return (
		<span
			class="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium"
			classList={{
				'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300':
					ok(),
				'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300': !ok(),
			}}
		>
			{props.status}
		</span>
	)
}

export default function AdminLogs() {
	const [page, setPage] = createSignal(1)
	const [userId, setUserId] = createSignal('')
	const [provider, setProvider] = createSignal('')
	const [model, setModel] = createSignal('')
	const [since, setSince] = createSignal('')

	// Draft filters (before apply)
	const [dUserId, setDUserId] = createSignal('')
	const [dProvider, setDProvider] = createSignal('')
	const [dModel, setDModel] = createSignal('')
	const [dSince, setDSince] = createSignal('')

	type LogFilters = {
		page: number
		userId: string
		provider: string
		model: string
		since: string
	}

	const [data] = createResource<AdminLogsResponse, LogFilters>(
		() => ({
			page: page(),
			userId: userId(),
			provider: provider(),
			model: model(),
			since: since(),
		}),
		(params: LogFilters) =>
			admin.logs({
				page: params.page,
				limit: 25,
				userId: params.userId || undefined,
				provider: params.provider || undefined,
				model: params.model || undefined,
				since: params.since || undefined,
			}) as Promise<AdminLogsResponse>,
	)

	function applyFilters() {
		setUserId(dUserId())
		setProvider(dProvider())
		setModel(dModel())
		setSince(dSince())
		setPage(1)
	}

	function clearFilters() {
		setDUserId('')
		setDProvider('')
		setDModel('')
		setDSince('')
		setUserId('')
		setProvider('')
		setModel('')
		setSince('')
		setPage(1)
	}

	const hasFilters = () => userId() || provider() || model() || since()

	function formatTime(ts: string) {
		const d = new Date(ts)
		return d.toLocaleString(undefined, {
			dateStyle: 'short',
			timeStyle: 'medium',
		})
	}

	function formatDuration(ms: number | null | undefined) {
		if (!ms) return '—'
		return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`
	}

	return (
		<DashboardLayout>
			<div class="max-w-6xl mx-auto p-6 space-y-6">
				<div class="space-y-3">
					<div>
						<h1 class="text-2xl font-bold text-[var(--fg)]">Request Logs</h1>
						<p class="text-[var(--fg-muted)] text-sm mt-0.5">
							Browse all gateway request logs
						</p>
					</div>
					<AdminSubnav />
				</div>

				{/* Filters */}
				<div class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-4">
					<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
						<div>
							<label class="block text-xs text-[var(--fg-muted)] mb-1">
								User ID
							</label>
							<input
								type="text"
								placeholder="user-id…"
								value={dUserId()}
								onInput={e => setDUserId(e.currentTarget.value)}
								class="w-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
							/>
						</div>
						<div>
							<label class="block text-xs text-[var(--fg-muted)] mb-1">
								Provider
							</label>
							<input
								type="text"
								placeholder="openai, gemini…"
								value={dProvider()}
								onInput={e => setDProvider(e.currentTarget.value)}
								class="w-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
							/>
						</div>
						<div>
							<label class="block text-xs text-[var(--fg-muted)] mb-1">
								Model
							</label>
							<input
								type="text"
								placeholder="gpt-4o, gemini-pro…"
								value={dModel()}
								onInput={e => setDModel(e.currentTarget.value)}
								class="w-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
							/>
						</div>
						<div>
							<label class="block text-xs text-[var(--fg-muted)] mb-1">
								Since
							</label>
							<input
								type="datetime-local"
								title='date'
								value={dSince()}
								onInput={e => setDSince(e.currentTarget.value)}
								class="w-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--primary)]"
							/>
						</div>
					</div>
					<div class="flex gap-2">
						<button
							onClick={applyFilters}
							class="px-4 py-2 bg-[var(--primary)] text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
						>
							Apply Filters
						</button>
						<Show when={hasFilters()}>
							<button
								onClick={clearFilters}
								class="px-4 py-2 border border-[var(--border)] text-[var(--fg-muted)] rounded-lg text-sm hover:text-[var(--fg)] transition-colors"
							>
								Clear
							</button>
						</Show>
					</div>
				</div>

				<Suspense
					fallback={
						<div class="space-y-2">
							{[...Array(8)].map(() => (
								<div class="h-10 bg-[var(--bg-card)] border border-[var(--border)] rounded-lg animate-pulse" />
							))}
						</div>
					}
				>
					<Show
						when={data()}
						fallback={<p class="text-red-500">Failed to load logs</p>}
					>
						{d => (
							<>
								<div class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl overflow-x-auto">
									<table class="w-full text-sm min-w-[700px]">
										<thead class="border-b border-[var(--border)]">
											<tr>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Time
												</th>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Provider
												</th>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Model
												</th>
												<th class="text-right px-4 py-3 text-[var(--fg-muted)] font-medium">
													Tokens
												</th>
												<th class="text-right px-4 py-3 text-[var(--fg-muted)] font-medium">
													Latency
												</th>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													Status
												</th>
												<th class="text-left px-4 py-3 text-[var(--fg-muted)] font-medium">
													User
												</th>
											</tr>
										</thead>
										<tbody>
											<For each={d().logs}>
												{(log: AdminLog) => (
													<tr class="border-b border-[var(--border)] last:border-0 hover:bg-[var(--bg)] transition-colors">
														<td class="px-4 py-2.5 text-[var(--fg-muted)] whitespace-nowrap font-mono text-xs">
															{formatTime(log.createdAt)}
														</td>
														<td class="px-4 py-2.5 text-[var(--fg)] capitalize">
															{log.provider}
														</td>
														<td class="px-4 py-2.5 text-[var(--fg-muted)] font-mono text-xs max-w-[180px] truncate">
															{log.model}
														</td>
														<td class="px-4 py-2.5 text-right text-[var(--fg-muted)]">
															{(log.totalTokens ?? 0).toLocaleString()}
														</td>
														<td class="px-4 py-2.5 text-right text-[var(--fg-muted)]">
															{formatDuration(log.durationMs)}
														</td>
														<td class="px-4 py-2.5">
															<StatusBadge status={log.statusCode ?? 200} />
														</td>
														<td class="px-4 py-2.5 text-[var(--fg-muted)] font-mono text-xs max-w-[140px] truncate">
															{log.userId}
														</td>
													</tr>
												)}
											</For>
										</tbody>
									</table>
									<Show when={d().logs.length === 0}>
										<p class="text-center text-[var(--fg-muted)] py-8 text-sm">
											No logs found
										</p>
									</Show>
								</div>

								<Show when={(d().pages ?? 1) > 1}>
									<div class="flex items-center justify-between text-sm text-[var(--fg-muted)]">
										<span>
											Page {d().page ?? 1} of {d().pages ?? 1} ·{' '}
											{(d().total ?? 0).toLocaleString()} logs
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
												disabled={page() >= (d().pages ?? 1)}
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
