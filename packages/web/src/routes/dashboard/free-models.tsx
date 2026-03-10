import {
	createMemo,
	createResource,
	ErrorBoundary,
	For,
	Show,
	Suspense,
} from 'solid-js'
import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {Card, CardHeader} from '~/components/ui/Card'
import {usage, getToken} from '~/lib/api'

const FREE_MODELS = [
	{
		id: 'workers-ai/@cf/meta/llama-3.1-8b-instruct',
		name: 'Llama 3.1 8B Instruct',
		provider: 'Meta',
		description: 'Fast, capable 8B instruction-tuned model for general use.',
		contextWindow: 128_000,
		badge: 'Fast',
	},
	{
		id: 'workers-ai/@cf/meta/llama-3.3-70b-instruct-fp8-fast',
		name: 'Llama 3.3 70B (FP8 Fast)',
		provider: 'Meta',
		description:
			'High-quality 70B model quantized for speed. Best for complex tasks.',
		contextWindow: 128_000,
		badge: 'Powerful',
	},
	{
		id: 'workers-ai/@cf/google/gemma-3-12b-it',
		name: 'Gemma 3 12B IT',
		provider: 'Google',
		description: "Google's efficient Gemma 3 model, instruction-tuned.",
		contextWindow: 8_192,
		badge: 'Balanced',
	},
	{
		id: 'workers-ai/@cf/mistral/mistral-7b-instruct-v0.2',
		name: 'Mistral 7B Instruct v0.2',
		provider: 'Mistral AI',
		description: 'Compact and capable 7B instruction model.',
		contextWindow: 32_768,
		badge: 'Efficient',
	},
	{
		id: 'workers-ai/@cf/qwen/qwen2.5-coder-32b-instruct',
		name: 'Qwen 2.5 Coder 32B',
		provider: 'Alibaba',
		description: 'State-of-the-art 32B model specialized for code generation.',
		contextWindow: 32_768,
		badge: 'Code',
	},
]

const BADGE_COLORS: Record<string, string> = {
	Fast: 'bg-green-500/10 text-green-400 border border-green-500/20',
	Powerful: 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
	Balanced: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
	Efficient: 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20',
	Code: 'bg-orange-500/10 text-orange-400 border border-orange-500/20',
}

function formatCtx(tokens: number) {
	if (tokens >= 1000) return `${(tokens / 1000).toFixed(0)}K ctx`
	return `${tokens} ctx`
}

function QuotaCard() {
	const [freeUsage] = createResource(() => usage.free())

	const usedPct = () => {
		const u = freeUsage()
		if (!u) return 0
		return Math.min(100, Math.round((u.used / u.limit) * 100))
	}

	const resetsIn = () => {
		const u = freeUsage()
		if (!u) return ''
		const ms = new Date(u.resetsAt).getTime() - Date.now()
		const h = Math.floor(ms / 3_600_000)
		const m = Math.floor((ms % 3_600_000) / 60_000)
		if (h > 0) return `Resets in ${h}h ${m}m`
		return `Resets in ${m}m`
	}

	const isAuth = () => !!getToken()

	return (
		<Card class="mb-8">
			<div class="flex items-start justify-between gap-4 mb-3">
				<div>
					<p class="text-sm font-medium text-[var(--fg)]">Daily quota</p>
					<p class="text-xs text-[var(--fg-muted)] mt-0.5">
						Shared across all Workers AI models
					</p>
				</div>
				<Show when={isAuth() && freeUsage()}>
					<span class="text-xs text-[var(--fg-muted)]">{resetsIn()}</span>
				</Show>
			</div>

			<Show
				when={isAuth()}
				fallback={
					<div class="p-3 bg-[var(--bg)] border border-[var(--border)] rounded-lg text-center">
						<p class="text-xs text-[var(--fg-muted)]">
							<a
								href="/auth/login"
								class="text-[var(--primary)] font-medium hover:underline"
							>
								Log in
							</a>{' '}
							to track your personal daily quota.
						</p>
					</div>
				}
			>
				<ErrorBoundary
					fallback={
						<p class="text-xs text-[var(--fg-muted)]">
							Quota information unavailable
						</p>
					}
				>
					<Suspense
						fallback={
							<div class="h-3 bg-[var(--bg)] rounded-full animate-pulse" />
						}
					>
						<Show
							when={!freeUsage.loading}
							fallback={
								<div class="h-3 bg-[var(--bg)] rounded-full animate-pulse" />
							}
						>
							<div class="h-3 bg-[var(--bg)] rounded-full overflow-hidden">
								<div
									class="h-full bg-[var(--primary)] rounded-full transition-all duration-500"
									style={{width: `${usedPct()}%`}}
								/>
							</div>
							<div class="flex justify-between mt-2 text-xs">
								<span class="text-[var(--fg-muted)]">
									{freeUsage()?.used ?? 0} / {freeUsage()?.limit ?? 100}{' '}
									requests used
								</span>
								<span class="font-medium text-[var(--primary)]">
									{(freeUsage()?.limit ?? 100) - (freeUsage()?.used ?? 0)}{' '}
									remaining
								</span>
							</div>
						</Show>
					</Suspense>
				</ErrorBoundary>
			</Show>
		</Card>
	)
}

export default function FreeModels() {
	const markdownDoc = createMemo(() => {
		const models = FREE_MODELS.map(
			m => `- **${m.name}** (${m.provider}) — \`${m.id}\``,
		).join('\n')
		return `# S-Tier Free Models\n\nPlatform-provided free routing is powered by Cloudflare Workers AI.\n\n## Base URL\nhttps://stier-gateway.stier-ai.workers.dev/v1\n\n## How to call\n\`\`\`python\nfrom openai import OpenAI\nclient = OpenAI(\n    base_url="https://stier-gateway.stier-ai.workers.dev/v1",\n    api_key="sk-stier-...",\n)\nresp = client.chat.completions.create(\n    model="${FREE_MODELS[0]?.id ?? ''}",\n    messages=[{"role": "user", "content": "Hello!"}],\n)\nprint(resp.choices[0].message.content)\n\`\`\`\n\n## Models\n${models}\n\nDaily free quota resets automatically.`
	})

	const copyMarkdown = async () => {
		if (typeof navigator === 'undefined' || !navigator.clipboard) return
		try {
			await navigator.clipboard.writeText(markdownDoc())
		} catch (err) {
			console.error(err)
		}
	}

	return (
		<DashboardLayout>
			<div class="max-w-4xl">
				<div class="flex items-center justify-between gap-3 flex-wrap mb-1">
					<div>
						<h1 class="text-2xl font-bold text-[var(--fg)]">
							S-Tier Free Models
						</h1>
						<p class="text-sm text-[var(--fg-muted)]">
							Platform-provided Workers AI access; no extra provider keys
							needed.
						</p>
					</div>
					<button
						type="button"
						onClick={copyMarkdown}
						class="px-3 py-2 text-xs font-semibold rounded bg-[var(--primary)] text-white hover:opacity-90 transition"
					>
						Export docs (Markdown)
					</button>
				</div>
				<p class="text-sm text-[var(--fg-muted)] mb-6">
					Bring-your-own keys unlock full model access; this page covers the
					platform free tier only.
				</p>

				{/* Quota card — isolated in its own component with ErrorBoundary */}
				<QuotaCard />

				{/* How to use */}
				<Card class="mb-8">
					<CardHeader
						title="How to use"
						description="Use your stier API key with any OpenAI-compatible client."
					/>
					<div class="mt-3 space-y-2 text-sm text-[var(--fg-muted)]">
						<p>
							Set{' '}
							<code class="px-1.5 py-0.5 rounded bg-[var(--bg)] text-[var(--fg)] font-mono text-xs">
								base_url
							</code>{' '}
							to{' '}
							<code class="px-1.5 py-0.5 rounded bg-[var(--bg)] text-[var(--fg)] font-mono text-xs">
								https://stier-gateway.stier-ai.workers.dev/v1
							</code>{' '}
							and use your{' '}
							<code class="px-1.5 py-0.5 rounded bg-[var(--bg)] text-[var(--fg)] font-mono text-xs">
								sk-stier-*
							</code>{' '}
							key. Then pass the model ID exactly as shown below.
						</p>
						<pre class="text-xs bg-[var(--bg)] rounded-lg p-3 overflow-x-auto text-[var(--fg)] font-mono leading-relaxed">
							{`from openai import OpenAI

client = OpenAI(
    base_url="https://stier-gateway.stier-ai.workers.dev/v1",
    api_key="sk-stier-...",
)

response = client.chat.completions.create(
    model="workers-ai/@cf/meta/llama-3.1-8b-instruct",
    messages=[{"role": "user", "content": "Hello!"}],
)`}
						</pre>
					</div>
				</Card>

				{/* Model grid — static, always renders */}
				<h2 class="text-lg font-semibold text-[var(--fg)] mb-4">
					Available models ({FREE_MODELS.length})
				</h2>
				<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<For each={FREE_MODELS}>
						{model => (
							<Card>
								<div class="flex items-start justify-between gap-2 mb-2">
									<p class="text-sm font-semibold text-[var(--fg)]">
										{model.name}
									</p>
									<span
										class={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full ${BADGE_COLORS[model.badge] ?? ''}`}
									>
										{model.badge}
									</span>
								</div>
								<p class="text-xs text-[var(--fg-muted)] mb-3">
									{model.description}
								</p>
								<div class="flex items-center justify-between">
									<span class="text-[10px] text-[var(--fg-muted)] bg-[var(--bg)] rounded px-1.5 py-0.5 font-mono">
										{formatCtx(model.contextWindow)}
									</span>
									<span class="text-[10px] text-[var(--fg-muted)]">
										by {model.provider}
									</span>
								</div>
								<div class="mt-3 pt-3 border-t border-[var(--border)]">
									<code class="text-[10px] font-mono text-[var(--fg-muted)] break-all select-all">
										{model.id}
									</code>
								</div>
							</Card>
						)}
					</For>
				</div>
			</div>
		</DashboardLayout>
	)
}
