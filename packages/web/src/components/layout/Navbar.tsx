import {toggleTheme, theme} from '~/lib/theme'
import {Button} from '~/components/ui/Button'

export function Navbar() {
	return (
		<header class="h-14 border-b border-[var(--border)] bg-[var(--bg-card)]/80 backdrop-blur-sm sticky top-0 z-50">
			<div class="mx-auto max-w-7xl h-full px-4 flex items-center justify-between">
				<a href="/" class="flex items-center gap-2 font-bold text-[var(--fg)]">
					<span class="text-xl text-[var(--primary)]">⚡</span>
					<span>stier.ai</span>
				</a>
				<nav class="hidden md:flex items-center gap-6 text-sm text-[var(--fg-muted)]">
					<a href="/dashboard" class="hover:text-[var(--fg)] transition-colors">
						Dashboard
					</a>
					<a href="/docs" class="hover:text-[var(--fg)] transition-colors">
						Docs
					</a>
				</nav>
				<div class="flex items-center gap-2">
					<Button
						variant="ghost"
						size="sm"
						onClick={toggleTheme}
						aria-label="Toggle theme"
					>
						{theme() === 'dark' ? '☀️' : '🌙'}
					</Button>
					<a href="/auth/login">
						<Button variant="outline" size="sm">
							Sign in
						</Button>
					</a>
					<a href="/auth/register">
						<Button size="sm">Get started</Button>
					</a>
				</div>
			</div>
		</header>
	)
}
