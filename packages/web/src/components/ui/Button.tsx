import {type JSX, splitProps} from 'solid-js'

type Variant = 'primary' | 'outline' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: Variant
	size?: Size
	loading?: boolean
}

const variants: Record<Variant, string> = {
	primary:
		'bg-[var(--primary)] text-[var(--primary-fg)] hover:bg-[var(--primary-hover)]',
	outline:
		'border border-[var(--border)] text-[var(--fg)] hover:bg-[var(--bg-card)]',
	ghost: 'text-[var(--fg)] hover:bg-[var(--bg-card)]',
	danger: 'bg-red-600 text-white hover:bg-red-700',
}
const sizes: Record<Size, string> = {
	sm: 'h-8 px-3 text-sm',
	md: 'h-10 px-4 text-sm',
	lg: 'h-12 px-6 text-base',
}

export function Button(props: ButtonProps) {
	const [local, rest] = splitProps(props, [
		'variant',
		'size',
		'loading',
		'class',
		'children',
	])
	const v = () => local.variant ?? 'primary'
	const s = () => local.size ?? 'md'
	return (
		<button
			class={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${variants[v()]} ${sizes[s()]} ${local.class ?? ''}`}
			disabled={local.loading || rest.disabled}
			{...rest}
		>
			{local.loading && (
				<span class="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
			)}
			{local.children}
		</button>
	)
}
