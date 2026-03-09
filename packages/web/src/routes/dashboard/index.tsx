import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {createResource, createSignal, For, Show} from 'solid-js'
import {keys, getUserRole, type ApiKey} from '~/lib/api'
import {Card, CardHeader} from '~/components/ui/Card'
import {Button} from '~/components/ui/Button'

export default function Dashboard() {
	const [keyList, {refetch}] = createResource(() => keys.list())
	const [copied, setCopied] = createSignal('')
	const [creating, setCreating] = createSignal(false)
	const [newKey, setNewKey] = createSignal<string | null>(null)
	const isAdmin = getUserRole() === 'admin'

	async function createKey() {
		setCreating(true)
		try {
			const res = await keys.create()
			setNewKey(res.key)
			// Persist so playground can auto-load it
			localStorage.setItem('stier:saved-key', res.key)
			refetch()
		} finally {
			setCreating(false)
		}
	}

	function copy(text: string, id: string) {
		navigator.clipboard.writeText(text)
		setCopied(id)
		setTimeout(() => setCopied(''), 2000)
	}

	return (
		<DashboardLayout>
			<div class="max-w-3xl">
				<div class="flex items-center justify-between mb-1">
					<h1 class="text-2xl font-bold text-[var(--fg)]">API Keys</h1>
					<Show when={isAdmin}>
						<a href="/dashboard/admin">
							<Button size="sm" variant="outline">
								⚙️ Admin Dashboard
							</Button>
						</a>
					</Show>
				</div>
				<p class="text-sm text-[var(--fg-muted)] mb-6">
					Use these keys to authenticate with the stier gateway.
				</p>

				{/* New key banner */}
				<Show when={newKey()}>
					<div class="mb-6 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-4">
						<p class="text-sm font-medium text-[var(--fg)] mb-2">
							⚠️ Copy your key now — it won't be shown again
						</p>
						<div class="flex items-center gap-2">
							<code class="flex-1 font-mono text-sm bg-[var(--bg)] rounded-lg px-3 py-2 break-all">
								{newKey()}
							</code>
							<Button
								size="sm"
								variant="outline"
								onClick={() => copy(newKey() ?? '', 'new')}
							>
								{copied() === 'new' ? '✓' : 'Copy'}
							</Button>
						</div>
					</div>
				</Show>

				<Card>
					<div class="flex items-center justify-between mb-4">
						<CardHeader
							title="Your keys"
							description="Keys can be revoked at any time."
						/>
						<Button size="sm" loading={creating()} onClick={createKey}>
							+ New key
						</Button>
					</div>

					<Show
						when={!keyList.loading}
						fallback={<p class="text-sm text-[var(--fg-muted)]">Loading...</p>}
					>
						<Show
							when={(keyList()?.keys?.length ?? 0) > 0}
							fallback={
								<p class="text-sm text-[var(--fg-muted)]">
									No keys yet. Create one above.
								</p>
							}
						>
							<div class="flex flex-col gap-2">
								<For each={keyList()?.keys}>
									{(k: ApiKey) => (
										<div class="flex items-center justify-between rounded-lg border border-[var(--border)] px-4 py-3">
											<div>
												<p class="font-mono text-sm text-[var(--fg)]">
													{k.prefix}…
												</p>
												<p class="text-xs text-[var(--fg-muted)] mt-0.5">
													Created {new Date(k.createdAt).toLocaleDateString()}
													{k.lastUsedAt &&
														` · Last used ${new Date(k.lastUsedAt).toLocaleDateString()}`}
												</p>
											</div>
											<Button
												size="sm"
												variant="ghost"
												class="text-red-500"
												onClick={() => {
													void keys.delete(k.id).then(() => refetch())
												}}
											>
												Revoke
											</Button>
										</div>
									)}
								</For>
							</div>
						</Show>
					</Show>
				</Card>
			</div>
		</DashboardLayout>
	)
}
