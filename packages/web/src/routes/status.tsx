import {createResource, For, Show} from 'solid-js'
import {Navbar} from '~/components/layout/Navbar'

const STATUS_URL =
	import.meta.env.VITE_STATUS_URL ?? 'https://status-page.stier-ai.workers.dev'

type StatusPayload = {
	config: {
		monitors: Array<{id: string; name: string; description?: string}>
		settings: {
			allMonitorsOperational: string
			notAllMonitorsOperational: string
		}
	}
	state: {
		lastUpdate: {allOperational: boolean; time?: number}
		monitors: Record<
			string,
			{
				lastCheck?: {
					operational: boolean
					checkedAt: number
					status: number
					statusText: string
					responseTimeMs: number
				}
			}
		>
	}
}

async function fetchStatus(): Promise<StatusPayload> {
	const url = `${STATUS_URL.replace(/\/$/, '')}/api/status`
	const res = await fetch(url)
	if (!res.ok) throw new Error(`Status service unavailable (${res.status})`)
	return (await res.json()) as StatusPayload
}

function formatTimestamp(value?: number): string {
	if (!value) return 'No checks yet'
	return new Date(value).toLocaleString()
}

export default function StatusPageEmbed() {
	const [status] = createResource(fetchStatus)

	return (
		<div class="min-h-screen bg-[var(--bg)]">
			<Navbar />
			<section class="mx-auto max-w-7xl px-4 pt-8 pb-4">
				<h1 class="text-3xl font-bold text-[var(--fg)]">System Status</h1>
				<p class="mt-2 text-sm text-[var(--fg-muted)]">
					Live status and incident history from the status worker.
				</p>
			</section>
			<section class="mx-auto max-w-7xl px-4 pb-10">
				<div class="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-4 sm:p-6">
					<Show when={!status.loading} fallback={<p>Loading status…</p>}>
						<Show
							when={status.error}
							fallback={
								<>
									<div
										class={`rounded-lg border px-4 py-3 text-sm ${
											status()?.state.lastUpdate.allOperational
												? 'border-green-500/40 bg-green-500/10 text-green-500'
												: 'border-amber-500/40 bg-amber-500/10 text-amber-500'
										}`}
									>
										{status()?.state.lastUpdate.allOperational
											? status()?.config.settings.allMonitorsOperational
											: status()?.config.settings.notAllMonitorsOperational}
									</div>
									<p class="mt-2 text-xs text-[var(--fg-muted)]">
										Last update:{' '}
										{formatTimestamp(status()?.state.lastUpdate.time)}
									</p>
									<div class="mt-4 grid gap-3">
										<For each={status()?.config.monitors ?? []}>
											{monitor => {
												const check = () =>
													status()?.state.monitors?.[monitor.id]?.lastCheck
												return (
													<div class="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-3">
														<div class="flex items-start justify-between gap-3">
															<div>
																<p class="text-sm font-semibold text-[var(--fg)]">
																	{monitor.name}
																</p>
																<p class="text-xs text-[var(--fg-muted)]">
																	{monitor.description ?? 'Service monitor'}
																</p>
															</div>
															<span
																class={`text-xs rounded-full px-2 py-0.5 font-medium ${
																	check()?.operational
																		? 'bg-green-500/10 text-green-500'
																		: 'bg-amber-500/10 text-amber-500'
																}`}
															>
																{check()?.operational
																	? 'Operational'
																	: 'Not operational'}
															</span>
														</div>
														<p class="mt-2 text-xs text-[var(--fg-muted)]">
															Checked: {formatTimestamp(check()?.checkedAt)} •
															HTTP {check()?.status ?? '-'}{' '}
															{check()?.statusText ?? ''}
														</p>
													</div>
												)
											}}
										</For>
									</div>
								</>
							}
						>
							<p class="text-sm text-red-500">
								Failed to load status. Please try again later.
							</p>
							<p class="mt-2 text-xs text-[var(--fg-muted)]">
								Check status API endpoint: {STATUS_URL.replace(/\/$/, '')}
								/api/status
							</p>
						</Show>
					</Show>
				</div>
			</section>
		</div>
	)
}
