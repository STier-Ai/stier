import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {createResource, createSignal, For, Show} from 'solid-js'
import {keys, usage, getUserRole, type ApiKey} from '~/lib/api'
import {Card, CardHeader} from '~/components/ui/Card'
import {Button} from '~/components/ui/Button'
import {Input} from '~/components/ui/Input'

const SAVED_KEY_STORAGE = 'stier:saved-key'

export default function Dashboard() {
	const [keyList, {refetch}] = createResource(() => keys.list())
	const [freeQuota] = createResource(() => usage.free())
	const [copied, setCopied] = createSignal('')
	const [creating, setCreating] = createSignal(false)
	const [newKey, setNewKey] = createSignal<string | null>(null)
	const [revealLoadingId, setRevealLoadingId] = createSignal<string | null>(
		null,
	)
	const [renameLoadingId, setRenameLoadingId] = createSignal<string | null>(
		null,
	)
	const [editingId, setEditingId] = createSignal<string | null>(null)
	const [editingName, setEditingName] = createSignal('')
	const [msg, setMsg] = createSignal<{type: 'ok' | 'err'; text: string} | null>(
		null,
	)
	const isStaff = getUserRole() === 'admin' || getUserRole() === 'moderator'

	async function createKey() {
		setCreating(true)
		setMsg(null)
		try {
			const res = await keys.create()
			setNewKey(res.key)
			localStorage.setItem(SAVED_KEY_STORAGE, res.key)
			setMsg({
				type: 'ok',
				text: 'New key generated and stored as your active playground key.',
			})
			refetch()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text: err instanceof Error ? err.message : 'Failed to create key.',
			})
		} finally {
			setCreating(false)
		}
	}

	function copy(text: string, id: string) {
		void navigator.clipboard.writeText(text)
		setCopied(id)
		setTimeout(() => setCopied(''), 2000)
	}

	function copySavedKey() {
		const saved = localStorage.getItem(SAVED_KEY_STORAGE)
		if (!saved) {
			setMsg({
				type: 'err',
				text: 'No saved key in this browser yet. Use "Copy key" on a key row first.',
			})
			return
		}
		copy(saved, 'saved')
		setMsg({type: 'ok', text: 'Copied saved key from browser storage.'})
	}

	async function copyExistingKey(k: ApiKey) {
		setRevealLoadingId(k.id)
		setMsg(null)
		try {
			const revealed = await keys.reveal(k.id)
			copy(revealed.key, `row-${k.id}`)
			localStorage.setItem(SAVED_KEY_STORAGE, revealed.key)
			setMsg({
				type: 'ok',
				text: `Copied ${revealed.prefix}… and set it as your active playground key.`,
			})
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text:
					err instanceof Error ? err.message : 'Failed to copy existing key.',
			})
		} finally {
			setRevealLoadingId(null)
		}
	}

	function startRename(k: ApiKey) {
		setEditingId(k.id)
		setEditingName(k.name)
	}

	function cancelRename() {
		setEditingId(null)
		setEditingName('')
	}

	async function saveRename(k: ApiKey) {
		const name = editingName().trim()
		if (!name) {
			setMsg({type: 'err', text: 'Key name cannot be empty.'})
			return
		}
		setRenameLoadingId(k.id)
		setMsg(null)
		try {
			await keys.updateName(k.id, name)
			setMsg({type: 'ok', text: 'Key name updated.'})
			cancelRename()
			refetch()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text: err instanceof Error ? err.message : 'Failed to update key name.',
			})
		} finally {
			setRenameLoadingId(null)
		}
	}

	async function revoke(k: ApiKey) {
		setMsg(null)
		try {
			await keys.delete(k.id)
			setMsg({type: 'ok', text: `Revoked key ${k.prefix}…`})
			refetch()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text: err instanceof Error ? err.message : 'Failed to revoke key.',
			})
		}
	}

	return (
		<DashboardLayout>
			<div class="max-w-3xl">
				<div class="flex items-center justify-between mb-1">
					<h1 class="text-2xl font-bold text-[var(--fg)]">API Keys</h1>
					<Show when={isStaff}>
						<a href="/dashboard/admin">
							<Button size="sm" variant="outline">
								⚙️ Staff Dashboard
							</Button>
						</a>
					</Show>
				</div>
				<p class="text-sm text-[var(--fg-muted)] mb-6">
					Use these keys to authenticate with the S-Tier gateway.
				</p>

				<Show when={newKey()}>
					<div class="mb-6 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/5 p-4">
						<p class="text-sm font-medium text-[var(--fg)] mb-2">
							New key generated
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
						<p class="mt-2 text-xs text-[var(--fg-muted)]">
							You can copy this key again later from the key list.
						</p>
					</div>
				</Show>

				{/* Free quota widget */}
				<a href="/dashboard/free-models" class="block mb-6 group">
					<Card class="border-[var(--primary)]/20 hover:border-[var(--primary)]/40 transition-colors cursor-pointer">
						<div class="flex items-center justify-between mb-2">
							<div>
								<p class="text-sm font-medium text-[var(--fg)]">
									🆓 Free Workers AI requests today
								</p>
								<p class="text-xs text-[var(--fg-muted)] mt-0.5">
									No API key needed — powered by Cloudflare Workers AI
								</p>
							</div>
							<span class="text-xs text-[var(--primary)] group-hover:underline">
								View models →
							</span>
						</div>
						<Show
							when={!freeQuota.loading}
							fallback={
								<div class="h-2 bg-[var(--bg)] rounded-full animate-pulse" />
							}
						>
							<div class="h-2 bg-[var(--bg)] rounded-full overflow-hidden">
								<div
									class="h-full bg-[var(--primary)] rounded-full transition-all duration-500"
									style={{
										width: `${Math.min(100, Math.round(((freeQuota()?.used ?? 0) / (freeQuota()?.limit ?? 100)) * 100))}%`,
									}}
								/>
							</div>
							<p class="mt-1.5 text-xs text-[var(--fg-muted)]">
								{freeQuota()?.used ?? 0} / {freeQuota()?.limit ?? 100} requests
								used
							</p>
						</Show>
					</Card>
				</a>

				<Card>
					<div class="flex items-center justify-between mb-4 gap-2 flex-wrap">
						<CardHeader
							title="Your keys"
							description="Keys can be copied, renamed, and revoked."
						/>
						<div class="flex items-center gap-2">
							<Button size="sm" variant="outline" onClick={copySavedKey}>
								{copied() === 'saved' ? '✓' : 'Copy saved key'}
							</Button>
							<Button size="sm" loading={creating()} onClick={createKey}>
								+ New key
							</Button>
						</div>
					</div>

					<Show when={msg()}>
						{m => (
							<p
								class={`mb-3 text-sm ${m().type === 'ok' ? 'text-green-500' : 'text-red-500'}`}
							>
								{m().text}
							</p>
						)}
					</Show>

					<Show
						when={!keyList.loading}
						fallback={<p class="text-sm text-[var(--fg-muted)]">Loading...</p>}
					>
						{/* Onboarding for new users */}
						<Show when={(keyList()?.keys?.length ?? 0) === 0 && !newKey()}>
							<div class="mb-6 rounded-xl border border-dashed border-[var(--border)] p-6">
								<p class="font-semibold text-[var(--fg)] mb-4">
									👋 Get started in 3 steps
								</p>
								<ol class="flex flex-col gap-3">
									<li class="flex items-start gap-3 text-sm">
										<span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--primary)]/10 text-[var(--primary)] text-xs font-bold">
											1
										</span>
										<div>
											<span class="font-medium text-[var(--fg)]">
												Create your S-Tier API key
											</span>
											<p class="text-[var(--fg-muted)]">
												Click "New key" above to get your{' '}
												<code class="text-xs bg-[var(--bg)] px-1 rounded">
													sk-stier-…
												</code>{' '}
												key.
											</p>
										</div>
									</li>
									<li class="flex items-start gap-3 text-sm">
										<span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--border)] text-[var(--fg-muted)] text-xs font-bold">
											2
										</span>
										<div>
											<a
												href="/dashboard/providers"
												class="font-medium text-[var(--primary)] hover:underline"
											>
												Add your provider keys →
											</a>
											<p class="text-[var(--fg-muted)]">
												Paste in your OpenAI, Gemini, Groq, or other provider
												keys.
											</p>
										</div>
									</li>
									<li class="flex items-start gap-3 text-sm">
										<span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--border)] text-[var(--fg-muted)] text-xs font-bold">
											3
										</span>
										<div>
											<a
												href="/playground"
												class="font-medium text-[var(--primary)] hover:underline"
											>
												Try the playground →
											</a>
											<p class="text-[var(--fg-muted)]">
												Test your setup instantly — no code needed.
											</p>
										</div>
									</li>
								</ol>
							</div>
						</Show>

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
										<div class="rounded-lg border border-[var(--border)] px-4 py-3">
											<div class="flex items-center justify-between gap-2">
												<div class="min-w-0">
													<Show
														when={editingId() === k.id}
														fallback={
															<p class="font-medium text-sm text-[var(--fg)]">
																{k.name}
															</p>
														}
													>
														<div class="flex items-center gap-2 max-w-sm">
															<Input
																value={editingName()}
																onInput={e =>
																	setEditingName(e.currentTarget.value)
																}
																class="flex-1"
															/>
															<Button
																size="sm"
																loading={renameLoadingId() === k.id}
																onClick={() => void saveRename(k)}
															>
																Save
															</Button>
															<Button
																size="sm"
																variant="ghost"
																onClick={cancelRename}
															>
																Cancel
															</Button>
														</div>
													</Show>
													<p class="font-mono text-xs text-[var(--fg-muted)] mt-0.5">
														{k.prefix}…
													</p>
													<p class="text-xs text-[var(--fg-muted)] mt-0.5">
														Created {new Date(k.createdAt).toLocaleDateString()}
														{k.lastUsedAt &&
															` · Last used ${new Date(k.lastUsedAt).toLocaleDateString()}`}
													</p>
													<Show when={!k.hasStoredKey}>
														<p class="text-xs text-amber-500 mt-1">
															This legacy key cannot be revealed. Generate a new
															key to enable copy-later.
														</p>
													</Show>
												</div>
												<div class="flex items-center gap-2 shrink-0">
													<Button
														size="sm"
														variant="outline"
														disabled={!k.hasStoredKey}
														loading={revealLoadingId() === k.id}
														onClick={() => void copyExistingKey(k)}
													>
														{copied() === `row-${k.id}` ? '✓' : 'Copy key'}
													</Button>
													<Button
														size="sm"
														variant="ghost"
														onClick={() => startRename(k)}
													>
														Rename
													</Button>
													<Button
														size="sm"
														variant="ghost"
														class="text-red-500"
														onClick={() => void revoke(k)}
													>
														Revoke
													</Button>
												</div>
											</div>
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
