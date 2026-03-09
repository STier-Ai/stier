import {Navbar} from '~/components/layout/Navbar'

const STATUS_URL =
	import.meta.env.VITE_STATUS_URL ?? 'https://status.stier-ai.workers.dev'

export default function StatusPageEmbed() {
	return (
		<div class="min-h-screen bg-[var(--bg)]">
			<Navbar />
			<section class="mx-auto max-w-7xl px-4 pt-8 pb-4">
				<h1 class="text-3xl font-bold text-[var(--fg)]">System Status</h1>
				<p class="mt-2 text-sm text-[var(--fg-muted)]">
					Live status and incident history from the status worker.
				</p>
			</section>
			<section class="mx-auto max-w-7xl px-4 pb-10">
				<div class="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden">
					<iframe
						src={STATUS_URL}
						title="Stier AI status page"
						class="w-full min-h-[80vh] border-0 bg-transparent"
					/>
				</div>
			</section>
		</div>
	)
}
