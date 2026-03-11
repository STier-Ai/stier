import {AICopilotButton} from '~/components/ai-copilot/AICopilotButton'
import {createSignal, Show, type JSX} from 'solid-js'
import {toggleTheme, theme} from '~/lib/theme'
import {Sidebar} from './Sidebar'

interface DashboardLayoutProps {
	children: JSX.Element
}

export function DashboardLayout(props: DashboardLayoutProps) {
	const [sidebarOpen, setSidebarOpen] = createSignal(false)

	return (
		<div class="flex min-h-screen bg-[var(--bg)]">
			{/* Desktop sidebar — hidden on mobile */}
			<div class="hidden md:block shrink-0">
				<Sidebar />
			</div>

			{/* Mobile sidebar overlay */}
			<Show when={sidebarOpen()}>
				{/* Backdrop */}
				<div
					class="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
					onClick={() => setSidebarOpen(false)}
				/>
				{/* Drawer */}
				<div class="md:hidden fixed inset-y-0 left-0 z-50 w-56">
					<Sidebar onClose={() => setSidebarOpen(false)} />
				</div>
			</Show>

			{/* Main area */}
			<div class="flex-1 flex flex-col min-w-0">
				{/* Mobile top bar */}
				<header class="md:hidden h-14 flex items-center justify-between px-4 border-b border-[var(--border)] bg-[var(--bg-card)]/80 backdrop-blur-sm sticky top-0 z-30">
					<button
						class="flex items-center justify-center w-9 h-9 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors"
						onClick={() => setSidebarOpen(true)}
						aria-label="Open navigation"
					>
						<svg
							class="size-5"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M4 6h16M4 12h16M4 18h16"
							/>
						</svg>
					</button>

					<a
						href="/"
						class="flex items-center gap-2 font-bold text-[var(--fg)]"
					>
						<span class="text-[var(--primary)]">⚡</span>
						<span>S-Tier</span>
					</a>

					<button
						class="flex items-center justify-center w-9 h-9 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors"
						onClick={toggleTheme}
						aria-label="Toggle theme"
					>
						{theme() === 'dark' ? '☀️' : '🌙'}
					</button>
				</header>

				{/* Page content */}
				<main class="flex-1 p-4 md:p-8 overflow-y-auto">{props.children}</main>
			</div>

			<AICopilotButton />
		</div>
	)
}
