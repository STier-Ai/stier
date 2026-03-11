import {
	createMemo,
	createResource,
	createSignal,
	For,
	onMount,
	Show,
} from 'solid-js'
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

const MODEL_CACHE_KEY = 'stier:playground:models:v1'
const MODEL_CACHE_TTL_MS = 3 * 24 * 60 * 60 * 1000
const PROVIDER_ORDER: ProviderId[] = [
	'openai',
	'gemini',
	'anthropic',
	'openrouter',
]

const FALLBACK_MODELS: ModelOption[] = [
	{id: 'openai/gpt-4o-mini', label: 'GPT-4o Mini'},
	{id: 'openai/gpt-4.1-mini', label: 'GPT-4.1 Mini'},
	{id: 'gemini/gemini-2.5-flash', label: 'Gemini 2.5 Flash'},
	{id: 'gemini/gemini-2.0-flash', label: 'Gemini 2.0 Flash'},
	{id: 'gemini/gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite'},
	{id: 'anthropic/claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku'},
	{id: 'openrouter/auto', label: 'OpenRouter Auto'},
]

type ModelsCachePayload = {
	fetchedAt: number
	models: ModelOption[]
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

async function fetchModelsFromGateway(apiKey: string): Promise<ModelOption[]> {
	const res = await fetch(`${GATEWAY_URL}/v1/models`, {
		headers: {Authorization: `Bearer ${apiKey}`},
	})
	if (!res.ok) throw new Error(`Gateway models fetch failed (${res.status})`)
	const data = (await res.json()) as {
		data: Array<{id: string; owned_by?: string}>
	}
	if (!Array.isArray(data.data)) return []

	const toLabel = (id: string): string => {
		const slash = id.indexOf('/')
		if (slash === -1) return id
		const modelPart = id.slice(slash + 1)
		return modelPart
			.split(/[-/]/)
			.map(w => w.charAt(0).toUpperCase() + w.slice(1))
			.join(' ')
	}

	const models: ModelOption[] = data.data.map(m => ({
		id: m.id,
		label: toLabel(m.id),
	}))

	return sortModelsByProvider(dedupeModels(models))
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
	const [streaming, setStreaming] = createSignal(true)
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

		const keyToUse = saved?.trim()
		if (!keyToUse) return

		void fetchModelsFromGateway(keyToUse)
			.then(fetched => {
				if (fetched.length === 0) return
				setModelOptions(fetched)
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

	async function selectOwnKey(id: string) {
		try {
			const revealed = await keys.reveal(id)
			setApiKey(revealed.key)
			localStorage.setItem(LS_KEY, revealed.key)
			// Trigger model refresh
			void fetchModelsFromGateway(revealed.key).then(fetched => {
				if (fetched.length > 0) {
					setModelOptions(fetched)
					writeModelCache(fetched)
				}
			})
		} catch (err) {
			console.error('Failed to reveal key:', err)
		}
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

		if (streaming()) {
			await sendStreaming(userMsg)
		} else {
			await sendNonStreaming(userMsg)
		}
	}

	async function sendNonStreaming(userMsg: Message) {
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

	async function sendStreaming(userMsg: Message) {
		const assistantMsg: Message = {role: 'assistant', content: ''}
		setMessages(m => [...m, assistantMsg])

		try {
			const res = await fetch(`${GATEWAY_URL}/v1/chat/completions`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${apiKey().trim()}`,
				},
				body: JSON.stringify({
					model: model(),
					messages: [...messages().slice(0, -1), userMsg],
					stream: true,
				}),
			})

			if (!res.ok) {
				const body = await res.json().catch(() => ({}))
				throw new Error(
					(body as {error?: {message?: string}})?.error?.message ??
						res.statusText,
				)
			}

			const reader = res.body?.getReader()
			if (!reader) throw new Error('No reader available')

			const decoder = new TextDecoder()
			let buffer = ''

			while (true) {
				const {done, value} = await reader.read()
				if (done) break

				buffer += decoder.decode(value, {stream: true})
				const lines = buffer.split('\n')
				buffer = lines.pop() ?? ''

				for (const line of lines) {
					const trimmed = line.trim()
					if (!trimmed || trimmed === 'data: [DONE]') continue
					if (trimmed.startsWith('data: ')) {
						try {
							const json = JSON.parse(trimmed.slice(6))
							const delta = json.choices?.[0]?.delta?.content ?? ''
							if (delta) {
								setMessages(prev => {
									const next = [...prev]
									const idx = next.length - 1
									if (idx >= 0 && next[idx]) {
										next[idx] = {
											...next[idx],
											content: next[idx]?.content + delta,
										}
									}
									return next
								})
							}
						} catch {
							/* skip malformed lines */
						}
					}
				}
			}
		} catch (e: unknown) {
			const raw = e instanceof Error ? e.message : 'Streaming failed'
			setError(formatGatewayError(raw, model() ?? ''))
			setMessages(m => m.slice(0, -1)) // Remove empty assistant msg
		} finally {
			setLoading(false)
		}
	}

	return (
		<DashboardLayout>
			<div class="flex flex-col h-full">
				<div class="flex items-center justify-between mb-4">
					<h1 class="text-2xl font-bold text-[var(--fg)]">Playground</h1>
					<div class="flex items-center gap-2">
						<label class="text-xs text-[var(--fg-muted)] flex items-center gap-1.5 cursor-pointer">
							<input
								type="checkbox"
								checked={streaming()}
								onChange={e => setStreaming(e.currentTarget.checked)}
								class="accent-[var(--primary)]"
							/>
							Stream responses
						</label>
					</div>
				</div>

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
												<option value={option.id}>{option.label}</option>
											)}
										</For>
									</optgroup>
								)}
							</For>
						</select>
					</div>
					<div class="flex-1 sm:max-w-xs flex flex-col gap-1">
						<div class="flex items-end gap-2">
							<div class="flex-1">
								<Input
									label="stier API key"
									type="password"
									placeholder="sk-stier-..."
									value={apiKey()}
									onInput={handleApiKeyChange}
								/>
							</div>
							<Show when={(ownKeys()?.keys?.length ?? 0) > 0}>
								<select
									title="Select one of your saved API keys"
									class="h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] px-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--primary)]"
									onChange={e => selectOwnKey(e.currentTarget.value)}
									value=""
								>
									<option value="" disabled selected>
										Pick one...
									</option>
									<For each={ownKeys()?.keys ?? []}>
										{k => <option value={k.id}>{k.name || k.prefix}</option>}
									</For>
								</select>
							</Show>
						</div>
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
								.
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
