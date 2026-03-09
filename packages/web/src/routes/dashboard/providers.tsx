import {createResource, createSignal, For, Show} from 'solid-js'
import {providers, type ProviderEntry} from '~/lib/api'
import {Card, CardHeader} from '~/components/ui/Card'
import {Sidebar} from '~/components/layout/Sidebar'
import {Button} from '~/components/ui/Button'
import {Input} from '~/components/ui/Input'

const PROVIDERS = [
	{id: 'openai', name: 'OpenAI', icon: '🤖', placeholder: 'sk-...'},
	{id: 'gemini', name: 'Google Gemini', icon: '💎', placeholder: 'AIza...'},
	{id: 'anthropic', name: 'Anthropic', icon: '🧠', placeholder: 'sk-ant-...'},
	{id: 'openrouter', name: 'OpenRouter', icon: '🔄', placeholder: 'sk-or-...'},
]

export default function Providers() {
	const [configured, {refetch}] = createResource(() => providers.list())
	const [adding, setAdding] = createSignal<string | null>(null)
	const [apiKey, setApiKey] = createSignal('')
	const [saving, setSaving] = createSignal(false)
	const [error, setError] = createSignal('')

	const isConfigured = (id: string) =>
		configured()?.providers?.some((p: ProviderEntry) => p.provider === id) ??
		false

	async function save(providerId: string) {
		setSaving(true)
		setError('')
		try {
			await providers.save(providerId, apiKey())
			setAdding(null)
			setApiKey('')
			refetch()
		} catch (e: any) {
			setError(e?.message ?? 'Failed to save key')
		} finally {
			setSaving(false)
		}
	}

	return (
		<div class="flex min-h-screen bg-[var(--bg)]">
			<Sidebar />
			<main class="flex-1 p-8 overflow-y-auto">
				<div class="max-w-3xl">
					<h1 class="text-2xl font-bold text-[var(--fg)] mb-1">
						Provider Keys
					</h1>
					<p class="text-sm text-[var(--fg-muted)] mb-6">
						Configure API keys for your LLM providers. Keys are encrypted at
						rest.
					</p>

					<div class="flex flex-col gap-4">
						<For each={PROVIDERS}>
							{p => (
								<Card>
									<div class="flex items-center justify-between">
										<div class="flex items-center gap-3">
											<span class="text-2xl">{p.icon}</span>
											<div>
												<p class="font-medium text-[var(--fg)]">{p.name}</p>
												<p class="text-xs text-[var(--fg-muted)]">
													{isConfigured(p.id)
														? '✅ Configured'
														: 'Not configured'}
												</p>
											</div>
										</div>
										<div class="flex gap-2">
											{isConfigured(p.id) ? (
												<Button
													size="sm"
													variant="ghost"
													class="text-red-500"
													onClick={async () => {
														await providers.delete(p.id)
														refetch()
													}}
												>
													Remove
												</Button>
											) : null}
											<Button
												size="sm"
												variant={isConfigured(p.id) ? 'outline' : 'primary'}
												onClick={() =>
													setAdding(adding() === p.id ? null : p.id)
												}
											>
												{isConfigured(p.id) ? 'Update key' : 'Add key'}
											</Button>
										</div>
									</div>

									<Show when={adding() === p.id}>
										<div class="mt-4 flex gap-2">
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
			</main>
		</div>
	)
}
