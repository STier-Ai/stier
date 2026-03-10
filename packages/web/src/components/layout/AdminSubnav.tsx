import {A} from '@solidjs/router'

const items = [
	{href: '/dashboard/admin', label: 'Overview', exact: true},
	{href: '/dashboard/admin/users', label: 'Users'},
	{href: '/dashboard/admin/logs', label: 'Logs'},
	{href: '/dashboard/admin/tickets', label: 'Tickets'},
	{href: '/dashboard/admin/newsletter', label: 'Newsletter'},
]

export function AdminSubnav() {
	return (
		<div class="flex flex-wrap items-center gap-2">
			{items.map(item => (
				<A
					href={item.href}
					end={item.exact}
					class="rounded-lg px-3 py-1.5 text-sm border border-[var(--border)] bg-[var(--bg-card)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--primary)]/40 transition-colors"
					activeClass="bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]"
				>
					{item.label}
				</A>
			))}
		</div>
	)
}
