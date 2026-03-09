import {type JSX, splitProps} from 'solid-js'

interface InputProps extends JSX.InputHTMLAttributes<HTMLInputElement> {
	label?: string
	error?: string
}

export function Input(props: InputProps) {
	const [local, rest] = splitProps(props, ['label', 'error', 'class'])
	return (
		<div class="flex flex-col gap-1 w-full">
			{local.label && (
				<label class="text-sm font-medium text-[var(--fg)]">
					{local.label}
				</label>
			)}
			<input
				class={`h-10 rounded-lg border border-[var(--border)] bg-[var(--bg-card)] px-3 text-sm text-[var(--fg)] placeholder:text-[var(--fg-muted)] outline-none focus:border-[var(--primary)] transition-colors ${local.class ?? ''}`}
				{...rest}
			/>
			{local.error && <p class="text-xs text-red-500">{local.error}</p>}
		</div>
	)
}
