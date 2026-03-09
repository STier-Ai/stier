import {Navbar} from '~/components/layout/Navbar'

export default function SecurityPage() {
	return (
		<div class="min-h-screen bg-[var(--bg)]">
			<Navbar />
			<main class="mx-auto max-w-4xl px-4 py-10">
				<h1 class="text-3xl font-bold text-[var(--fg)]">Security</h1>
				<p class="mt-2 text-sm text-[var(--fg-muted)]">
					Last updated: March 9, 2026
				</p>

				<div class="mt-8 space-y-6 text-sm leading-7 text-[var(--fg-muted)]">
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							Infrastructure
						</h2>
						<p>
							stier.ai runs on Cloudflare Workers with edge-isolated execution
							and managed networking controls.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							Data Protection
						</h2>
						<p>
							Sensitive secrets are stored as environment secrets. Provider keys
							are protected using encryption mechanisms in the API layer.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							Authentication
						</h2>
						<p>
							We support JWT-based sessions and optional TOTP 2FA for accounts.
							Administrative operations require role-based authorization.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							Monitoring and Response
						</h2>
						<p>
							Operational health is monitored through status checks and usage
							logs. Security incidents are triaged and remediated with priority
							handling.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							Vulnerability Reporting
						</h2>
						<p>
							To report security vulnerabilities, contact{' '}
							<a
								class="text-[var(--primary)] hover:underline"
								href="mailto:security@stier.ai"
							>
								security@stier.ai
							</a>{' '}
							with reproduction details.
						</p>
					</section>
				</div>
			</main>
		</div>
	)
}
