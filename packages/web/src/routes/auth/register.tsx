import {useNavigate, useSearchParams} from '@solidjs/router'
import {Button} from '~/components/ui/Button'
import {Input} from '~/components/ui/Input'
import {createSignal, Show} from 'solid-js'
import {Card} from '~/components/ui/Card'
import {auth} from '~/lib/api'

declare global {
	interface Window {
		turnstile: {render: (el: string | HTMLElement, opts: object) => string}
	}
}

function GitHubIcon() {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" class="w-5 h-5 shrink-0">
			<path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
		</svg>
	)
}

export default function Register() {
	const navigate = useNavigate()
	const [params] = useSearchParams()
	const refCode = () => params.ref as string | undefined
	const [form, setForm] = createSignal({email: '', username: '', password: ''})
	const [error, setError] = createSignal('')
	const [loading, setLoading] = createSignal(false)

	async function handleSubmit(e: Event) {
		e.preventDefault()
		setLoading(true)
		setError('')
		try {
			const token =
				(
					document.querySelector(
						'[name="cf-turnstile-response"]',
					) as HTMLInputElement
				)?.value ?? ''
			await auth.register({...form(), token, referralCode: refCode()})
			navigate('/dashboard')
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : 'Registration failed')
		} finally {
			setLoading(false)
		}
	}

	return (
		<div class="min-h-screen bg-[var(--bg)] flex items-center justify-center p-4">
			<div class="w-full max-w-sm">
				<div class="mb-8 text-center">
					<a href="/" class="text-2xl font-bold text-[var(--fg)]">
						<span class="text-[var(--primary)]">⚡</span> stier.ai
					</a>
					<p class="mt-2 text-sm text-[var(--fg-muted)]">
						Create your free account
					</p>
				</div>

				<Card>
					<div class="flex flex-col gap-4">
						{/* GitHub OAuth */}
						<button
							type="button"
							onClick={() => auth.loginWithGitHub()}
							class="flex items-center justify-center gap-2.5 w-full px-4 py-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] text-sm font-medium hover:bg-[var(--surface-raised)] transition-colors"
						>
							<GitHubIcon />
							Continue with GitHub
						</button>

						{/* Divider */}
						<div class="flex items-center gap-3">
							<div class="flex-1 h-px bg-[var(--border)]" />
							<span class="text-xs text-[var(--fg-muted)]">or</span>
							<div class="flex-1 h-px bg-[var(--border)]" />
						</div>

						<Show when={refCode()}>
							<div class="flex items-center gap-2 rounded-lg border border-[var(--primary)]/40 bg-[var(--primary)]/5 px-3 py-2">
								<span class="text-[var(--primary)] text-sm">🎁</span>
								<p class="text-xs text-[var(--fg-muted)]">
									Referred by a friend — you'll be linked automatically on
									sign-up.
								</p>
							</div>
						</Show>

						<form onSubmit={handleSubmit} class="flex flex-col gap-4">
							<Input
								label="Email"
								type="email"
								placeholder="you@example.com"
								value={form().email}
								onInput={e =>
									setForm(f => ({...f, email: e.currentTarget.value}))
								}
								required
							/>
							<Input
								label="Username"
								placeholder="yourname"
								value={form().username}
								onInput={e =>
									setForm(f => ({...f, username: e.currentTarget.value}))
								}
								required
							/>
							<Input
								label="Password"
								type="password"
								placeholder="••••••••"
								value={form().password}
								onInput={e =>
									setForm(f => ({...f, password: e.currentTarget.value}))
								}
								required
							/>

							{/* Cloudflare Turnstile */}
							<div
								class="cf-turnstile"
								data-sitekey="0x4AAAAAACoQNQmCLsnqX9t5"
								data-theme="auto"
							/>
							<script
								src="https://challenges.cloudflare.com/turnstile/v0/api.js"
								async
								defer
							/>

							{error() && <p class="text-sm text-red-500">{error()}</p>}

							<Button type="submit" loading={loading()} class="w-full mt-1">
								Create account
							</Button>
						</form>
					</div>
				</Card>

				<p class="mt-4 text-center text-sm text-[var(--fg-muted)]">
					Already have an account?{' '}
					<a href="/auth/login" class="text-[var(--primary)] hover:underline">
						Sign in
					</a>
				</p>
			</div>
		</div>
	)
}
