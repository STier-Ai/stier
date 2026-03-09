import {type JSX, splitProps} from 'solid-js'

interface CardProps extends JSX.HTMLAttributes<HTMLDivElement> {}

export function Card(props: CardProps) {
	const [local, rest] = splitProps(props, ['class', 'children'])
	return (
		<div
			class={`rounded-xl border border-[var(--border)] bg-[var(--bg-card)] p-6 ${local.class ?? ''}`}
			{...rest}
		>
			{local.children}
		</div>
	)
}

export function CardHeader(props: {title: string; description?: string}) {
	return (
		<div class="mb-4">
			<h3 class="text-lg font-semibold text-[var(--fg)]">{props.title}</h3>
			{props.description && (
				<p class="mt-1 text-sm text-[var(--fg-muted)]">{props.description}</p>
			)}
		</div>
	)
}
