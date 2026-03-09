import {Navbar} from '~/components/layout/Navbar'
import {createSignal, For, Show} from 'solid-js'
import {Button} from '~/components/ui/Button'

// ─── Plan data ────────────────────────────────────────────────────────────────

const plans = [
	{
		id: 'free',
		name: 'Free',
		badge: null,
		monthlyPrice: 0,
		yearlyPrice: 0,
		desc: 'Everything you need to get started with AI routing.',
		cta: 'Get started free',
		ctaHref: '/auth/register',
		ctaVariant: 'outline' as const,
		features: [
			'1 000 requests / day',
			'3 provider connections',
			'1 API key',
			'AI Gateway routing',
			'Basic usage dashboard',
			'Community support',
		],
		notIncluded: [
			'Custom models',
			'Request logs & replay',
			'Priority routing',
			'Email support',
		],
	},
	{
		id: 'pro',
		name: 'Pro',
		badge: 'Most popular',
		monthlyPrice: 9,
		yearlyPrice: 7,
		desc: 'For developers and indie hackers who need more scale.',
		cta: 'Start Pro trial',
		ctaHref: '/auth/register?plan=pro',
		ctaVariant: 'primary' as const,
		features: [
			'100 000 requests / day',
			'Unlimited provider connections',
			'10 API keys',
			'AI Gateway routing',
			'Advanced usage analytics',
			'Request logs & replay',
			'Priority routing',
			'Custom model aliases',
			'Email support',
		],
		notIncluded: ['SSO / SAML', 'Audit logs', 'Custom SLA'],
	},
	{
		id: 'team',
		name: 'Team',
		badge: null,
		monthlyPrice: 29,
		yearlyPrice: 23,
		desc: 'Unlimited scale and team collaboration for growing teams.',
		cta: 'Start Team trial',
		ctaHref: '/auth/register?plan=team',
		ctaVariant: 'outline' as const,
		features: [
			'Unlimited requests',
			'Unlimited provider connections',
			'Unlimited API keys',
			'AI Gateway routing',
			'Advanced usage analytics',
			'Request logs & replay',
			'Priority routing',
			'Custom model aliases',
			'Workers AI models',
			'SSO / SAML',
			'Audit logs',
			'Priority support + SLA',
		],
		notIncluded: [],
	},
]

// ─── Feature comparison table ─────────────────────────────────────────────────

const comparison = [
	{
		category: 'Requests',
		rows: [
			{
				label: 'Daily request limit',
				free: '1 000',
				pro: '100 000',
				team: 'Unlimited',
			},
			{
				label: 'Concurrent connections',
				free: '5',
				pro: '50',
				team: 'Unlimited',
			},
		],
	},
	{
		category: 'API Keys & Providers',
		rows: [
			{label: 'API keys', free: '1', pro: '10', team: 'Unlimited'},
			{
				label: 'Provider connections',
				free: '3',
				pro: 'Unlimited',
				team: 'Unlimited',
			},
			{label: 'Custom model aliases', free: false, pro: true, team: true},
			{label: 'Workers AI models', free: false, pro: false, team: true},
		],
	},
	{
		category: 'Observability',
		rows: [
			{label: 'Basic usage dashboard', free: true, pro: true, team: true},
			{label: 'Advanced analytics', free: false, pro: true, team: true},
			{label: 'Request logs & replay', free: false, pro: true, team: true},
			{label: 'Audit logs', free: false, pro: false, team: true},
		],
	},
	{
		category: 'Platform',
		rows: [
			{label: 'AI Gateway routing', free: true, pro: true, team: true},
			{label: 'Priority routing', free: false, pro: true, team: true},
			{label: 'SSO / SAML', free: false, pro: false, team: true},
		],
	},
	{
		category: 'Support',
		rows: [
			{label: 'Community support', free: true, pro: true, team: true},
			{label: 'Email support', free: false, pro: true, team: true},
			{label: 'Priority support + SLA', free: false, pro: false, team: true},
		],
	},
]

// ─── FAQ ──────────────────────────────────────────────────────────────────────

const faqs = [
	{
		q: 'Do I need a credit card to start?',
		a: 'No. The Free plan requires no credit card. You only enter billing details when upgrading to Pro or Team.',
	},
	{
		q: 'What counts as a "request"?',
		a: 'Each call to /v1/chat/completions, /v1/completions, or any other proxied endpoint counts as one request, regardless of the model or provider.',
	},
	{
		q: 'Can I bring my own OpenAI or Gemini key?',
		a: "Yes \u2014 that's the whole point. You add your provider API keys in the dashboard. stier.ai routes through them using your credentials; we never consume your quota.",
	},
	{
		q: 'What happens if I exceed the daily limit?',
		a: 'Requests beyond the daily limit return a 429 response. Your usage resets at UTC midnight. Upgrade anytime to increase your limit.',
	},
	{
		q: 'Can I cancel anytime?',
		a: 'Absolutely. Downgrade or cancel from your dashboard settings at any time. Pro and Team are billed monthly (or yearly if you choose the discount).',
	},
	{
		q: 'Is this production-ready?',
		a: 'stier.ai is in open beta. The Free and Pro tiers are stable and suitable for production workloads. We provide an SLA on the Team plan.',
	},
]

// ─── Components ───────────────────────────────────────────────────────────────

function CheckIcon() {
	return (
		<svg
			class="size-4 text-[var(--primary)] shrink-0"
			fill="none"
			stroke="currentColor"
			viewBox="0 0 24 24"
		>
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2.5"
				d="M5 13l4 4L19 7"
			/>
		</svg>
	)
}

function CrossIcon() {
	return (
		<svg
			class="size-4 text-[var(--fg-muted)] opacity-40 shrink-0"
			fill="none"
			stroke="currentColor"
			viewBox="0 0 24 24"
		>
			<path
				stroke-linecap="round"
				stroke-linejoin="round"
				stroke-width="2"
				d="M6 18L18 6M6 6l12 12"
			/>
		</svg>
	)
}

function CellCheck(props: {value: boolean | string}) {
	return (
		<Show
			when={typeof props.value === 'string'}
			fallback={<>{props.value ? <CheckIcon /> : <CrossIcon />}</>}
		>
			<span class="text-sm text-[var(--fg)]">{props.value as string}</span>
		</Show>
	)
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Pricing() {
	const [annual, setAnnual] = createSignal(false)
	const [openFaq, setOpenFaq] = createSignal<number | null>(null)

	const toggleFaq = (i: number) => setOpenFaq(prev => (prev === i ? null : i))

	return (
		<div class="min-h-screen bg-[var(--bg)]">
			<Navbar />

			{/* Hero */}
			<section class="mx-auto max-w-3xl px-4 pt-16 pb-12 text-center">
				<span class="inline-block mb-4 rounded-full bg-[var(--primary)]/10 px-4 py-1 text-sm font-medium text-[var(--primary)]">
					Simple, transparent pricing
				</span>
				<h1 class="text-3xl sm:text-5xl font-bold text-[var(--fg)] leading-tight mb-4">
					Scale with confidence
				</h1>
				<p class="text-lg text-[var(--fg-muted)] max-w-xl mx-auto mb-8">
					Start free. Upgrade when you're ready. No hidden fees.
				</p>

				{/* Billing toggle */}
				<div class="inline-flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-1">
					<button
						class={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${!annual() ? 'bg-[var(--primary)] text-[var(--primary-fg)]' : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'}`}
						onClick={() => setAnnual(false)}
					>
						Monthly
					</button>
					<button
						class={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${annual() ? 'bg-[var(--primary)] text-[var(--primary-fg)]' : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'}`}
						onClick={() => setAnnual(true)}
					>
						Annual
						<span class="ml-1.5 rounded-full bg-green-500/15 px-1.5 py-0.5 text-xs text-green-500 font-semibold">
							−20%
						</span>
					</button>
				</div>
			</section>

			{/* Plan cards */}
			<section class="mx-auto max-w-6xl px-4 pb-16">
				<div class="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
					<For each={plans}>
						{plan => {
							const isPro = plan.id === 'pro'
							const price = () =>
								annual() ? plan.yearlyPrice : plan.monthlyPrice

							return (
								<div
									class={`relative rounded-2xl border p-6 flex flex-col gap-5 ${
										isPro
											? 'border-[var(--primary)] shadow-lg shadow-[var(--primary)]/10 bg-[var(--bg-card)]'
											: 'border-[var(--border)] bg-[var(--bg-card)]'
									}`}
								>
									{/* Popular badge */}
									<Show when={plan.badge}>
										<div class="absolute -top-3 left-1/2 -translate-x-1/2">
											<span class="inline-block rounded-full bg-[var(--primary)] px-3 py-0.5 text-xs font-semibold text-[var(--primary-fg)]">
												{plan.badge}
											</span>
										</div>
									</Show>

									{/* Header */}
									<div>
										<h2 class="text-xl font-bold text-[var(--fg)] mb-1">
											{plan.name}
										</h2>
										<p class="text-sm text-[var(--fg-muted)]">{plan.desc}</p>
									</div>

									{/* Price */}
									<div class="flex items-end gap-1">
										<span class="text-4xl font-extrabold text-[var(--fg)]">
											${price()}
										</span>
										<span class="text-sm text-[var(--fg-muted)] mb-1.5">
											/ month
										</span>
									</div>
									<Show when={annual() && plan.yearlyPrice > 0}>
										<p class="-mt-4 text-xs text-green-500">
											Billed annually · save $
											{(plan.monthlyPrice - plan.yearlyPrice) * 12}/yr
										</p>
									</Show>

									{/* CTA */}
									<a href={plan.ctaHref} class="block">
										<Button
											variant={plan.ctaVariant}
											class={`w-full ${isPro ? '' : ''}`}
										>
											{plan.cta}
										</Button>
									</a>

									{/* Features */}
									<ul class="flex flex-col gap-2.5">
										<For each={plan.features}>
											{feat => (
												<li class="flex items-center gap-2.5">
													<CheckIcon />
													<span class="text-sm text-[var(--fg)]">{feat}</span>
												</li>
											)}
										</For>
										<For each={plan.notIncluded}>
											{feat => (
												<li class="flex items-center gap-2.5">
													<CrossIcon />
													<span class="text-sm text-[var(--fg-muted)] line-through decoration-[var(--fg-muted)]/30">
														{feat}
													</span>
												</li>
											)}
										</For>
									</ul>
								</div>
							)
						}}
					</For>
				</div>
			</section>

			{/* Enterprise callout */}
			<section class="mx-auto max-w-6xl px-4 pb-20">
				<div class="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
					<div>
						<h3 class="text-lg font-bold text-[var(--fg)] mb-1">
							Enterprise — custom scale
						</h3>
						<p class="text-sm text-[var(--fg-muted)] max-w-md">
							Need millions of requests, dedicated infrastructure, or a custom
							contract? Let's talk.
						</p>
					</div>
					<a href="mailto:hello@stier.ai" class="shrink-0">
						<Button variant="outline" size="lg">
							Contact us
						</Button>
					</a>
				</div>
			</section>

			{/* Comparison table */}
			<section class="mx-auto max-w-6xl px-4 pb-24">
				<h2 class="text-2xl sm:text-3xl font-bold text-[var(--fg)] text-center mb-10">
					Full feature comparison
				</h2>

				<div class="overflow-x-auto rounded-xl border border-[var(--border)]">
					<table class="w-full min-w-[540px] border-collapse">
						<thead>
							<tr class="border-b border-[var(--border)] bg-[var(--bg-card)]">
								<th class="text-left px-5 py-3 text-sm font-semibold text-[var(--fg-muted)] w-1/2">
									Feature
								</th>
								<th class="px-4 py-3 text-center text-sm font-semibold text-[var(--fg)]">
									Free
								</th>
								<th class="px-4 py-3 text-center text-sm font-semibold text-[var(--primary)]">
									Pro
								</th>
								<th class="px-4 py-3 text-center text-sm font-semibold text-[var(--fg)]">
									Team
								</th>
							</tr>
						</thead>
						<tbody class="bg-[var(--bg-card)]">
							<For each={comparison}>
								{section => (
									<>
										<tr class="border-t border-[var(--border)] bg-[var(--bg)]/50">
											<td
												colspan="4"
												class="px-5 py-2 text-xs font-bold uppercase tracking-wider text-[var(--fg-muted)]"
											>
												{section.category}
											</td>
										</tr>
										<For each={section.rows}>
											{row => (
												<tr class="border-t border-[var(--border)]/50 hover:bg-[var(--bg)]/30 transition-colors">
													<td class="px-5 py-3 text-sm text-[var(--fg)]">
														{row.label}
													</td>
													<td class="px-4 py-3 text-center flex-none">
														<div class="flex justify-center">
															<CellCheck value={row.free} />
														</div>
													</td>
													<td class="px-4 py-3 text-center">
														<div class="flex justify-center">
															<CellCheck value={row.pro} />
														</div>
													</td>
													<td class="px-4 py-3 text-center">
														<div class="flex justify-center">
															<CellCheck value={row.team} />
														</div>
													</td>
												</tr>
											)}
										</For>
									</>
								)}
							</For>
						</tbody>
					</table>
				</div>
			</section>

			{/* FAQ */}
			<section class="mx-auto max-w-3xl px-4 pb-24">
				<h2 class="text-2xl sm:text-3xl font-bold text-[var(--fg)] text-center mb-10">
					Frequently asked questions
				</h2>

				<div class="flex flex-col gap-2">
					<For each={faqs}>
						{(faq, i) => {
							const isOpen = () => openFaq() === i()
							return (
								<div class="rounded-xl border border-[var(--border)] bg-[var(--bg-card)] overflow-hidden">
									<button
										class="w-full flex items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-[var(--fg)] hover:bg-[var(--bg)]/50 transition-colors"
										onClick={() => toggleFaq(i())}
										aria-expanded={isOpen()}
									>
										<span>{faq.q}</span>
										<svg
											class={`size-4 text-[var(--fg-muted)] shrink-0 transition-transform ${isOpen() ? 'rotate-180' : ''}`}
											fill="none"
											stroke="currentColor"
											viewBox="0 0 24 24"
										>
											<path
												stroke-linecap="round"
												stroke-linejoin="round"
												stroke-width="2"
												d="M19 9l-7 7-7-7"
											/>
										</svg>
									</button>
									<Show when={isOpen()}>
										<div class="px-5 pb-4 text-sm text-[var(--fg-muted)] leading-relaxed border-t border-[var(--border)]/50">
											<p class="pt-3">{faq.a}</p>
										</div>
									</Show>
								</div>
							)
						}}
					</For>
				</div>
			</section>

			{/* Bottom CTA */}
			<section class="mx-auto max-w-3xl px-4 pb-24 text-center">
				<div class="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-6 py-12">
					<h2 class="text-2xl sm:text-3xl font-bold text-[var(--fg)] mb-3">
						Ready to simplify your LLM stack?
					</h2>
					<p class="text-[var(--fg-muted)] mb-8 max-w-md mx-auto">
						Sign up in 30 seconds. No credit card needed. Routes through your
						own provider keys immediately.
					</p>
					<div class="flex flex-col sm:flex-row items-center justify-center gap-3">
						<a href="/auth/register" class="w-full sm:w-auto">
							<Button size="lg" class="w-full">
								Get started free
							</Button>
						</a>
						<a href="/dashboard" class="w-full sm:w-auto">
							<Button size="lg" variant="outline" class="w-full">
								View dashboard
							</Button>
						</a>
					</div>
				</div>
			</section>

			{/* Footer */}
			<footer class="border-t border-[var(--border)] py-8 text-center text-sm text-[var(--fg-muted)]">
				<p>
					stier.ai — Built on Cloudflare Workers ·{' '}
					<a
						href="https://github.com/stier-ai/stier-ai"
						class="text-[var(--primary)] hover:underline"
					>
						GitHub
					</a>
					{' · '}
					<a href="/terms" class="text-[var(--primary)] hover:underline">
						Terms
					</a>
					{' · '}
					<a href="/privacy" class="text-[var(--primary)] hover:underline">
						Privacy
					</a>
					{' · '}
					<a href="/security" class="text-[var(--primary)] hover:underline">
						Security
					</a>
					{' · '}
					<a href="/status" class="text-[var(--primary)] hover:underline">
						Status
					</a>
				</p>
			</footer>
		</div>
	)
}
