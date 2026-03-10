import {createResource, createSignal, ErrorBoundary, For, Show} from 'solid-js'
import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {tickets, type TicketSummary} from '~/lib/api'

export default function SupportPage() {
	const [subject, setSubject] = createSignal('')
	const [category, setCategory] = createSignal('general')
	const [message, setMessage] = createSignal('')
	const [attachments, setAttachments] = createSignal('')
	const [selectedTicketId, setSelectedTicketId] = createSignal<string | null>(
		null,
	)
	const [replyMessage, setReplyMessage] = createSignal('')
	const [busy, setBusy] = createSignal(false)
	const [notice, setNotice] = createSignal<string | null>(null)

	const [list, {refetch: refetchList}] = createResource(() =>
		tickets.listMine(),
	)
	const [detail, {refetch: refetchDetail}] = createResource(
		() => selectedTicketId(),
		id => (id ? tickets.getMine(id) : null),
	)

	async function submitTicket() {
		setNotice(null)
		if (!subject().trim() || !message().trim()) {
			setNotice('Subject and message are required.')
			return
		}
		setBusy(true)
		try {
			const attachmentList = attachments()
				.split('\n')
				.map(item => item.trim())
				.filter(Boolean)
			const created = await tickets.create({
				subject: subject().trim(),
				category: category().trim() || 'general',
				message: message().trim(),
				attachments: attachmentList,
			})
			setSubject('')
			setCategory('general')
			setMessage('')
			setAttachments('')
			setSelectedTicketId(created.id)
			setNotice('Ticket submitted successfully.')
			await refetchList()
			await refetchDetail()
		} catch (error) {
			setNotice(
				error instanceof Error ? error.message : 'Failed to submit ticket.',
			)
		} finally {
			setBusy(false)
		}
	}

	async function submitReply() {
		const id = selectedTicketId()
		if (!id || !replyMessage().trim()) {
			return
		}
		setBusy(true)
		setNotice(null)
		try {
			await tickets.replyMine(id, replyMessage().trim())
			setReplyMessage('')
			setNotice('Reply sent.')
			await refetchDetail()
			await refetchList()
		} catch (error) {
			setNotice(
				error instanceof Error ? error.message : 'Failed to send reply.',
			)
		} finally {
			setBusy(false)
		}
	}

	return (
		<DashboardLayout>
			<div class="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
				<section class="lg:col-span-1 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-5">
					<h1 class="text-xl font-bold text-[var(--fg)]">Support Ticket</h1>
					<p class="mt-1 text-sm text-[var(--fg-muted)]">
						Create a ticket and track responses from our team.
					</p>
					<div class="mt-4 space-y-3">
						<input
							class="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
							placeholder="Subject"
							value={subject()}
							onInput={event => setSubject(event.currentTarget.value)}
						/>
						<select
							class="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm"
							value={category()}
							onChange={event => setCategory(event.currentTarget.value)}
						>
							<option value="general">General</option>
							<option value="billing">Billing</option>
							<option value="bug">Bug</option>
							<option value="feature">Feature request</option>
							<option value="provider-request">Provider request</option>
						</select>
						<textarea
							class="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm min-h-32"
							placeholder="Describe your issue"
							value={message()}
							onInput={event => setMessage(event.currentTarget.value)}
						/>
						<div class="rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg-muted)] space-y-2">
							<p class="font-medium text-[var(--fg)]">Request a new provider</p>
							<p>
								Share which OpenAI-compatible or Workers AI model you need and
								any base URL or docs link.
							</p>
							<button
								type="button"
								class="rounded-md border border-[var(--border)] bg-[var(--bg-card)] px-2 py-1 text-[var(--fg)] text-xs font-medium hover:bg-[var(--bg)]"
								onClick={() => {
									setCategory('provider-request')
									if (!subject()) setSubject('Provider request')
									if (!message()) {
										setMessage(
											'Please add Kivest/OpenCode-like provider:\nBase URL: \nModels needed: \nNotes: ',
										)
									}
								}}
							>
								Use provider-request template
							</button>
						</div>
						<textarea
							class="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs min-h-20"
							placeholder="Attachment URLs (one per line)"
							value={attachments()}
							onInput={event => setAttachments(event.currentTarget.value)}
						/>
						<button
							class="w-full rounded-lg bg-[var(--primary)] text-[var(--primary-fg)] px-3 py-2 text-sm font-medium"
							onClick={() => void submitTicket()}
							disabled={busy()}
						>
							{busy() ? 'Submitting…' : 'Submit Ticket'}
						</button>
						<Show when={notice()}>
							<p class="text-sm text-[var(--fg-muted)]">{notice()}</p>
						</Show>
					</div>
				</section>

				<section class="lg:col-span-2 space-y-4">
					<div class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl">
						<div class="px-4 py-3 border-b border-[var(--border)]">
							<h2 class="font-semibold text-[var(--fg)]">My Tickets</h2>
						</div>
						<div class="max-h-72 overflow-y-auto">
							<ErrorBoundary
								fallback={err => (
									<p class="px-4 py-6 text-sm text-red-500">
										{err instanceof Error
											? err.message
											: 'Failed to load tickets.'}
									</p>
								)}
							>
								<For each={(list()?.tickets ?? []) as TicketSummary[]}>
									{ticket => (
										<button
											class="w-full text-left px-4 py-3 border-b border-[var(--border)] hover:bg-[var(--bg)] transition-colors"
											onClick={() => setSelectedTicketId(ticket.id)}
										>
											<div class="flex items-center justify-between">
												<p class="font-medium text-[var(--fg)]">
													{ticket.subject}
												</p>
												<span class="text-xs text-[var(--fg-muted)] uppercase">
													{ticket.status}
												</span>
											</div>
											<p class="text-xs text-[var(--fg-muted)] mt-1">
												{ticket.category} ·{' '}
												{new Date(ticket.updatedAt).toLocaleString()}
											</p>
										</button>
									)}
								</For>
								<Show
									when={!list.loading && (list()?.tickets.length ?? 0) === 0}
								>
									<p class="px-4 py-6 text-sm text-[var(--fg-muted)]">
										No tickets yet.
									</p>
								</Show>
							</ErrorBoundary>
						</div>
					</div>

					<div class="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl">
						<div class="px-4 py-3 border-b border-[var(--border)]">
							<h2 class="font-semibold text-[var(--fg)]">Conversation</h2>
						</div>
						<ErrorBoundary
							fallback={err => (
								<p class="px-4 py-6 text-sm text-red-500">
									{err instanceof Error
										? err.message
										: 'Failed to load thread.'}
								</p>
							)}
						>
							<Show
								when={!detail.loading}
								fallback={
									<p class="px-4 py-6 text-sm text-[var(--fg-muted)]">
										Loading…
									</p>
								}
							>
								<Show
									when={detail()}
									fallback={
										<p class="px-4 py-6 text-sm text-[var(--fg-muted)]">
											Select a ticket to view the thread.
										</p>
									}
								>
									{data => (
										<div class="p-4 space-y-4">
											<div>
												<p class="font-medium text-[var(--fg)]">
													{data().ticket.subject}
												</p>
												<p class="text-xs text-[var(--fg-muted)] mt-1">
													Status: {data().ticket.status}
												</p>
											</div>
											<div class="space-y-2 max-h-72 overflow-y-auto">
												<For each={data().replies}>
													{reply => (
														<div class="rounded-lg border border-[var(--border)] p-3">
															<p class="text-xs text-[var(--fg-muted)]">
																{reply.authorRole} ·{' '}
																{new Date(reply.createdAt).toLocaleString()}
															</p>
															<p class="text-sm text-[var(--fg)] mt-1 whitespace-pre-wrap">
																{reply.message}
															</p>
														</div>
													)}
												</For>
											</div>
											<Show when={data().ticket.status !== 'closed'}>
												<div class="space-y-2">
													<textarea
														class="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm min-h-24"
														placeholder="Write a reply"
														value={replyMessage()}
														onInput={event =>
															setReplyMessage(event.currentTarget.value)
														}
													/>
													<button
														class="rounded-lg bg-[var(--primary)] text-[var(--primary-fg)] px-3 py-2 text-sm font-medium"
														onClick={() => void submitReply()}
														disabled={busy()}
													>
														Send Reply
													</button>
												</div>
											</Show>
										</div>
									)}
								</Show>
							</Show>
						</ErrorBoundary>
					</div>
				</section>
			</div>
		</DashboardLayout>
	)
}
