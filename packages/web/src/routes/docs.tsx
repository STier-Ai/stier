import {createSignal, For, type JSX} from 'solid-js'

const GATEWAY_URL =
	import.meta.env.VITE_GATEWAY_URL ??
	'https://stier-gateway.stier-ai.workers.dev'
const API_URL =
	import.meta.env.VITE_API_URL ?? 'https://api.stier-ai.workers.dev'

type SectionMeta = {id: string; title: string}

const SECTIONS: SectionMeta[] = [
	{id: 'overview', title: 'Overview'},
	{id: 'authentication', title: 'Authentication'},
	{id: 'chat', title: 'Chat Completions'},
	{id: 'models', title: 'Models'},
	{id: 'providers', title: 'Providers'},
	{id: 'errors', title: 'Errors'},
	{id: 'examples', title: 'Code Examples'},
]

function Badge(props: {color: string; children: string}) {
	return (
		<span
			class={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-bold ${props.color}`}
		>
			{props.children}
		</span>
	)
}

function CodeBlock(props: {lang: string; code: string}) {
	const [copied, setCopied] = createSignal(false)
	return (
		<div class="relative rounded-lg border border-[var(--border)] overflow-hidden">
			<div class="flex items-center justify-between px-4 py-2 bg-[var(--bg)] border-b border-[var(--border)]">
				<span class="text-xs text-[var(--fg-muted)] font-mono">
					{props.lang}
				</span>
				<button
					class="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors"
					onClick={async () => {
						await navigator.clipboard.writeText(props.code)
						setCopied(true)
						setTimeout(() => setCopied(false), 2000)
					}}
				>
					{copied() ? '✓ Copied' : 'Copy'}
				</button>
			</div>
			<pre class="px-4 py-3 overflow-x-auto text-sm leading-relaxed bg-[var(--bg-alt,var(--bg))] text-[var(--fg)]">
				<code>{props.code}</code>
			</pre>
		</div>
	)
}

function Section(props: {id: string; title: string; children: JSX.Element}) {
	return (
		<section id={props.id} class="scroll-mt-20">
			<h2 class="text-xl font-bold text-[var(--fg)] mb-4 pb-2 border-b border-[var(--border)]">
				{props.title}
			</h2>
			<div class="flex flex-col gap-4">{props.children}</div>
		</section>
	)
}

export default function DocsPage() {
	const [activeSection, setActiveSection] = createSignal('overview')

	return (
		<div class="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
			{/* Header */}
			<header class="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur">
				<div class="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
					<div class="flex items-center gap-3">
						<a href="/" class="font-bold text-lg text-[var(--fg)]">
							stier<span class="text-[var(--primary)]">.ai</span>
						</a>
						<span class="text-[var(--border)]">/</span>
						<span class="text-sm text-[var(--fg-muted)]">API Docs</span>
					</div>
					<div class="flex items-center gap-3">
						<a
							href="/playground"
							class="text-sm text-[var(--fg-muted)] hover:text-[var(--fg)]"
						>
							Playground
						</a>
						<a
							href="/dashboard"
							class="text-sm bg-[var(--primary)] text-[var(--primary-fg)] px-3 py-1.5 rounded-lg hover:opacity-90 transition-opacity"
						>
							Dashboard
						</a>
					</div>
				</div>
			</header>

			<div class="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex gap-8">
				{/* Sidebar nav */}
				<nav class="hidden lg:flex flex-col gap-1 w-48 shrink-0 sticky top-20 self-start">
					<For each={SECTIONS}>
						{section => (
							<a
								href={`#${section.id}`}
								class={`text-sm px-3 py-1.5 rounded-lg transition-colors ${
									activeSection() === section.id
										? 'bg-[var(--primary)]/10 text-[var(--primary)] font-medium'
										: 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
								}`}
								onClick={() => setActiveSection(section.id)}
							>
								{section.title}
							</a>
						)}
					</For>
					<div class="mt-4 pt-4 border-t border-[var(--border)]">
						<a
							href="/llms.txt"
							target="_blank"
							download="llms.txt"
							class="flex items-center gap-2 text-sm text-[var(--fg-muted)] hover:text-[var(--fg)] px-3 py-1.5 rounded-lg transition-colors"
						>
							<svg
								xmlns="http://www.w3.org/2000/svg"
								width="16"
								height="16"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
							>
								<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
								<polyline points="7 10 12 15 17 10" />
								<line x1="12" y1="15" x2="12" y2="3" />
							</svg>
							Export Docs (llms.txt)
						</a>
					</div>
				</nav>

				{/* Main content */}
				<main class="flex-1 min-w-0 flex flex-col gap-12">
					{/* Overview */}
					<Section id="overview" title="Overview">
						<p class="text-[var(--fg-muted)] leading-relaxed">
							The stier.ai gateway is an OpenAI-compatible LLM proxy. Any
							application that works with the OpenAI API works with stier — just
							change the base URL and use your stier API key.
						</p>
						<div class="grid sm:grid-cols-2 gap-4">
							<div class="rounded-lg border border-[var(--border)] px-4 py-3">
								<p class="text-xs text-[var(--fg-muted)] mb-1">Gateway URL</p>
								<code class="text-sm font-mono text-[var(--fg)]">
									{GATEWAY_URL}
								</code>
							</div>
							<div class="rounded-lg border border-[var(--border)] px-4 py-3">
								<p class="text-xs text-[var(--fg-muted)] mb-1">API URL</p>
								<code class="text-sm font-mono text-[var(--fg)]">
									{API_URL}
								</code>
							</div>
						</div>
					</Section>

					{/* Authentication */}
					<Section id="authentication" title="Authentication">
						<p class="text-[var(--fg-muted)]">
							All requests to the gateway require a Bearer token in the{' '}
							<code class="font-mono text-sm">Authorization</code> header.
							Create API keys in your{' '}
							<a
								href="/dashboard"
								class="text-[var(--primary)] hover:underline"
							>
								dashboard
							</a>
							.
						</p>
						<CodeBlock
							lang="http"
							code={`Authorization: Bearer sk-stier-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`}
						/>
						<div class="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-600 dark:text-amber-400">
							⚠️ Never expose your API key in client-side code. Always make
							requests from a server or backend.
						</div>
					</Section>

					{/* Chat Completions */}
					<Section id="chat" title="Chat Completions">
						<div class="flex items-center gap-3">
							<Badge color="bg-green-500/15 text-green-500">POST</Badge>
							<code class="font-mono text-sm text-[var(--fg)]">
								{GATEWAY_URL}/v1/chat/completions
							</code>
						</div>
						<p class="text-[var(--fg-muted)]">
							Fully OpenAI-compatible. Supports streaming via{' '}
							<code class="font-mono text-sm">stream: true</code>.
						</p>

						<h3 class="font-semibold text-[var(--fg)] mt-2">Request body</h3>
						<CodeBlock
							lang="json"
							code={`{
  "model": "gpt-4o",
  "messages": [
    {"role": "system", "content": "You are a helpful assistant."},
    {"role": "user",   "content": "Hello!"}
  ],
  "stream": false,
  "temperature": 0.7,
  "max_tokens": 1024
}`}
						/>

						<h3 class="font-semibold text-[var(--fg)] mt-2">Response</h3>
						<CodeBlock
							lang="json"
							code={`{
  "id": "chatcmpl-...",
  "object": "chat.completion",
  "created": 1720000000,
  "model": "gpt-4o",
  "choices": [{
    "index": 0,
    "message": {"role": "assistant", "content": "Hello! How can I help?"},
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 20,
    "completion_tokens": 10,
    "total_tokens": 30
  }
}`}
						/>

						<h3 class="font-semibold text-[var(--fg)] mt-2">
							Selecting a provider
						</h3>
						<p class="text-sm text-[var(--fg-muted)]">
							Prefix the model name with a provider to force routing:
							<code class="ml-1 font-mono text-xs bg-[var(--bg)] border border-[var(--border)] rounded px-1 py-0.5">
								openai/gpt-4o
							</code>
							,{' '}
							<code class="font-mono text-xs bg-[var(--bg)] border border-[var(--border)] rounded px-1 py-0.5">
								anthropic/claude-3-5-sonnet-20241022
							</code>
							. Without a prefix, the gateway routes automatically.
						</p>
					</Section>

					{/* Models */}
					<Section id="models" title="Models">
						<div class="flex items-center gap-3">
							<Badge color="bg-blue-500/15 text-blue-500">GET</Badge>
							<code class="font-mono text-sm text-[var(--fg)]">
								{GATEWAY_URL}/v1/models
							</code>
						</div>
						<p class="text-[var(--fg-muted)]">
							Returns the list of available models based on your configured
							provider keys.
						</p>
						<CodeBlock
							lang="json"
							code={`{
  "object": "list",
  "data": [
    {"id": "gpt-4o",                             "object": "model"},
    {"id": "gpt-4o-mini",                        "object": "model"},
    {"id": "claude-3-5-sonnet-20241022",         "object": "model"},
    {"id": "claude-3-haiku-20240307",            "object": "model"},
    {"id": "gemini-1.5-pro",                     "object": "model"},
    {"id": "@cf/meta/llama-3.1-8b-instruct",    "object": "model"}
  ]
}`}
						/>
					</Section>

					{/* Providers */}
					<Section id="providers" title="Providers">
						<p class="text-[var(--fg-muted)]">
							Add provider API keys in your{' '}
							<a
								href="/dashboard/providers"
								class="text-[var(--primary)] hover:underline"
							>
								Providers settings
							</a>{' '}
							to unlock models from each provider. The gateway automatically
							selects the appropriate provider based on the model name.
						</p>
						<div class="grid sm:grid-cols-2 gap-3">
							{(
								[
									{
										name: 'OpenAI',
										models: 'GPT-4o, GPT-4o-mini, o1, o3...',
										id: 'openai',
									},
									{
										name: 'Anthropic',
										models: 'Claude 3.5, 3 Haiku/Opus...',
										id: 'anthropic',
									},
									{
										name: 'Google Gemini',
										models: 'Gemini 1.5/2.0 Pro/Flash',
										id: 'gemini',
									},
									{
										name: 'Cloudflare AI',
										models: 'Llama, Mistral, Phi...',
										id: 'cloudflare',
									},
									{name: 'Groq', models: 'Llama, Mixtral (fast)', id: 'groq'},
									{name: 'DeepSeek', models: 'DeepSeek-V3, R1', id: 'deepseek'},
								] as const
							).map(p => (
								<div class="rounded-lg border border-[var(--border)] px-4 py-3">
									<p class="font-medium text-[var(--fg)] text-sm">{p.name}</p>
									<p class="text-xs text-[var(--fg-muted)] mt-0.5">
										{p.models}
									</p>
									<code class="text-xs font-mono text-[var(--fg-muted)] mt-1 block">
										provider: "{p.id}"
									</code>
								</div>
							))}
						</div>
					</Section>

					{/* Errors */}
					<Section id="errors" title="Errors">
						<p class="text-[var(--fg-muted)]">
							The API returns standard HTTP status codes and JSON error objects.
						</p>
						<div class="rounded-lg border border-[var(--border)] overflow-hidden">
							<table class="w-full text-sm">
								<thead class="bg-[var(--bg)] border-b border-[var(--border)]">
									<tr>
										<th class="text-left px-4 py-2 text-xs font-medium text-[var(--fg-muted)]">
											Code
										</th>
										<th class="text-left px-4 py-2 text-xs font-medium text-[var(--fg-muted)]">
											Meaning
										</th>
									</tr>
								</thead>
								<tbody>
									{(
										[
											['400', 'Bad request — missing or invalid parameters'],
											['401', 'Unauthorized — invalid or missing API key'],
											['403', 'Forbidden — API key does not have access'],
											['429', 'Rate limited — too many requests'],
											['500', 'Server error — contact support'],
											['503', 'Provider unavailable — try again later'],
										] as const
									).map(([code, msg]) => (
										<tr class="border-b border-[var(--border)] last:border-0">
											<td class="px-4 py-2 font-mono text-red-500">{code}</td>
											<td class="px-4 py-2 text-[var(--fg-muted)]">{msg}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
						<CodeBlock
							lang="json"
							code={`{
  "error": {
    "message": "Invalid API key",
    "type": "authentication_error",
    "code": 401
  }
}`}
						/>
					</Section>

					{/* Examples */}
					<Section id="examples" title="Code Examples">
						<h3 class="font-semibold text-[var(--fg)]">cURL</h3>
						<CodeBlock
							lang="bash"
							code={`curl ${GATEWAY_URL}/v1/chat/completions \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer sk-stier-YOUR_KEY" \\
  -d '{
    "model": "gpt-4o-mini",
    "messages": [{"role": "user", "content": "Say hello"}]
  }'`}
						/>

						<h3 class="font-semibold text-[var(--fg)] mt-4">
							JavaScript / TypeScript
						</h3>
						<CodeBlock
							lang="typescript"
							code={`import OpenAI from 'openai'

const client = new OpenAI({
  apiKey: 'sk-stier-YOUR_KEY',
  baseURL: '${GATEWAY_URL}/v1',
})

const response = await client.chat.completions.create({
  model: 'gpt-4o-mini',
  messages: [{role: 'user', content: 'Say hello'}],
})

console.log(response.choices[0].message.content)`}
						/>

						<h3 class="font-semibold text-[var(--fg)] mt-4">Python</h3>
						<CodeBlock
							lang="python"
							code={`from openai import OpenAI

client = OpenAI(
    api_key="sk-stier-YOUR_KEY",
    base_url="${GATEWAY_URL}/v1",
)

response = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Say hello"}],
)

print(response.choices[0].message.content)`}
						/>

						<h3 class="font-semibold text-[var(--fg)] mt-4">Streaming (JS)</h3>
						<CodeBlock
							lang="typescript"
							code={`const stream = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: [{role: 'user', content: 'Tell me a story'}],
  stream: true,
})

for await (const chunk of stream) {
  const delta = chunk.choices[0]?.delta?.content
  if (delta) process.stdout.write(delta)
}`}
						/>
					</Section>
				</main>
			</div>
		</div>
	)
}
