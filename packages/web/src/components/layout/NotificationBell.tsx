import {
	createSignal,
	createEffect,
	onCleanup,
	Show,
	For,
	onMount,
} from 'solid-js'
import {notifications, type AppNotification} from '~/lib/api'

const TYPE_COLORS = {
	info: 'text-blue-400',
	warning: 'text-yellow-400',
	success: 'text-green-400',
	error: 'text-red-400',
}

const TYPE_ICONS = {
	info: '●',
	warning: '▲',
	success: '✓',
	error: '✕',
}

export function NotificationBell() {
	const [open, setOpen] = createSignal(false)
	const [count, setCount] = createSignal(0)
	const [items, setItems] = createSignal<AppNotification[]>([])
	const [loading, setLoading] = createSignal(false)

	async function fetchCount() {
		try {
			const data = await notifications.unreadCount()
			setCount(data.count)
		} catch {
			// ignore — user may have logged out
		}
	}

	async function loadNotifications() {
		setLoading(true)
		try {
			const data = await notifications.list()
			setItems(data)
			setCount(data.filter(n => !n.read).length)
		} catch {
			// ignore
		} finally {
			setLoading(false)
		}
	}

	onMount(() => {
		fetchCount()
		const interval = setInterval(fetchCount, 60_000)
		onCleanup(() => clearInterval(interval))
	})

	createEffect(() => {
		if (open()) {
			loadNotifications()
		}
	})

	async function markRead(id: string) {
		try {
			await notifications.markRead(id)
			setItems(prev => prev.map(n => (n.id === id ? {...n, read: true} : n)))
			setCount(c => Math.max(0, c - 1))
		} catch {
			// ignore
		}
	}

	async function markAll() {
		try {
			await notifications.markAllRead()
			setItems(prev => prev.map(n => ({...n, read: true})))
			setCount(0)
		} catch {
			// ignore
		}
	}

	function handleOutsideClick(e: MouseEvent) {
		const target = e.target as Element
		if (!target.closest('[data-notification-bell]')) {
			setOpen(false)
		}
	}

	createEffect(() => {
		if (open()) {
			document.addEventListener('click', handleOutsideClick)
			onCleanup(() => document.removeEventListener('click', handleOutsideClick))
		}
	})

	return (
		<div class="relative" data-notification-bell>
			<button
				class="relative flex items-center justify-center w-9 h-9 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors"
				onClick={() => setOpen(o => !o)}
				aria-label="Notifications"
			>
				{/* Inbox/postbox icon */}
				<svg
					class="size-5"
					fill="none"
					stroke="currentColor"
					viewBox="0 0 24 24"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="M22 12h-6l-2 3H10l-2-3H2" />
					<path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
				</svg>
				<Show when={count() > 0}>
					<span class="absolute -top-0.5 -right-0.5 min-w-[1.1rem] h-[1.1rem] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-0.5">
						{count() > 99 ? '99+' : count()}
					</span>
				</Show>
			</button>

			<Show when={open()}>
				<div class="absolute right-0 top-11 w-80 max-h-96 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-card)] shadow-xl z-50 flex flex-col">
					{/* Header */}
					<div class="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
						<span class="text-sm font-semibold text-[var(--fg)]">
							Notifications
						</span>
						<Show when={count() > 0}>
							<button
								class="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors"
								onClick={markAll}
							>
								Mark all read
							</button>
						</Show>
					</div>

					{/* List */}
					<div class="overflow-y-auto flex-1">
						<Show
							when={!loading()}
							fallback={
								<div class="px-4 py-6 text-center text-sm text-[var(--fg-muted)]">
									Loading…
								</div>
							}
						>
							<Show
								when={items().length > 0}
								fallback={
									<div class="px-4 py-8 text-center text-sm text-[var(--fg-muted)]">
										No notifications
									</div>
								}
							>
								<For each={items()}>
									{item => (
										<div
											class={`px-4 py-3 border-b border-[var(--border)] last:border-0 transition-colors ${
												item.read
													? 'opacity-60'
													: 'bg-[var(--bg-card)] hover:bg-[var(--bg)]'
											}`}
										>
											<div class="flex items-start gap-2">
												<span
													class={`mt-0.5 text-sm font-bold ${TYPE_COLORS[item.type] ?? 'text-[var(--fg-muted)]'}`}
												>
													{TYPE_ICONS[item.type] ?? '●'}
												</span>
												<div class="flex-1 min-w-0">
													<p class="text-sm font-medium text-[var(--fg)] leading-snug">
														{item.title}
													</p>
													<p class="text-xs text-[var(--fg-muted)] mt-0.5 leading-snug">
														{item.body}
													</p>
												</div>
												<Show when={!item.read}>
													<button
														class="shrink-0 text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors mt-0.5"
														onClick={() => markRead(item.id)}
														aria-label="Mark as read"
													>
														<svg
															class="size-3.5"
															fill="none"
															stroke="currentColor"
															viewBox="0 0 24 24"
															stroke-width="2.5"
														>
															<path
																stroke-linecap="round"
																stroke-linejoin="round"
																d="M5 13l4 4L19 7"
															/>
														</svg>
													</button>
												</Show>
											</div>
										</div>
									)}
								</For>
							</Show>
						</Show>
					</div>
				</div>
			</Show>
		</div>
	)
}
