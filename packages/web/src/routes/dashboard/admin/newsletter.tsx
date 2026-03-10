import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {Card, CardHeader} from '~/components/ui/Card'
import {Button} from '~/components/ui/Button'
import {createSignal, Show} from 'solid-js'
import {admin} from '~/lib/api'

export default function AdminNewsletter() {
	const [subject, setSubject] = createSignal('')
	const [body, setBody] = createSignal('')
	const [loading, setLoading] = createSignal(false)
	const [result, setResult] = createSignal<{
		sent: number
		failed: number
		total: number
	} | null>(null)
	const [error, setError] = createSignal<string | null>(null)

	async function handleSend() {
		if (!subject().trim() || !body().trim()) {
			setError('Subject and body are required.')
			return
		}
		setLoading(true)
		setError(null)
		setResult(null)
		try {
			const r = await admin.sendNewsletter(subject().trim(), body().trim())
			setResult(r)
			setSubject('')
			setBody('')
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Failed to send newsletter')
		} finally {
			setLoading(false)
		}
	}

	return (
		<DashboardLayout>
			<div class="max-w-2xl">
				<h1 class="text-2xl font-bold text-[var(--fg)] mb-1">
					Send Newsletter
				</h1>
				<p class="text-sm text-[var(--fg-muted)] mb-6">
					Send an email to all users who have opted in to email notifications.
				</p>

				<Card>
					<CardHeader
						title="Compose newsletter"
						description="HTML is supported in the body."
					/>
					<div class="mt-4 flex flex-col gap-4">
						<div>
							<label
								class="block text-xs font-medium text-[var(--fg-muted)] mb-1"
								for="nl-subject"
							>
								Subject
							</label>
							<input
								id="nl-subject"
								type="text"
								value={subject()}
								onInput={e => setSubject(e.currentTarget.value)}
								placeholder="Newsletter subject..."
								class="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] placeholder:text-[var(--fg-muted)]"
							/>
						</div>
						<div>
							<label
								class="block text-xs font-medium text-[var(--fg-muted)] mb-1"
								for="nl-body"
							>
								Body (HTML)
							</label>
							<textarea
								id="nl-body"
								value={body()}
								onInput={e => setBody(e.currentTarget.value)}
								placeholder="<p>Hello!</p>"
								rows={10}
								class="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] placeholder:text-[var(--fg-muted)] font-mono resize-y"
							/>
						</div>
					</div>

					{error() && <p class="mt-3 text-xs text-red-500">{error()}</p>}

					<Show when={result()}>
						{r => (
							<div class="mt-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-xs text-green-400">
								Sent to {r().sent} / {r().total} recipients
								{r().failed > 0 ? ` (${r().failed} failed)` : ''}
							</div>
						)}
					</Show>

					<div class="mt-4 flex items-center gap-3">
						<Button
							size="sm"
							onClick={handleSend}
							disabled={loading() || !subject().trim() || !body().trim()}
						>
							{loading() ? 'Sending...' : 'Send newsletter'}
						</Button>
						<p class="text-xs text-[var(--fg-muted)]">
							Only sent to users with email notifications enabled.
						</p>
					</div>
				</Card>
			</div>
		</DashboardLayout>
	)
}
