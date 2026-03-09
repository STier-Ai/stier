import {A} from '@solidjs/router'
import {type JSX} from 'solid-js'

const navItems = [
	{href: '/dashboard', label: '🏠 Overview', exact: true},
	{href: '/dashboard/providers', label: '🔑 Providers'},
	{href: '/dashboard/usage', label: '📊 Usage'},
	{href: '/playground', label: '🧪 Playground'},
]

export function Sidebar() {
	return (
		<aside class="w-56 min-h-screen border-r border-[var(--border)] bg-[var(--bg-card)] flex flex-col">
			<a
				href="/"
				class="px-4 h-14 flex items-center gap-2 font-bold text-[var(--fg)] border-b border-[var(--border)]"
			>
				<span class="text-xl text-[var(--primary)]">⚡</span>
				<span>stier.ai</span>
			</a>
			<nav class="flex-1 p-3 flex flex-col gap-1">
				{navItems.map(item => (
					<A
						href={item.href}
						end={item.exact}
						class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)] transition-colors"
						activeClass="bg-[var(--primary)]/10 text-[var(--primary)] font-medium"
					>
						{item.label}
					</A>
				))}
			</nav>
			<div class="p-3 border-t border-[var(--border)]">
				<button
					class="w-full text-left px-3 py-2 text-sm text-red-500 rounded-lg hover:bg-[var(--bg)] transition-colors"
					onClick={() =>
						fetch('/api/auth/logout', {method: 'POST'}).then(
							() => (location.href = '/'),
						)
					}
				>
					Sign out
				</button>
			</div>
		</aside>
	)
}
