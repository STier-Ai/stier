import {Button} from '~/components/ui/Button'
import {Input} from '~/components/ui/Input'
import {useNavigate} from '@solidjs/router'
import {createSignal, Show} from 'solid-js'
import {Card} from '~/components/ui/Card'
import {auth} from '~/lib/api'

function GitHubIcon() {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" class="w-5 h-5 shrink-0">
			<path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
		</svg>
	)
}

export default function Login() {
	const navigate = useNavigate()
	const [form, setForm] = createSignal({email: '', password: ''})
	const [error, setError] = createSignal('')
	const [loading, setLoading] = createSignal(false)

	// 2FA step state
	const [tempToken, setTempToken] = createSignal('')
	const [totpCode, setTotpCode] = createSignal('')

	async function handleSubmit(e: Event) {
		e.preventDefault()
		setLoading(true)
		setError('')
		try {
			const result = await auth.login(form())
			if (result.requires2fa) {
				setTempToken(result.tempToken)
			} else {
				navigate('/dashboard')
			}
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : 'Login failed')
		} finally {
			setLoading(false)
		}
	}

	async function handleTotp(e: Event) {
		e.preventDefault()
		setLoading(true)
		setError('')
		try {
			await auth.login2fa({tempToken: tempToken(), code: totpCode()})
			navigate('/dashboard')
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : 'Invalid code')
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
						Sign in to your account
					</p>
				</div>

				<Card>
					<Show
						when={tempToken()}
						fallback={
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
										label="Password"
										type="password"
										placeholder="••••••••"
										value={form().password}
										onInput={e =>
											setForm(f => ({...f, password: e.currentTarget.value}))
										}
										required
									/>

									{error() && <p class="text-sm text-red-500">{error()}</p>}

									<Button type="submit" loading={loading()} class="w-full mt-1">
										Sign in
									</Button>
								</form>
							</div>
						}
					>
						{/* 2FA challenge step */}
						<div class="flex flex-col gap-4">
							<div class="flex items-center gap-3 mb-1">
								<div class="size-9 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0">
									<svg
										class="size-5"
										fill="none"
										stroke="currentColor"
										stroke-width="2"
										viewBox="0 0 24 24"
									>
										<path
											stroke-linecap="round"
											stroke-linejoin="round"
											d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
										/>
									</svg>
								</div>
								<div>
									<p class="font-medium text-[var(--fg)] text-sm">
										Two-factor authentication
									</p>
									<p class="text-xs text-[var(--fg-muted)]">
										Enter the 6-digit code from your authenticator app
									</p>
								</div>
							</div>
							<form onSubmit={handleTotp} class="flex flex-col gap-4">
								<Input
									label="Verification code"
									type="text"
									inputmode="numeric"
									pattern="[0-9]*"
									maxlength="6"
									value={totpCode()}
									onInput={e => setTotpCode(e.currentTarget.value)}
									autocomplete="one-time-code"
									autofocus
								/>

								{error() && <p class="text-sm text-red-500">{error()}</p>}

								<Button type="submit" loading={loading()} class="w-full">
									Verify
								</Button>
								<button
									type="button"
									class="text-sm text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors"
									onClick={() => {
										setTempToken('')
										setTotpCode('')
										setError('')
									}}
								>
									← Back to login
								</button>
							</form>
						</div>
					</Show>
				</Card>

				<Show when={!tempToken()}>
					<p class="mt-4 text-center text-sm text-[var(--fg-muted)]">
						Don't have an account?{' '}
						<a
							href="/auth/register"
							class="text-[var(--primary)] hover:underline"
						>
							Get started free
						</a>
					</p>
				</Show>
			</div>
		</div>
	)
}
