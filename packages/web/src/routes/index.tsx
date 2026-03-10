import {Navbar} from '~/components/layout/Navbar'
import {Button} from '~/components/ui/Button'
import {Card} from '~/components/ui/Card'

const features = [
	{
		icon: '🔑',
		title: 'Replace 10 keys with 1',
		desc: 'Bring your own OpenAI, Gemini, Anthropic, Groq, DeepSeek keys. One S-Tier key routes to all of them.',
	},
	{
		icon: '🌐',
		title: 'OpenAI-compatible',
		desc: 'Drop-in replacement for the OpenAI SDK. Change the base URL — nothing else.',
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
		icon: '🔒',
		title: 'Your keys, encrypted',
		desc: 'Provider keys are AES-GCM encrypted at rest. S-Tier never sees your traffic.',
	},
	{
		icon: '🆓',
		title: 'Free Workers AI tier',
		desc: '100 requests/day on Cloudflare Workers AI — no key, no credit card required.',
	},
]

const steps = [
	{n: '1', title: 'Sign up free', desc: 'Create an account in seconds.'},
	{
		n: '2',
		title: 'Add your keys',
		desc: 'Paste in your OpenAI, Gemini, or any other provider key.',
	},
	{
		n: '3',
		title: 'Get your S-Tier key',
		desc: 'One sk-stier-… key replaces all of them.',
	},
	{
		n: '4',
		title: 'Point and ship',
		desc: 'Update your base URL — everything else stays the same.',
	},
]

export default function Home() {
	return (
		<div class="min-h-screen bg-[var(--bg)]">
			<Navbar />

			{/* Hero */}
			<section class="mx-auto max-w-4xl px-4 py-16 sm:py-24 text-center">
				<span class="inline-block mb-4 rounded-full bg-[var(--primary)]/10 px-4 py-1 text-sm font-medium text-[var(--primary)]">
					BYOK API Gateway · Open Beta
				</span>
				<h1 class="text-3xl sm:text-5xl font-bold text-[var(--fg)] leading-tight mb-6">
					Replace 10 API keys
					<br />
					<span class="text-[var(--primary)]">with 1</span>
				</h1>
				<p class="text-lg sm:text-xl text-[var(--fg-muted)] max-w-2xl mx-auto mb-10">
					Bring your own OpenAI, Gemini, Anthropic, Groq, DeepSeek keys. S-Tier
					gives you a single OpenAI-compatible endpoint that routes to all of
					them — like Cloudflare AI Gateway, but with key management built in.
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
					<p class="text-xs text-[var(--fg-muted)] mb-3 font-sans">
						Before — juggling 3 SDKs:
					</p>
					<pre class="text-[var(--fg-muted)] line-through opacity-50 mb-4">{`const openai = new OpenAI({ apiKey: process.env.OPENAI_KEY })
const gemini = new GoogleGenAI({ apiKey: process.env.GEMINI_KEY })
// ...and 8 more`}</pre>
					<p class="text-xs text-[var(--fg-muted)] mb-3 font-sans">
						After — one S-Tier key:
					</p>
					<pre class="text-green-400">{`const openai = new OpenAI({
  baseURL: "https://gateway.stier.ai/v1",
  apiKey: "sk-stier-...",
})

// Route to any provider with model: "provider/model"
await openai.chat.completions.create({
  model: "gemini/gemini-2.0-flash",   // → your Gemini key
  model: "openai/gpt-4o",             // → your OpenAI key
  model: "workers-ai/@cf/meta/llama-3.1-8b-instruct", // → free
})`}</pre>
				</div>
			</section>

			{/* How it works */}
			<section class="mx-auto max-w-4xl px-4 pb-20">
				<h2 class="text-center text-3xl font-bold text-[var(--fg)] mb-12">
					Set up in 2 minutes
				</h2>
				<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
					{steps.map(s => (
						<div class="flex flex-col items-center text-center gap-3">
							<div class="w-10 h-10 rounded-full bg-[var(--primary)]/10 flex items-center justify-center text-[var(--primary)] font-bold text-lg">
								{s.n}
							</div>
							<h3 class="font-semibold text-[var(--fg)]">{s.title}</h3>
							<p class="text-sm text-[var(--fg-muted)]">{s.desc}</p>
						</div>
					))}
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
							<p class="text-sm text-[var(--fg-muted)]">
								{f.desc.replace(/stier/g, 'S-Tier')}
							</p>
						</Card>
					))}
				</div>
			</section>

			{/* Footer */}
			<footer class="border-t border-[var(--border)] py-8 text-center text-sm text-[var(--fg-muted)]">
				<p>
					S-Tier AI — Built on Cloudflare Workers ·{' '}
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
