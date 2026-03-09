import {Navbar} from '~/components/layout/Navbar'

export default function TermsPage() {
	return (
		<div class="min-h-screen bg-[var(--bg)]">
			<Navbar />
			<main class="mx-auto max-w-4xl px-4 py-10">
				<h1 class="text-3xl font-bold text-[var(--fg)]">Terms of Service</h1>
				<p class="mt-2 text-sm text-[var(--fg-muted)]">
					Last updated: March 9, 2026
				</p>

				<div class="mt-8 space-y-6 text-sm leading-7 text-[var(--fg-muted)]">
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							1. Acceptance of Terms
						</h2>
						<p>
							By using stier.ai, you agree to these Terms of Service. If you do
							not agree, you must not use the service.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							2. Service Description
						</h2>
						<p>
							stier.ai provides a hosted AI gateway, account management,
							provider key integration, and usage dashboards. Service features
							may evolve over time.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							3. Account Responsibilities
						</h2>
						<p>
							You are responsible for account security, credentials, and all
							activity under your account. You must provide accurate information
							and promptly report unauthorized use.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							4. Acceptable Use
						</h2>
						<p>
							You may not use stier.ai for illegal activity, abuse, security
							attacks, or violation of third-party rights. We may suspend access
							for policy violations.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							5. Billing and Plans
						</h2>
						<p>
							Paid plans are billed according to selected terms. Unless
							otherwise required by law, fees are non-refundable after service
							usage begins.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							6. Disclaimers and Liability
						</h2>
						<p>
							The service is provided “as is” and “as available.” To the maximum
							extent permitted by law, liability is limited to fees paid in the
							prior 12 months.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">7. Contact</h2>
						<p>
							For legal or support questions, contact{' '}
							<a
								class="text-[var(--primary)] hover:underline"
								href="mailto:hello@stier.ai"
							>
								hello@stier.ai
							</a>
							.
						</p>
					</section>
				</div>
			</main>
		</div>
	)
}
