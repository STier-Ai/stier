import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {createResource, createSignal, For, onMount} from 'solid-js'
import {Button} from '~/components/ui/Button'
import {Input} from '~/components/ui/Input'
import {Card} from '~/components/ui/Card'
import {keys} from '~/lib/api'

const GATEWAY_URL =
	import.meta.env.VITE_GATEWAY_URL ??
	'https://stier-gateway.stier-ai.workers.dev'

const MODELS = [
	'openai/gpt-4o',
	'openai/gpt-4o-mini',
	'gemini/gemini-2.0-flash',
	'anthropic/claude-sonnet-4-5',
	'openrouter/auto',
]

type Message = {role: 'user' | 'assistant'; content: string}

const LS_KEY = 'stier:saved-key'

function formatGatewayError(message: string, selectedModel: string): string {
	const lower = message.toLowerCase()

	if (lower.includes('no api key configured for provider')) {
		return 'No provider API key is configured for this model. Add it in Dashboard > Providers.'
	}

	if (
		selectedModel.startsWith('gemini/') &&
		lower.includes('401') &&
		(lower.includes('gemini error') ||
			lower.includes('provider request failed'))
	) {
		return 'Gemini API key was rejected (401). Update your Gemini key in Dashboard > Providers.'
	}

	if (lower.includes('provider key service error')) {
		return 'Provider key lookup failed. Please retry, then re-save your provider key if this persists.'
	}

	return message
}

export default function Playground() {
	const [model, setModel] = createSignal(MODELS[0])
	const [apiKey, setApiKey] = createSignal('')
	const [input, setInput] = createSignal('')
	const [messages, setMessages] = createSignal<Message[]>([])
	const [loading, setLoading] = createSignal(false)
	const [error, setError] = createSignal('')
	const [ownKeys] = createResource(() => keys.list())

	onMount(() => {
		const saved = localStorage.getItem(LS_KEY)
		if (saved) setApiKey(saved)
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
							<For each={MODELS}>{m => <option value={m}>{m}</option>}</For>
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
