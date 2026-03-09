import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {createResource, createSignal, For, Show} from 'solid-js'
import {AdminSubnav} from '~/components/layout/AdminSubnav'
import {tickets, type TicketStatus} from '~/lib/api'

export default function AdminTicketsPage() {
	const [status, setStatus] = createSignal<TicketStatus | 'all'>('all')
	const [selectedId, setSelectedId] = createSignal<string | null>(null)
	const [replyMessage, setReplyMessage] = createSignal('')
	const [busy, setBusy] = createSignal(false)
	const [notice, setNotice] = createSignal<string | null>(null)

	const [list, {refetch: refetchList}] = createResource(
		() => status(),
		value =>
			tickets.listStaff({
				status: value === 'all' ? undefined : value,
				limit: 50,
			}),
	)

	const [detail, {refetch: refetchDetail}] = createResource(
		() => selectedId(),
		id => (id ? tickets.getStaff(id) : null),
	)

	async function sendReply() {
		const id = selectedId()
		if (!id || !replyMessage().trim()) return
		setBusy(true)
		setNotice(null)
		try {
			await tickets.replyStaff(id, replyMessage().trim())
			setReplyMessage('')
			setNotice('Reply posted.')
			await refetchDetail()
			await refetchList()
		} catch (error) {
			setNotice(error instanceof Error ? error.message : 'Failed to reply.')
		} finally {
			setBusy(false)
		}
	}

	async function changeStatus(next: TicketStatus) {
		const id = selectedId()
		if (!id) return
		setBusy(true)
		setNotice(null)
		try {
			await tickets.setStatus(id, next)
			setNotice(`Status changed to ${next}.`)
			await refetchDetail()
			await refetchList()
		} catch (error) {
			setNotice(
				error instanceof Error ? error.message : 'Failed to change status.',
			)
		} finally {
			setBusy(false)
		}
	}

	return (
		<DashboardLayout>
			<div class="max-w-6xl mx-auto space-y-5">
				<div class="space-y-3">
					<div>
						<h1 class="text-2xl font-bold text-[var(--fg)]">Support Tickets</h1>
						<p class="text-[var(--fg-muted)] mt-1">
							Staff queue and responses.
						</p>
					</div>
					<AdminSubnav />
				</div>

				<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
					<section class="lg:col-span-1 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl">
						<div class="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
							<h2 class="font-semibold text-[var(--fg)]">Queue</h2>
							<select
								class="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs"
								value={status()}
								onChange={event =>
									setStatus(event.currentTarget.value as TicketStatus | 'all')
								}
							>
								<option value="all">All</option>
								<option value="open">Open</option>
								<option value="in_progress">In Progress</option>
								<option value="closed">Closed</option>
							</select>
						</div>
						<div class="max-h-[70vh] overflow-y-auto">
							<For each={list()?.tickets ?? []}>
								{ticket => (
									<button
										class="w-full text-left px-4 py-3 border-b border-[var(--border)] hover:bg-[var(--bg)] transition-colors"
										onClick={() => setSelectedId(ticket.id)}
									>
										<div class="flex items-center justify-between gap-2">
											<p class="font-medium text-[var(--fg)] truncate">
												{ticket.subject}
											</p>
											<span class="text-[10px] uppercase text-[var(--fg-muted)]">
												{ticket.status}
											</span>
										</div>
										<p class="text-xs text-[var(--fg-muted)] mt-1 truncate">
											{ticket.userEmail ?? 'user'} · {ticket.category}
										</p>
									</button>
								)}
							</For>
						</div>
					</section>

					<section class="lg:col-span-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl">
						<Show
							when={detail()}
							fallback={
								<p class="p-6 text-sm text-[var(--fg-muted)]">
									Select a ticket from the queue.
								</p>
							}
						>
							{data => (
								<div class="p-5 space-y-4">
									<div class="flex items-start justify-between gap-3">
										<div>
											<h2 class="text-xl font-semibold text-[var(--fg)]">
												{data().ticket.subject}
											</h2>
											<p class="text-xs text-[var(--fg-muted)] mt-1">
												{data().ticket.userEmail ?? data().ticket.userId} ·{' '}
												{data().ticket.category}
											</p>
										</div>
										<div class="flex gap-2">
											<button
												class="text-xs rounded-md border border-[var(--border)] px-2 py-1"
												onClick={() => void changeStatus('open')}
												disabled={busy()}
											>
												Open
											</button>
											<button
												class="text-xs rounded-md border border-[var(--border)] px-2 py-1"
												onClick={() => void changeStatus('in_progress')}
												disabled={busy()}
											>
												In Progress
											</button>
											<button
												class="text-xs rounded-md border border-[var(--border)] px-2 py-1"
												onClick={() => void changeStatus('closed')}
												disabled={busy()}
											>
												Closed
											</button>
										</div>
									</div>
									<Show when={notice()}>
										<p class="text-sm text-[var(--fg-muted)]">{notice()}</p>
									</Show>
									<div class="space-y-2 max-h-[46vh] overflow-y-auto">
										<For each={data().replies}>
											{reply => (
												<div class="rounded-lg border border-[var(--border)] p-3">
													<p class="text-xs text-[var(--fg-muted)]">
														{reply.authorRole} (
														{reply.authorEmail ?? reply.authorUserId}) ·{' '}
														{new Date(reply.createdAt).toLocaleString()}
													</p>
													<p class="text-sm text-[var(--fg)] mt-1 whitespace-pre-wrap">
														{reply.message}
													</p>
												</div>
											)}
										</For>
									</div>
									<div class="space-y-2">
										<textarea
											class="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm min-h-24"
											placeholder="Write a staff reply"
											value={replyMessage()}
											onInput={event =>
												setReplyMessage(event.currentTarget.value)
											}
										/>
										<button
											class="rounded-lg bg-[var(--primary)] text-[var(--primary-fg)] px-3 py-2 text-sm font-medium"
											onClick={() => void sendReply()}
											disabled={busy()}
										>
											Send Reply
										</button>
									</div>
								</div>
							)}
						</Show>
					</section>
				</div>
			</div>
		</DashboardLayout>
	)
}
