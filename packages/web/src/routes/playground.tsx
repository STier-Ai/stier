import {createMemo, createResource, createSignal, For, onMount} from 'solid-js'
import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {Button} from '~/components/ui/Button'
import {Input} from '~/components/ui/Input'
import {Card} from '~/components/ui/Card'
import {keys} from '~/lib/api'

const GATEWAY_URL =
	import.meta.env.VITE_GATEWAY_URL ??
	'https://stier-gateway.stier-ai.workers.dev'

type ModelOption = {id: string; label: string}
type ProviderId = 'openai' | 'gemini' | 'anthropic' | 'openrouter'

const MODELS_DEV_URL = 'https://models.dev/api.json'
const MODEL_CACHE_KEY = 'stier:playground:models:v1'
const MODEL_CACHE_TTL_MS = 3 * 24 * 60 * 60 * 1000
const LIGHTWEIGHT_KEYWORDS = [
	'mini',
	'nano',
	'haiku',
	'flash',
	'lite',
	'small',
	'free',
]
const PROVIDER_ORDER: ProviderId[] = [
	'openai',
	'gemini',
	'anthropic',
	'openrouter',
]

const CURATED_MODELS: Record<ProviderId, Array<{id: string; label: string}>> = {
	openai: [
		{id: 'gpt-4o-mini', label: 'GPT-4o Mini'},
		{id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini'},
		{id: 'gpt-4.1-nano', label: 'GPT-4.1 Nano'},
	],
	gemini: [
		{id: 'gemini-2.5-flash-preview-05-20', label: 'Gemini 2.5 Flash Preview'},
		{id: 'gemini-2.5-pro-preview-06-05', label: 'Gemini 2.5 Pro Preview'},
		{id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash'},
		{id: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite'},
		{id: 'gemini-1.5-flash-8b', label: 'Gemini 1.5 Flash 8B'},
	],
	anthropic: [
		{id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku'},
		{id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5'},
	],
	openrouter: [
		{id: 'auto', label: 'OpenRouter Auto'},
		{id: 'minimax/minimax-m2.5', label: 'MiniMax M2.5'},
		{id: 'google/gemini-2.0-flash-lite-001', label: 'Gemini 2.0 Flash Lite'},
	],
}

const FALLBACK_MODELS: ModelOption[] = [
	{id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini'},
	{id: 'openai/gpt-4.1-mini', label: 'GPT-4.1 Mini'},
	{
		id: 'gemini/gemini-2.5-flash-preview-05-20',
		label: 'Gemini 2.5 Flash Preview',
	},
	{id: 'gemini/gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite'},
	{id: 'anthropic/claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku'},
	{id: 'openrouter/auto', label: 'OpenRouter Auto'},
	{id: 'openrouter/minimax/minimax-m2.5', label: 'MiniMax M2.5'},
]

type ModelsDevProvider = {
	models?: Record<string, {id?: string; name?: string}>
}

type ModelsCachePayload = {
	fetchedAt: number
	models: ModelOption[]
}

function normalizeProviderModel(provider: string, modelId: string): string {
	if (modelId.startsWith(`${provider}/`)) return modelId
	return `${provider}/${modelId}`
}

function isLightweightModel(text: string): boolean {
	const lower = text.toLowerCase()
	return LIGHTWEIGHT_KEYWORDS.some(keyword => lower.includes(keyword))
}

function dedupeModels(models: ModelOption[]): ModelOption[] {
	const seen = new Set<string>()
	return models.filter(model => {
		if (seen.has(model.id)) return false
		seen.add(model.id)
		return true
	})
}

function providerOf(modelId: string): ProviderId {
	const [provider] = modelId.split('/', 1)
	if (provider === 'gemini') return 'gemini'
	if (provider === 'anthropic') return 'anthropic'
	if (provider === 'openrouter') return 'openrouter'
	return 'openai'
}

function providerLabel(provider: ProviderId): string {
	if (provider === 'openai') return 'OpenAI'
	if (provider === 'gemini') return 'Gemini'
	if (provider === 'anthropic') return 'Anthropic'
	return 'OpenRouter'
}

function sortModelsByProvider(models: ModelOption[]): ModelOption[] {
	return [...models].sort((a, b) => {
		const aProvider = providerOf(a.id)
		const bProvider = providerOf(b.id)
		const providerDelta =
			PROVIDER_ORDER.indexOf(aProvider) - PROVIDER_ORDER.indexOf(bProvider)
		if (providerDelta !== 0) return providerDelta
		return a.label.localeCompare(b.label)
	})
}

function readModelCache(): ModelOption[] | null {
	try {
		const raw = localStorage.getItem(MODEL_CACHE_KEY)
		if (!raw) return null
		const parsed = JSON.parse(raw) as ModelsCachePayload
		if (!parsed || !Array.isArray(parsed.models)) return null
		const isFresh = Date.now() - parsed.fetchedAt < MODEL_CACHE_TTL_MS
		return isFresh ? parsed.models : null
	} catch {
		return null
	}
}

function writeModelCache(models: ModelOption[]): void {
	try {
		const payload: ModelsCachePayload = {fetchedAt: Date.now(), models}
		localStorage.setItem(MODEL_CACHE_KEY, JSON.stringify(payload))
	} catch {
		/* non-fatal cache write */
	}
}

async function fetchLightweightModels(): Promise<ModelOption[]> {
	const res = await fetch(MODELS_DEV_URL)
	if (!res.ok) {
		throw new Error(`Model catalog fetch failed (${res.status})`)
	}

	const payload = (await res.json()) as Record<string, ModelsDevProvider>
	const providers = ['openai', 'gemini', 'anthropic', 'openrouter']
	const result: ModelOption[] = []
	for (const providerId of PROVIDER_ORDER) {
		for (const model of CURATED_MODELS[providerId]) {
			result.push({
				id: normalizeProviderModel(providerId, model.id),
				label: model.label,
			})
		}
	}

	for (const providerId of providers) {
		const provider = payload[providerId]
		if (!provider?.models) continue

		for (const [rawId, model] of Object.entries(provider.models)) {
			const modelId = model.id ?? rawId
			const fullId = normalizeProviderModel(providerId, modelId)
			const label = model.name?.trim() || fullId
			if (!isLightweightModel(`${fullId} ${label}`)) continue
			result.push({id: fullId, label})
		}
	}

	return sortModelsByProvider(dedupeModels(result)).slice(0, 36)
}

type Message = {role: 'user' | 'assistant'; content: string}

const LS_KEY = 'stier:saved-key'

const PROVIDER_DISPLAY: Record<string, string> = {
	openai: 'OpenAI',
	gemini: 'Gemini',
	anthropic: 'Anthropic',
	openrouter: 'OpenRouter',
	groq: 'Groq',
	mistral: 'Mistral',
	workers_ai: 'Workers AI',
}

function providerDisplay(raw: string | undefined): string | null {
	if (!raw) return null
	return PROVIDER_DISPLAY[raw.toLowerCase()] ?? raw
}

function formatGatewayError(message: string, _selectedModel: string): string {
	const lower = message.toLowerCase()

	if (lower.includes('no api key configured for provider')) {
		return 'No provider API key is configured for this model. Add it in Dashboard > Providers.'
	}

	if (lower.includes('provider api key rejected')) {
		const match = message.match(/Provider API key rejected for (\w[\w-]*)\./)
		const name = providerDisplay(match?.[1])
		return name
			? `Your ${name} API key was rejected. Update it in Dashboard → Providers.`
			: 'Provider API key rejected. Update the matching provider key in Dashboard → Providers.'
	}

	if (lower.includes('insufficient credits')) {
		const match = message.match(/your (\w[\w-]*) account/)
		const name = providerDisplay(match?.[1])
		return name
			? `Insufficient credits on your ${name} account. Add credits to continue or switch to a free model.`
			: 'Insufficient credits on your provider account. Add credits to continue or switch to a free model.'
	}

	if (
		lower.includes('rate limit') ||
		lower.includes('quota') ||
		lower.includes('429')
	) {
		return 'Provider rate limit reached. Retry shortly or choose another model/provider.'
	}

	// 4xx client errors from provider — gateway surfaces actual message, pass it through
	if (lower.includes(' error:')) {
		// e.g. "openrouter error: Model not found" or "gemini error: API key not valid"
		return message
	}

	if (
		lower.includes('502') ||
		lower.includes('503') ||
		lower.includes('504') ||
		lower.includes('temporarily unavailable') ||
		lower.includes('upstream')
	) {
		return 'Provider is temporarily unavailable. Try again in a moment or switch model/provider.'
	}

	// Narrow catch-all: only show generic message for remaining "provider request failed" cases
	if (
		lower.includes('provider request failed') ||
		lower.includes('provider error')
	) {
		return 'Provider is temporarily unavailable. Try again in a moment or switch model/provider.'
	}

	return message
}

export default function Playground() {
	const [modelOptions, setModelOptions] =
		createSignal<ModelOption[]>(FALLBACK_MODELS)
	const [model, setModel] = createSignal(
		FALLBACK_MODELS[0]?.id ?? 'openrouter/auto',
	)
	const [apiKey, setApiKey] = createSignal('')
	const [input, setInput] = createSignal('')
	const [messages, setMessages] = createSignal<Message[]>([])
	const [loading, setLoading] = createSignal(false)
	const [error, setError] = createSignal('')
	const [ownKeys] = createResource(() => keys.list())
	const groupedModels = createMemo(() => {
		const groups: Array<{provider: ProviderId; options: ModelOption[]}> = []
		for (const provider of PROVIDER_ORDER) {
			const options = modelOptions().filter(
				item => providerOf(item.id) === provider,
			)
			if (options.length > 0) groups.push({provider, options})
		}
		return groups
	})

	onMount(() => {
		const saved = localStorage.getItem(LS_KEY)
		if (saved) setApiKey(saved)
		const cachedModels = readModelCache()
		if (cachedModels && cachedModels.length > 0) {
			setModelOptions(sortModelsByProvider(cachedModels))
			setModel(current =>
				cachedModels.some(candidate => candidate.id === current)
					? current
					: (cachedModels[0]?.id ?? current),
			)
		}

		void fetchLightweightModels()
			.then(fetched => {
				if (fetched.length === 0) return
				setModelOptions(sortModelsByProvider(fetched))
				writeModelCache(fetched)
				setModel(current =>
					fetched.some(candidate => candidate.id === current)
						? current
						: (fetched[0]?.id ?? current),
				)
			})
			.catch(() => {
				/* keep fallback or cached list */
			})
	})

	const keyWarning = () => {
		const k = apiKey().trim()
		if (!k) return ''
		if (!k.startsWith('sk-stier-'))
			return '⚠ Key should start with sk-stier-… — get one from the Keys page'
		const prefix = k.slice(0, 21)
		const hasOwnKey = ownKeys()?.keys?.some(saved => saved.prefix === prefix)
		if (hasOwnKey === false) {
			return '⚠ This key does not match your account keys. Copy your key from Dashboard → API Keys.'
		}
		return ''
	}

	function handleApiKeyChange(
		e: InputEvent & {currentTarget: HTMLInputElement},
	) {
		const v = e.currentTarget.value
		setApiKey(v)
		if (v) localStorage.setItem(LS_KEY, v)
		else localStorage.removeItem(LS_KEY)
	}

	async function send() {
		if (!input().trim() || !apiKey()) return
		const userMsg: Message = {role: 'user', content: input()}
		setMessages(m => [...m, userMsg])
		setInput('')
		setLoading(true)
		setError('')

		try {
			const res = await fetch(`${GATEWAY_URL}/v1/chat/completions`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey().trim()}`,
				},
				body: JSON.stringify({
					model: model(),
					messages: [...messages(), userMsg],
					stream: false,
				}),
			})

			if (!res.ok) {
				const body = await res.json().catch(() => ({}))
				throw new Error(
					(body as {error?: {message?: string}})?.error?.message ??
						res.statusText,
				)
			}

			const data = (await res.json()) as {
				choices: Array<{message: {content: string}}>
			}
			const assistant = data.choices?.[0]?.message?.content ?? ''
			setMessages(m => [...m, {role: 'assistant', content: assistant}])
		} catch (e: unknown) {
			const raw = e instanceof Error ? e.message : 'Request failed'
			setError(formatGatewayError(raw, model() ?? ''))
		} finally {
			setLoading(false)
		}
	}

	return (
		<DashboardLayout>
			<div class="flex flex-col h-full">
				<h1 class="text-2xl font-bold text-[var(--fg)] mb-4">Playground</h1>

				{/* Config bar */}
				<div class="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3 mb-4">
					<div class="flex flex-col gap-1">
						<label class="text-xs text-[var(--fg-muted)]">Model</label>
						<select
							class="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] px-3 text-sm text-[var(--fg)] outline-none focus:border-[var(--primary)]"
							title="Model"
							value={model()}
							onChange={e => setModel(e.currentTarget.value)}
						>
							<For each={groupedModels()}>
								{group => (
									<optgroup label={providerLabel(group.provider)}>
										<For each={group.options}>
											{option => (
												<option value={option.id}>
													{option.label} ({option.id})
												</option>
											)}
										</For>
									</optgroup>
								)}
							</For>
						</select>
					</div>
					<div class="flex-1 sm:max-w-xs flex flex-col gap-1">
						<Input
							label="stier API key"
							type="password"
							placeholder="sk-stier-..."
							value={apiKey()}
							onInput={handleApiKeyChange}
						/>
						{keyWarning() ? (
							<p class="text-xs text-amber-500">{keyWarning()}</p>
						) : (
							<p class="text-xs text-[var(--fg-muted)]">
								Use your stier API key from the{' '}
								<a
									href="/dashboard"
									class="text-[var(--primary)] hover:underline"
								>
									Keys page
								</a>
								, not your provider API key.
							</p>
						)}
					</div>
					<Button size="sm" variant="ghost" onClick={() => setMessages([])}>
						Clear
					</Button>
				</div>

				{/* Chat window */}
				<Card class="flex flex-col min-h-[400px] sm:flex-1 p-4">
					<div class="flex-1 overflow-y-auto flex flex-col gap-3 mb-4">
						<For each={messages()}>
							{m => (
								<div
									class={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${
										m.role === 'user'
											? 'ml-auto bg-[var(--primary)] text-[var(--primary-fg)]'
											: 'mr-auto bg-[var(--bg)] text-[var(--fg)] border border-[var(--border)]'
									}`}
								>
									<pre class="whitespace-pre-wrap font-sans">{m.content}</pre>
								</div>
							)}
						</For>
						{loading() && (
							<div class="mr-auto bg-[var(--bg)] border border-[var(--border)] rounded-xl px-4 py-3">
								<span class="flex gap-1">
									{[0, 1, 2].map(i => (
										<span
											class="size-1.5 rounded-full bg-[var(--fg-muted)] animate-bounce"
											style={`animation-delay:${i * 0.15}s`}
										/>
									))}
								</span>
							</div>
						)}
					</div>

					{error() && <p class="text-xs text-red-500 mb-2">{error()}</p>}

					<div class="flex gap-2">
						<input
							class="flex-1 h-10 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] outline-none focus:border-[var(--primary)] transition-colors"
							placeholder="Type a message…"
							value={input()}
							onInput={e => setInput(e.currentTarget.value)}
							onKeyDown={e => e.key === 'Enter' && !e.shiftKey && send()}
							disabled={loading()}
						/>
						<Button
							onClick={send}
							loading={loading()}
							disabled={!input().trim() || !apiKey()}
						>
							Send
						</Button>
					</div>
				</Card>
			</div>
		</DashboardLayout>
	)
}
