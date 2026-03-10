import {createResource, createSignal, For, Show, onMount} from 'solid-js'
import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {providers, type ProviderEntry} from '~/lib/api'
import {Button} from '~/components/ui/Button'
import {Input} from '~/components/ui/Input'
import {Card} from '~/components/ui/Card'

const PROVIDERS = [
	{id: 'openai', name: 'OpenAI', icon: '🤖', placeholder: 'sk-...'},
	{id: 'gemini', name: 'Google Gemini', icon: '💎', placeholder: 'AIza...'},
	{id: 'anthropic', name: 'Anthropic', icon: '🧠', placeholder: 'sk-ant-...'},
	{id: 'openrouter', name: 'OpenRouter', icon: '🔄', placeholder: 'sk-or-...'},
	{id: 'groq', name: 'Groq', icon: '⚡', placeholder: 'gsk_...'},
	{
		id: 'mistral',
		name: 'Mistral AI',
		icon: '🌬️',
		placeholder: 'your-mistral-key',
	},
	{id: 'cohere', name: 'Cohere', icon: '🔵', placeholder: 'your-cohere-key'},
	{id: 'perplexity', name: 'Perplexity', icon: '🔍', placeholder: 'pplx-...'},
	{
		id: 'together',
		name: 'Together AI',
		icon: '🤝',
		placeholder: 'your-together-key',
	},
	{id: 'xai', name: 'xAI (Grok)', icon: '🚀', placeholder: 'xai-...'},
	{id: 'deepseek', name: 'DeepSeek', icon: '🐋', placeholder: 'sk-...'},
	{id: 'fireworks', name: 'Fireworks AI', icon: '🎆', placeholder: 'fw-...'},
	{
		id: 'azure-openai',
		name: 'Azure OpenAI',
		icon: '☁️',
		placeholder: 'your-azure-key',
	},
	{
		id: 'kivest',
		name: 'Kivest AI',
		icon: '🆓',
		placeholder: 'sk-... (Get free at ai.ezif.in)',
	},
	{
		id: 'opencode',
		name: 'OpenCode (OpenAI-compatible)',
		icon: '🧩',
		placeholder: 'sk-... (Get free at api.opencode.ai)',
	},
]

type KeyHealth = 'checking' | 'valid' | 'invalid' | null

export default function Providers() {
	const [configured, {refetch}] = createResource(() => providers.list())
	const [adding, setAdding] = createSignal<string | null>(null)
	const [apiKey, setApiKey] = createSignal('')
	const [saving, setSaving] = createSignal(false)
	const [error, setError] = createSignal('')
	const [health, setHealth] = createSignal<Record<string, KeyHealth>>({})
	const [healthMsg, setHealthMsg] = createSignal<Record<string, string>>({})

	const isConfigured = (id: string) =>
		configured()?.providers?.some((p: ProviderEntry) => p.provider === id) ??
		false

	async function testKey(providerId: string) {
		setHealth(h => ({...h, [providerId]: 'checking'}))
		setHealthMsg(m => {
			const copy = {...m}
			delete copy[providerId]
			return copy
		})
		try {
			const result = await providers.test(providerId)
			setHealth(h => ({...h, [providerId]: result.valid ? 'valid' : 'invalid'}))
			if (!result.valid) {
				setHealthMsg(m => ({
					...m,
					[providerId]: result.message ?? 'Key invalid or unreachable',
				}))
			}
		} catch {
			setHealth(h => ({...h, [providerId]: null}))
		}
	}

	// Auto-test configured providers on load (parallel, validatable providers only)
	const VALIDATABLE = new Set(['openai', 'gemini', 'anthropic', 'openrouter'])

	onMount(() => {
		// Wait for resource to settle then auto-test
		const tryTest = () => {
			const list = configured()
			if (!list) return
			const toTest = (list.providers ?? [])
				.map((p: ProviderEntry) => p.provider)
				.filter((id: string) => VALIDATABLE.has(id))
			void Promise.all(toTest.map((id: string) => testKey(id)))
		}

		// Poll until resource is loaded
		const timer = setInterval(() => {
			if (!configured.loading) {
				clearInterval(timer)
				tryTest()
			}
		}, 100)
	})

	function healthBadge(id: string) {
		const h = health()[id]
		if (!isConfigured(id)) return null
		if (h === 'checking')
			return <span class="text-xs text-[var(--fg-muted)]">⏳ Checking…</span>
		if (h === 'valid')
			return <span class="text-xs text-emerald-500">✅ Valid</span>
		if (h === 'invalid')
			return <span class="text-xs text-red-400">⚠️ Invalid</span>
		return <span class="text-xs text-[var(--fg-muted)]">Configured</span>
	}

	async function save(providerId: string) {
		setSaving(true)
		setError('')
		try {
			await providers.save(providerId, apiKey())
			setAdding(null)
			setApiKey('')
			refetch()
			// Re-test after saving a new key
			if (VALIDATABLE.has(providerId)) {
				void testKey(providerId)
			}
		} catch (e: unknown) {
			setError(e instanceof Error ? e.message : 'Failed to save key')
		} finally {
			setSaving(false)
		}
	}

	return (
		<DashboardLayout>
			<div class="max-w-3xl">
				<h1 class="text-2xl font-bold text-[var(--fg)] mb-1">Provider Keys</h1>
				<p class="text-sm text-[var(--fg-muted)] mb-6">
					Configure API keys for your LLM providers. Keys are encrypted at rest.
				</p>

				{/* Workers AI — always available, no key needed */}
				<div class="mb-6">
					<p class="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)] mb-3">
						Always Available
					</p>
					<Card class="border-[var(--primary)]/30 bg-[var(--primary)]/5">
						<div class="flex items-center justify-between gap-3">
							<div class="flex items-center gap-3">
								<span class="text-2xl">☁️</span>
								<div>
									<p class="font-medium text-[var(--fg)]">Workers AI</p>
									<p class="text-xs text-[var(--fg-muted)] mt-0.5">
										Free · No key required · 100 requests/day
									</p>
								</div>
							</div>
							<div class="flex items-center gap-2">
								<span class="text-xs text-emerald-500 font-medium">
									✅ Active
								</span>
								<a href="/dashboard/free-models">
									<Button size="sm" variant="outline">
										View models
									</Button>
								</a>
							</div>
						</div>
					</Card>
				</div>

				<p class="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)] mb-3">
					BYOK Providers
				</p>
				<div class="flex flex-col gap-4">
					<For each={PROVIDERS}>
						{p => (
							<Card>
								<div class="flex items-start sm:items-center justify-between gap-3">
									<div class="flex items-center gap-3">
										<span class="text-2xl">{p.icon}</span>
										<div>
											<p class="font-medium text-[var(--fg)]">{p.name}</p>
											<p class="text-xs text-[var(--fg-muted)]">
												{healthBadge(p.id)}
											</p>
										</div>
									</div>
									<div class="flex flex-wrap gap-2 shrink-0">
										{isConfigured(p.id) ? (
											<>
												<Button
													size="sm"
													variant="ghost"
													onClick={() => void testKey(p.id)}
													disabled={health()[p.id] === 'checking'}
												>
													Test
												</Button>
												<Button
													size="sm"
													variant="ghost"
													class="text-red-500"
													onClick={() => {
														void providers.delete(p.id).then(() => {
															setHealth(h => {
																const copy = {...h}
																delete copy[p.id]
																return copy
															})
															refetch()
														})
													}}
												>
													Remove
												</Button>
											</>
										) : null}
										<Button
											size="sm"
											variant={isConfigured(p.id) ? 'outline' : 'primary'}
											onClick={() => setAdding(adding() === p.id ? null : p.id)}
										>
											{isConfigured(p.id) ? 'Update key' : 'Add key'}
										</Button>
									</div>
								</div>

								<Show when={health()[p.id] === 'invalid'}>
									<div class="mt-2 text-xs text-red-400 bg-red-500/10 rounded px-3 py-2">
										{healthMsg()[p.id] ??
											'This key is invalid or expired. Please update it.'}
									</div>
								</Show>

								<Show when={adding() === p.id}>
									<div class="mt-4 flex flex-col sm:flex-row gap-2">
										<Input
											placeholder={p.placeholder}
											value={apiKey()}
											onInput={e => setApiKey(e.currentTarget.value)}
											type="password"
											class="flex-1"
										/>
										<Button
											size="sm"
											loading={saving()}
											onClick={() => save(p.id)}
										>
											Save
										</Button>
									</div>
									{error() && (
										<p class="mt-2 text-xs text-red-500">{error()}</p>
									)}
								</Show>
							</Card>
						)}
					</For>
				</div>
			</div>
		</DashboardLayout>
	)
}
