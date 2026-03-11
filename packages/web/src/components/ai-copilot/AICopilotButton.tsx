import {createSignal, Show} from 'solid-js'
import {keys} from '~/lib/api'

type InitState = 'idle' | 'loading' | 'ready' | 'error'

const SESSION_KEY = 'stier:copilot-key'
const GATEWAY_URL =
	(import.meta.env['VITE_GATEWAY_URL'] as string | undefined) ??
	'https://stier-gateway.stier-ai.workers.dev/v1'

/** Retrieve and cache the user's first sk-stier-* key from sessionStorage. */
async function resolveApiKey(): Promise<string> {
	const cached = sessionStorage.getItem(SESSION_KEY)
	if (cached) return cached

	const {keys: apiKeys} = await keys.list()
	const firstKey = apiKeys[0]
	if (!firstKey) {
		throw new Error('NO_KEYS')
	}

	const revealed = await keys.reveal(firstKey.id)
	sessionStorage.setItem(SESSION_KEY, revealed.key)
	return revealed.key
}

export function AICopilotButton() {
	const [state, setState] = createSignal<InitState>('idle')
	const [errorMsg, setErrorMsg] = createSignal('')

	async function handleClick() {
		if (state() === 'ready' || state() === 'loading') return

		setState('loading')
		setErrorMsg('')

		try {
			const apiKey = await resolveApiKey()

			// Lazy-load page-agent to avoid bloating the initial bundle
			const {PageAgent} = await import('page-agent')
			new PageAgent({
				model: 'workers-ai/@cf/meta/llama-3.1-8b-instruct',
				baseURL: GATEWAY_URL,
				apiKey,
				language: 'en-US',
			})

			setState('ready')
		} catch (err: unknown) {
			const msg = err instanceof Error ? err.message : String(err)
			if (msg === 'NO_KEYS') {
				setErrorMsg('No API keys found. Create one in the Keys page first.')
			} else {
				setErrorMsg(`Failed to start AI Copilot: ${msg}`)
			}
			setState('error')
		}
	}

	function dismiss() {
		setState('idle')
		setErrorMsg('')
	}

	return (
		<>
			{/* Trigger button — fixed bottom-right */}
			<button
				onClick={() => void handleClick()}
				disabled={state() === 'loading'}
				aria-label={
					state() === 'ready'
						? 'AI Copilot is active'
						: state() === 'loading'
							? 'Starting AI Copilot…'
							: 'Start AI Copilot'
				}
				class="fixed bottom-6 right-6 z-50 flex items-center justify-center w-14 h-14 rounded-full shadow-lg transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] select-none"
				classList={{
					'bg-[var(--primary)] text-white hover:opacity-90 cursor-pointer':
						state() === 'idle' || state() === 'error',
					'bg-[var(--primary)]/60 text-white cursor-wait':
						state() === 'loading',
					'bg-green-600 text-white hover:opacity-90 cursor-default':
						state() === 'ready',
				}}
			>
				<Show when={state() === 'loading'}>
					{/* Spinner */}
					<svg
						class="animate-spin size-6"
						xmlns="http://www.w3.org/2000/svg"
						fill="none"
						viewBox="0 0 24 24"
						aria-hidden="true"
					>
						<circle
							class="opacity-25"
							cx="12"
							cy="12"
							r="10"
							stroke="currentColor"
							stroke-width="4"
						/>
						<path
							class="opacity-75"
							fill="currentColor"
							d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
						/>
					</svg>
				</Show>

				<Show when={state() !== 'loading'}>
					{/* Checkmark when ready */}
					<Show when={state() === 'ready'}>
						<svg
							class="size-6"
							xmlns="http://www.w3.org/2000/svg"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
							stroke-width="2.5"
							aria-hidden="true"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								d="M5 13l4 4L19 7"
							/>
						</svg>
					</Show>

					{/* Sparkle / wand icon when idle or error */}
					<Show when={state() !== 'ready'}>
						<svg
							class="size-6"
							xmlns="http://www.w3.org/2000/svg"
							viewBox="0 0 24 24"
							fill="currentColor"
							aria-hidden="true"
						>
							<path d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
						</svg>
					</Show>
				</Show>
			</button>

			{/* Error toast */}
			<Show when={state() === 'error' && errorMsg()}>
				<div
					role="alert"
					class="fixed bottom-24 right-6 z-50 max-w-xs rounded-lg px-4 py-3 text-sm shadow-lg bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
				>
					<div class="flex items-start gap-2">
						<span class="shrink-0 mt-0.5">⚠️</span>
						<p class="flex-1">{errorMsg()}</p>
						<button
							onClick={dismiss}
							aria-label="Dismiss error"
							class="shrink-0 text-red-400 hover:text-red-600 transition-colors ml-1"
						>
							✕
						</button>
					</div>
				</div>
			</Show>
		</>
	)
}
