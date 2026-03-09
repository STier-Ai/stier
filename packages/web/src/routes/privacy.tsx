import {Navbar} from '~/components/layout/Navbar'

export default function PrivacyPage() {
	return (
		<div class="min-h-screen bg-[var(--bg)]">
			<Navbar />
			<main class="mx-auto max-w-4xl px-4 py-10">
				<h1 class="text-3xl font-bold text-[var(--fg)]">Privacy Policy</h1>
				<p class="mt-2 text-sm text-[var(--fg-muted)]">
					Last updated: March 9, 2026
				</p>

				<div class="mt-8 space-y-6 text-sm leading-7 text-[var(--fg-muted)]">
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							1. Data We Collect
						</h2>
						<p>
							We collect account data (email, authentication details), provider
							connection metadata, usage metrics, and support ticket content.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							2. How We Use Data
						</h2>
						<p>
							Data is used to provide and secure the service, prevent abuse,
							process billing, and support customer requests. We do not sell
							personal data.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							3. Data Retention
						</h2>
						<p>
							We retain data only as long as needed for service operation, legal
							obligations, and security auditing. You may request account
							deletion subject to legal constraints.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">4. Security</h2>
						<p>
							We apply encryption, access controls, and operational safeguards
							to protect data. No system is perfectly secure; users should also
							maintain strong credentials.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">
							5. Your Rights
						</h2>
						<p>
							Depending on your jurisdiction, you may request access,
							correction, or deletion of personal data. Contact us for privacy
							requests.
						</p>
					</section>
					<section>
						<h2 class="text-lg font-semibold text-[var(--fg)]">6. Contact</h2>
						<p>
							Privacy inquiries:{' '}
							<a
								class="text-[var(--primary)] hover:underline"
								href="mailto:privacy@stier.ai"
							>
								privacy@stier.ai
							</a>
						</p>
					</section>
				</div>
			</main>
		</div>
	)
}
