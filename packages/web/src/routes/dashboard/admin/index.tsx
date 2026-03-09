import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {createResource, For, Show, Suspense} from 'solid-js'
import {AdminSubnav} from '~/components/layout/AdminSubnav'
import {admin, type AdminStats} from '~/lib/api'

function StatCard(props: {
	label: string
	value: number | string
	icon: string
	color?: string
}) {
	return (
		<div class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-5 flex items-start gap-4">
			<span class="text-3xl">{props.icon}</span>
			<div>
				<p
					class="text-2xl font-bold text-[var(--fg)]"
					style={props.color ? `color:${props.color}` : ''}
				>
					{typeof props.value === 'number'
						? props.value.toLocaleString()
						: props.value}
				</p>
				<p class="text-sm text-[var(--fg-muted)]">{props.label}</p>
			</div>
		</div>
	)
}

export default function AdminOverview() {
	const [stats] = createResource<AdminStats>(() =>
		admin.stats().then(r => r as AdminStats),
	)

	return (
		<DashboardLayout>
			<div class="max-w-5xl mx-auto p-6 space-y-8">
				<div class="space-y-3">
					<div>
						<h1 class="text-2xl font-bold text-[var(--fg)]">Admin Dashboard</h1>
						<p class="text-[var(--fg-muted)] mt-1">
							Platform overview and metrics
						</p>
					</div>
					<AdminSubnav />
				</div>

				<Suspense
					fallback={
						<div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
							{[...Array(4)].map(() => (
								<div class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-5 h-24 animate-pulse" />
							))}
						</div>
					}
				>
					<Show
						when={stats()}
						fallback={<p class="text-red-500">Failed to load stats</p>}
					>
						{s => (
							<>
								<div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
									<StatCard
										label="Total Users"
										value={s().totalUsers}
										icon="👥"
									/>
									<StatCard
										label="Total Requests"
										value={s().totalRequests}
										icon="📡"
									/>
									<StatCard
										label="Requests Today"
										value={s().requestsToday}
										icon="⚡"
										color="var(--primary)"
									/>
									<StatCard
										label="Active Users (7d)"
										value={s().activeUsers7d}
										icon="📈"
									/>
								</div>

								<div class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-5">
									<h2 class="font-semibold text-[var(--fg)] mb-4">
										Top Providers
									</h2>
									<Show
										when={s().topProviders.length > 0}
										fallback={
											<p class="text-[var(--fg-muted)] text-sm">
												No request data yet
											</p>
										}
									>
										<div class="space-y-3">
											<For each={s().topProviders}>
												{p => {
													const total = s().topProviders.reduce(
														(acc, x) => acc + x.count,
														0,
													)
													const pct =
														total > 0 ? Math.round((p.count / total) * 100) : 0
													return (
														<div>
															<div class="flex justify-between text-sm mb-1">
																<span class="font-medium text-[var(--fg)] capitalize">
																	{p.provider}
																</span>
																<span class="text-[var(--fg-muted)]">
																	{p.count.toLocaleString()} reqs ·{' '}
																	{(p.totalTokens ?? 0).toLocaleString()} tokens
																</span>
															</div>
															<div class="h-2 rounded-full bg-[var(--bg)]">
																<div
																	class="h-2 rounded-full bg-[var(--primary)]"
																	style={{width: `${pct}%`}}
																/>
															</div>
														</div>
													)
												}}
											</For>
										</div>
									</Show>
								</div>
							</>
						)}
					</Show>
				</Suspense>

				<div class="grid grid-cols-2 gap-4">
					<a
						href="/dashboard/admin/users"
						class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-5 hover:border-[var(--primary)] transition-colors group"
					>
						<p class="text-lg font-semibold text-[var(--fg)] group-hover:text-[var(--primary)] transition-colors">
							👥 Manage Users
						</p>
						<p class="text-sm text-[var(--fg-muted)] mt-1">
							View, search, and update user roles
						</p>
					</a>
					<a
						href="/dashboard/admin/logs"
						class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-5 hover:border-[var(--primary)] transition-colors group"
					>
						<p class="text-lg font-semibold text-[var(--fg)] group-hover:text-[var(--primary)] transition-colors">
							📋 View Logs
						</p>
						<p class="text-sm text-[var(--fg-muted)] mt-1">
							Browse all request logs with filters
						</p>
					</a>
				</div>
			</div>
		</DashboardLayout>
	)
}
