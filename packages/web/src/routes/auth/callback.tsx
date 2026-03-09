import {useNavigate, useSearchParams} from '@solidjs/router'
import {setToken} from '~/lib/api'
import {onMount} from 'solid-js'

/**
 * OAuth callback page — receives ?token=<jwt> from the API after GitHub OAuth completes.
 * Stores the token in localStorage and redirects to the dashboard.
 */
export default function AuthCallback() {
	const navigate = useNavigate()
	const [params] = useSearchParams()

	onMount(() => {
		const token = Array.isArray(params.token) ? params.token[0] : params.token
		if (token) {
			setToken(token)
			navigate('/dashboard', {replace: true})
		} else {
			const errorMsg = params.error
				? `?error=${params.error}`
				: '?error=oauth_failed'
			navigate(`/auth/login${errorMsg}`, {replace: true})
		}
	})

	return (
		<div class="min-h-screen bg-[var(--bg)] flex items-center justify-center">
			<div class="text-center">
				<div class="text-4xl mb-4 animate-pulse">
					<span class="text-[var(--primary)]">⚡</span>
				</div>
				<p class="text-[var(--fg-muted)] text-sm">Signing you in…</p>
			</div>
		</div>
	)
}
