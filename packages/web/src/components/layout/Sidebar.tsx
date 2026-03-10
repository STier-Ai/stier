import {createMemo, For, Show} from 'solid-js'
import {A} from '@solidjs/router'
import {auth} from '~/lib/api'

interface SidebarProps {
	onClose?: () => void
}

type NavItem = {href: string; label: string; exact?: boolean}

const navItems: NavItem[] = [
	{href: '/dashboard', label: '🏠 Overview', exact: true},
	{href: '/dashboard/free-models', label: '🆓 Free Models'},
	{href: '/dashboard/providers', label: '🔑 Providers'},
	{href: '/dashboard/usage', label: '📊 Usage'},
	{href: '/dashboard/support', label: '🎫 Support'},
	{href: '/playground', label: '🧪 Playground'},
	{href: '/dashboard/referrals', label: '🎁 Referrals'},
	{href: '/dashboard/profile', label: '👤 Profile'},
]

const adminItems: NavItem[] = [
	{href: '/dashboard/admin', label: '🛡️ Admin', exact: true},
	{href: '/dashboard/admin/users', label: '👥 Users'},
	{href: '/dashboard/admin/logs', label: '📋 Logs'},
	{href: '/dashboard/admin/tickets', label: '🎫 Tickets'},
]

const moderatorItems: NavItem[] = [
	{href: '/dashboard/admin/tickets', label: '🎫 Tickets'},
]

function getRole(): string | null {
	try {
		const token = localStorage.getItem('stier:token')
		if (!token) return null
		const part = token.split('.')[1]
		if (!part) return null
		const payload = JSON.parse(atob(part))
		return (payload as {role?: string}).role ?? null
	} catch {
		return null
	}
}

export function Sidebar(props: SidebarProps) {
	const role = createMemo(() => getRole())
	const isAdmin = createMemo(() => role() === 'admin')
	const isStaff = createMemo(() => {
		const currentRole = role()
		return currentRole === 'admin' || currentRole === 'moderator'
	})

	return (
		<aside class="w-56 min-h-screen border-r border-[var(--border)] bg-[var(--bg-card)] flex flex-col">
			<div class="px-4 h-14 flex items-center justify-between border-b border-[var(--border)]">
				<a href="/" class="flex items-center gap-2 font-bold text-[var(--fg)]">
					<span class="text-xl text-[var(--primary)]">⚡</span>
					<span>stier.ai</span>
				</a>
				<Show when={props.onClose}>
					<button
						class="flex items-center justify-center w-7 h-7 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors"
						onClick={() => props.onClose?.()}
						aria-label="Close navigation"
					>
						<svg
							class="size-4"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M6 18L18 6M6 6l12 12"
							/>
						</svg>
					</button>
				</Show>
			</div>
			<nav class="flex-1 p-3 flex flex-col gap-1">
				<For each={navItems}>
					{item => (
						<A
							href={item.href}
							end={item.exact}
							class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)] transition-colors"
							activeClass="bg-[var(--primary)]/10 text-[var(--primary)] font-medium"
							onClick={props.onClose}
						>
							{item.label}
						</A>
					)}
				</For>
				<Show when={isStaff()}>
					<div class="mt-2 pt-2 border-t border-[var(--border)]">
						<p class="px-3 py-1 text-xs font-semibold text-[var(--fg-muted)] uppercase tracking-wider">
							Staff
						</p>
						<For each={isAdmin() ? adminItems : moderatorItems}>
							{item => (
								<A
									href={item.href}
									end={item.exact}
									class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)] transition-colors"
									activeClass="bg-[var(--primary)]/10 text-[var(--primary)] font-medium"
									onClick={props.onClose}
								>
									{item.label}
								</A>
							)}
						</For>
					</div>
				</Show>
			</nav>
			<div class="p-3 border-t border-[var(--border)]">
				<button
					class="w-full text-left px-3 py-2 text-sm text-red-500 rounded-lg hover:bg-[var(--bg)] transition-colors"
					onClick={() => auth.logout().then(() => (location.href = '/'))}
				>
					Sign out
				</button>
			</div>
		</aside>
	)
}
