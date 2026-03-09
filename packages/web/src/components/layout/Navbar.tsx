import {toggleTheme, theme} from '~/lib/theme'
import {Button} from '~/components/ui/Button'
import {createSignal, Show} from 'solid-js'

function MenuIcon() {
	return (
		<svg class="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M4 6h16M4 12h16M4 18h16"
			/>
		</svg>
	)
}

function CloseIcon() {
	return (
		<svg class="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M6 18L18 6M6 6l12 12"
			/>
		</svg>
	)
}

export function Navbar() {
	const [menuOpen, setMenuOpen] = createSignal(false)

	return (
		<header class="border-b border-[var(--border)] bg-[var(--bg-card)]/80 backdrop-blur-sm sticky top-0 z-50">
			<div class="mx-auto max-w-7xl h-14 px-4 flex items-center justify-between">
				{/* Brand */}
				<a href="/" class="flex items-center gap-2 font-bold text-[var(--fg)]">
					<span class="text-xl text-[var(--primary)]">⚡</span>
					<span>stier.ai</span>
				</a>

				{/* Desktop nav */}
				<nav class="hidden md:flex items-center gap-6 text-sm text-[var(--fg-muted)]">
					<a href="/dashboard" class="hover:text-[var(--fg)] transition-colors">
						Dashboard
					</a>
					<a href="/pricing" class="hover:text-[var(--fg)] transition-colors">
						Pricing
					</a>
					<a href="/docs" class="hover:text-[var(--fg)] transition-colors">
						Docs
					</a>
					<a href="/status" class="hover:text-[var(--fg)] transition-colors">
						Status
					</a>
					<a
						href="/dashboard/support"
						class="hover:text-[var(--fg)] transition-colors"
					>
						Support
					</a>
				</nav>

				{/* Right side */}
				<div class="flex items-center gap-2">
					<Button
						variant="ghost"
						size="sm"
						onClick={toggleTheme}
						aria-label="Toggle theme"
					>
						{theme() === 'dark' ? '☀️' : '🌙'}
					</Button>

					{/* Desktop auth buttons */}
					<div class="hidden md:flex items-center gap-2">
						<a href="/auth/login">
							<Button variant="outline" size="sm">
								Sign in
							</Button>
						</a>
						<a href="/auth/register">
							<Button size="sm">Get started</Button>
						</a>
					</div>

					{/* Mobile hamburger */}
					<button
						class="md:hidden flex items-center justify-center w-9 h-9 rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--bg)] transition-colors"
						onClick={() => setMenuOpen(o => !o)}
						aria-label="Toggle menu"
						aria-expanded={menuOpen()}
					>
						<Show when={menuOpen()} fallback={<MenuIcon />}>
							<CloseIcon />
						</Show>
					</button>
				</div>
			</div>

			{/* Mobile menu dropdown */}
			<Show when={menuOpen()}>
				<nav class="md:hidden border-t border-[var(--border)] bg-[var(--bg-card)] px-4 py-3 flex flex-col gap-1">
					<a
						href="/dashboard"
						class="block rounded-lg px-3 py-2.5 text-sm text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)] transition-colors"
						onClick={() => setMenuOpen(false)}
					>
						Dashboard
					</a>
					<a
						href="/pricing"
						class="block rounded-lg px-3 py-2.5 text-sm text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)] transition-colors"
						onClick={() => setMenuOpen(false)}
					>
						Pricing
					</a>
					<a
						href="/docs"
						class="block rounded-lg px-3 py-2.5 text-sm text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)] transition-colors"
						onClick={() => setMenuOpen(false)}
					>
						Docs
					</a>
					<a
						href="/status"
						class="block rounded-lg px-3 py-2.5 text-sm text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)] transition-colors"
						onClick={() => setMenuOpen(false)}
					>
						Status
					</a>
					<a
						href="/dashboard/support"
						class="block rounded-lg px-3 py-2.5 text-sm text-[var(--fg-muted)] hover:bg-[var(--bg)] hover:text-[var(--fg)] transition-colors"
						onClick={() => setMenuOpen(false)}
					>
						Support
					</a>
					<div class="mt-1 pt-2 border-t border-[var(--border)] flex flex-col gap-2">
						<a href="/auth/login" onClick={() => setMenuOpen(false)}>
							<Button variant="outline" size="sm" class="w-full">
								Sign in
							</Button>
						</a>
						<a href="/auth/register" onClick={() => setMenuOpen(false)}>
							<Button size="sm" class="w-full">
								Get started free
							</Button>
						</a>
					</div>
				</nav>
			</Show>
		</header>
	)
}
