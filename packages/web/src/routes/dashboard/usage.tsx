import {usage, type UsageSummary, type UsageEntry} from '~/lib/api'
import {Card, CardHeader} from '~/components/ui/Card'
import {Sidebar} from '~/components/layout/Sidebar'
import {createResource, For, Show} from 'solid-js'

export default function Usage() {
	const [summary] = createResource(() => usage.summary())
	const [recent] = createResource(() => usage.list(20))

	return (
		<div class="flex min-h-screen bg-[var(--bg)]">
			<Sidebar />
			<main class="flex-1 p-8 overflow-y-auto">
				<div class="max-w-4xl">
					<h1 class="text-2xl font-bold text-[var(--fg)] mb-1">Usage</h1>
					<p class="text-sm text-[var(--fg-muted)] mb-6">
						Token usage across all providers.
					</p>

					{/* Summary cards */}
					<Show when={!summary.loading}>
						<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
							<For each={summary()?.summary ?? []}>
								{(s: UsageSummary) => (
									<Card>
										<p class="text-xs text-[var(--fg-muted)] uppercase tracking-wider mb-1">
											{s.provider}
										</p>
										<p class="text-2xl font-bold text-[var(--fg)]">
											{s.totalTokens.toLocaleString()}
										</p>
										<p class="text-sm text-[var(--fg-muted)]">
											{s.requests} requests
										</p>
									</Card>
								)}
							</For>
						</div>
					</Show>

					{/* Recent log */}
					<Card>
						<CardHeader
							title="Recent requests"
							description="Last 20 API calls through the gateway."
						/>
						<Show
							when={!recent.loading}
							fallback={
								<p class="text-sm text-[var(--fg-muted)]">Loading...</p>
							}
						>
							<div class="overflow-x-auto">
								<table class="w-full text-sm">
									<thead>
										<tr class="border-b border-[var(--border)] text-left text-xs text-[var(--fg-muted)] uppercase tracking-wider">
											<th class="pb-2 pr-4">Model</th>
											<th class="pb-2 pr-4">Provider</th>
											<th class="pb-2 pr-4 text-right">Tokens</th>
											<th class="pb-2 text-right">Time</th>
										</tr>
									</thead>
									<tbody>
										<For each={recent()?.usage ?? []}>
											{(u: UsageEntry) => (
												<tr class="border-b border-[var(--border)]/50">
													<td class="py-2 pr-4 font-mono text-xs text-[var(--fg)]">
														{u.model}
													</td>
													<td class="py-2 pr-4 text-[var(--fg-muted)]">
														{u.provider}
													</td>
													<td class="py-2 pr-4 text-right tabular-nums text-[var(--fg)]">
														{u.totalTokens.toLocaleString()}
													</td>
													<td class="py-2 text-right text-[var(--fg-muted)]">
														{new Date(u.createdAt).toLocaleTimeString()}
													</td>
												</tr>
											)}
										</For>
									</tbody>
								</table>
							</div>
						</Show>
					</Card>
				</div>
			</main>
		</div>
	)
}
