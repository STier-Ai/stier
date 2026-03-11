import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {Card, CardHeader} from '~/components/ui/Card'
import {Button} from '~/components/ui/Button'
import {createSignal, Show} from 'solid-js'
import {admin} from '~/lib/api'

type NotifType = 'info' | 'warning' | 'success' | 'error'

const TYPE_OPTIONS: {value: NotifType; label: string; color: string}[] = [
	{value: 'info', label: 'ℹ Info', color: 'text-blue-400'},
	{value: 'warning', label: '⚠ Warning', color: 'text-yellow-400'},
	{value: 'success', label: '✓ Success', color: 'text-green-400'},
	{value: 'error', label: '✕ Error', color: 'text-red-400'},
]

export default function AdminNotifications() {
	const [title, setTitle] = createSignal('')
	const [body, setBody] = createSignal('')
	const [type, setType] = createSignal<NotifType>('info')
	const [expiresAt, setExpiresAt] = createSignal('')
	const [loading, setLoading] = createSignal(false)
	const [result, setResult] = createSignal<{ok: boolean; id: string} | null>(
		null,
	)
	const [error, setError] = createSignal<string | null>(null)

	async function handleSend() {
		if (!title().trim() || !body().trim()) {
			setError('Title and body are required.')
			return
		}
		setLoading(true)
		setError(null)
		setResult(null)
		try {
			const r = await admin.createNotification(
				title().trim(),
				body().trim(),
				type(),
				'all',
				expiresAt() || undefined,
			)
			setResult(r)
			setTitle('')
			setBody('')
			setExpiresAt('')
			setType('info')
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Failed to create notification')
		} finally {
			setLoading(false)
		}
	}

	return (
		<DashboardLayout>
			<div class="max-w-2xl">
				<h1 class="text-2xl font-bold text-[var(--fg)] mb-1">
					Broadcast Notification
				</h1>
				<p class="text-sm text-[var(--fg-muted)] mb-6">
					Send an in-app notification to all users. It will appear in their
					postbox icon in the navbar.
				</p>

				<Card>
					<CardHeader
						title="Compose notification"
						description="Notifications appear immediately for all logged-in users."
					/>
					<div class="mt-4 flex flex-col gap-4">
						<div>
							<label
								class="block text-xs font-medium text-[var(--fg-muted)] mb-1"
								for="n-title"
							>
								Title
							</label>
							<input
								id="n-title"
								type="text"
								value={title()}
								onInput={e => setTitle(e.currentTarget.value)}
								placeholder="Notification title..."
								class="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] placeholder:text-[var(--fg-muted)]"
							/>
						</div>

						<div>
							<label
								class="block text-xs font-medium text-[var(--fg-muted)] mb-1"
								for="n-body"
							>
								Message
							</label>
							<textarea
								id="n-body"
								value={body()}
								onInput={e => setBody(e.currentTarget.value)}
								placeholder="Notification message body..."
								rows={4}
								class="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] placeholder:text-[var(--fg-muted)] resize-y"
							/>
						</div>

						<div class="flex gap-4">
							<div class="flex-1">
								<label class="block text-xs font-medium text-[var(--fg-muted)] mb-1">
									Type
								</label>
								<div class="flex gap-2 flex-wrap">
									{TYPE_OPTIONS.map(opt => (
										<button
											class={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
												type() === opt.value
													? 'border-[var(--primary)] bg-[var(--primary)]/10 ' +
														opt.color
													: 'border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--fg-muted)]'
											}`}
											onClick={() => setType(opt.value)}
										>
											{opt.label}
										</button>
									))}
								</div>
							</div>

							<div>
								<label
									class="block text-xs font-medium text-[var(--fg-muted)] mb-1"
									for="n-expires"
								>
									Expires (optional)
								</label>
								<input
									id="n-expires"
									type="datetime-local"
									value={expiresAt()}
									onInput={e => setExpiresAt(e.currentTarget.value)}
									class="px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
								/>
							</div>
						</div>
					</div>

					{error() && <p class="mt-3 text-xs text-red-500">{error()}</p>}

					<Show when={result()}>
						{r => (
							<div class="mt-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-xs text-green-400">
								✓ Notification broadcast to all users (ID: {r().id})
							</div>
						)}
					</Show>

					<div class="mt-4 flex items-center gap-3">
						<Button
							size="sm"
							onClick={handleSend}
							disabled={loading() || !title().trim() || !body().trim()}
						>
							{loading() ? 'Sending…' : 'Broadcast notification'}
						</Button>
						<p class="text-xs text-[var(--fg-muted)]">
							Visible to all logged-in users immediately.
						</p>
					</div>
				</Card>
			</div>
		</DashboardLayout>
	)
}
