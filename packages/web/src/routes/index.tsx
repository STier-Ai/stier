import {Navbar} from '~/components/layout/Navbar'
import {Button} from '~/components/ui/Button'
import {Card} from '~/components/ui/Card'

const features = [
	{
		icon: '🌐',
		title: 'Multi-Provider',
		desc: 'Connect OpenAI, Gemini, Anthropic, and more through one endpoint.',
	},
	{
		icon: '🔑',
		title: 'One API Key',
		desc: 'Single stier API key works across all your configured providers.',
	},
	{
		icon: '🛡️',
		title: 'AI Gateway',
		desc: 'All traffic flows through Cloudflare AI Gateway — caching, logging, rate limits.',
	},
	{
		icon: '⚡',
		title: 'Edge Native',
		desc: 'Zero cold-starts on Cloudflare Workers. Sub-100ms globally.',
	},
	{
		icon: '📊',
		title: 'Usage Insights',
		desc: 'Track tokens, costs, and latency per model and provider.',
	},
	{
		icon: '🆓',
		title: 'Free Tier',
		desc: 'Generous free usage. No credit card required to get started.',
	},
]

export default function Home() {
	return (
		<div class="min-h-screen bg-[var(--bg)]">
			<Navbar />

			{/* Hero */}
			<section class="mx-auto max-w-4xl px-4 py-16 sm:py-24 text-center">
				<span class="inline-block mb-4 rounded-full bg-[var(--primary)]/10 px-4 py-1 text-sm font-medium text-[var(--primary)]">
					Now in open beta
				</span>
				<h1 class="text-3xl sm:text-5xl font-bold text-[var(--fg)] leading-tight mb-6">
					One gateway for
					<br />
					<span class="text-[var(--primary)]">all your LLMs</span>
				</h1>
				<p class="text-lg sm:text-xl text-[var(--fg-muted)] max-w-xl mx-auto mb-10">
					Add your OpenAI, Gemini, and Anthropic keys once. Get a single
					endpoint and API key that routes to all of them — for free.
				</p>
				<div class="flex flex-col sm:flex-row items-center justify-center gap-3 px-4 sm:px-0">
					<a href="/auth/register" class="w-full sm:w-auto">
						<Button size="lg" class="w-full">
							Get started free
						</Button>
					</a>
					<a href="/docs" class="w-full sm:w-auto">
						<Button size="lg" variant="outline" class="w-full">
							View docs
						</Button>
					</a>
				</div>

				{/* Code snippet */}
				<div class="mt-14 text-left bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-4 sm:p-6 font-mono text-xs sm:text-sm overflow-x-auto">
					<pre class="text-[var(--fg-muted)]">{`curl https://gateway.stier.ai/v1/chat/completions \\
  -H "Authorization: Bearer sk-stier-..." \\
  -d '{"model":"openai/gpt-4o","messages":[{"role":"user","content":"Hi"}]}'`}</pre>
				</div>
			</section>

			{/* Features */}
			<section class="mx-auto max-w-6xl px-4 pb-24">
				<h2 class="text-center text-3xl font-bold text-[var(--fg)] mb-12">
					Everything you need
				</h2>
				<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
					{features.map(f => (
						<Card>
							<div class="text-3xl mb-3">{f.icon}</div>
							<h3 class="text-lg font-semibold text-[var(--fg)] mb-1">
								{f.title}
							</h3>
							<p class="text-sm text-[var(--fg-muted)]">{f.desc}</p>
						</Card>
					))}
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
