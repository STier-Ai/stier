import {
	profile,
	subscriptions,
	type SubscriptionInfo,
	type UserProfile,
} from '~/lib/api'
import {
	createResource,
	createSignal,
	createEffect,
	untrack,
	Show,
} from 'solid-js'
import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {CardHeader, Card} from '~/components/ui/Card'
import {Button} from '~/components/ui/Button'
import {Input} from '~/components/ui/Input'

// ─── Subscription card ────────────────────────────────────────────────────────

function NotificationsCard(props: {user: UserProfile; onUpdate: () => void}) {
	const [loading, setLoading] = createSignal(false)
	const [msg, setMsg] = createSignal<{type: 'ok' | 'err'; text: string} | null>(
		null,
	)
	const [enabled, setEnabled] = createSignal(
		untrack(() => props.user.emailNotifications),
	)

	async function handleToggle(val: boolean) {
		setLoading(true)
		setMsg(null)
		try {
			await profile.updateNotifications(val)
			setEnabled(val)
			props.onUpdate()
			setMsg({
				type: 'ok',
				text: val
					? 'Email notifications enabled.'
					: 'Email notifications disabled.',
			})
		} catch (e) {
			setMsg({
				type: 'err',
				text: e instanceof Error ? e.message : 'Update failed',
			})
		} finally {
			setLoading(false)
		}
	}

	return (
		<Card>
			<CardHeader
				title="Email notifications"
				description="Receive newsletter and product updates to your email."
			/>
			<div class="mt-4 flex items-center justify-between">
				<div>
					<p class="text-sm text-[var(--fg)]">
						{enabled() ? 'Subscribed to emails' : 'Not subscribed'}
					</p>
					<p class="text-xs text-[var(--fg-muted)] mt-0.5">
						{props.user.email}
					</p>
				</div>
				<button
					type="button"
					disabled={loading()}
					onClick={() => handleToggle(!enabled())}
					class={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none disabled:opacity-50 ${enabled() ? 'bg-[var(--primary)]' : 'bg-[var(--border)]'}`}
					aria-checked={enabled()}
					role="switch"
				>
					<span
						class={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${enabled() ? 'translate-x-6' : 'translate-x-1'}`}
					/>
				</button>
			</div>
			<Show when={msg()}>
				{m => (
					<p
						class={`mt-2 text-xs ${m().type === 'ok' ? 'text-green-500' : 'text-red-500'}`}
					>
						{m().text}
					</p>
				)}
			</Show>
		</Card>
	)
}
function SubscriptionCard() {
	const [data, {refetch}] = createResource(() => subscriptions.get())
	const [loading, setLoading] = createSignal(false)
	const [msg, setMsg] = createSignal<{type: 'ok' | 'err'; text: string} | null>(
		null,
	)

	const sub = (): SubscriptionInfo =>
		data()?.subscription ?? {
			id: null,
			plan: 'free',
			status: 'active',
			currentPeriodEnd: null,
			paypalSubscriptionId: null,
		}

	async function upgradeStripe(plan: 'pro' | 'enterprise') {
		setLoading(true)
		setMsg(null)
		try {
			const res = await subscriptions.stripeCheckout(plan)
			if (res.url) {
				window.location.href = res.url
			}
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text:
					err instanceof Error
						? err.message
						: 'Failed to start Stripe checkout.',
			})
			setLoading(false)
		}
	}

	async function upgradePayPal(plan: 'pro' | 'enterprise') {
		setLoading(true)
		setMsg(null)
		try {
			const res = await subscriptions.create(plan)
			if (res.paymentUrl) {
				window.open(res.paymentUrl, '_blank')
				setMsg({
					type: 'ok',
					text: `PayPal link opened (${res.amount}/month). ` + res.instructions,
				})
			} else {
				setMsg({type: 'ok', text: res.instructions})
			}
			refetch()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text: err instanceof Error ? err.message : 'Failed to start upgrade.',
			})
		} finally {
			setLoading(false)
		}
	}

	async function cancel() {
		if (!confirm('Are you sure you want to cancel your subscription?')) return
		setLoading(true)
		setMsg(null)
		try {
			await subscriptions.cancel()
			setMsg({
				type: 'ok',
				text: 'Cancellation requested. Your access continues until the period ends.',
			})
			refetch()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text:
					err instanceof Error ? err.message : 'Failed to cancel subscription.',
			})
		} finally {
			setLoading(false)
		}
	}

	const planLabel = () => {
		const p = sub().plan
		if (p === 'pro') return 'Pro'
		if (p === 'enterprise') return 'Enterprise'
		return 'Free'
	}

	const planColor = () => {
		const p = sub().plan
		if (p === 'pro') return 'text-[var(--primary)]'
		if (p === 'enterprise') return 'text-amber-500'
		return 'text-[var(--fg-muted)]'
	}

	return (
		<Card>
			<CardHeader
				title="Subscription"
				description="Manage your current plan and billing."
			/>
			<div class="mt-4 flex flex-col gap-4">
				<div class="flex items-center justify-between rounded-lg bg-[var(--bg)] border border-[var(--border)] px-4 py-3">
					<div>
						<p class="text-xs text-[var(--fg-muted)] mb-0.5">Current plan</p>
						<p class={`text-lg font-bold ${planColor()}`}>{planLabel()}</p>
					</div>
					<Show when={sub().status === 'active' && sub().plan !== 'free'}>
						<span class="text-xs bg-green-500/15 text-green-500 px-2 py-0.5 rounded-full font-medium">
							Active
						</span>
					</Show>
					<Show when={sub().status === 'pending'}>
						<span class="text-xs bg-amber-500/15 text-amber-500 px-2 py-0.5 rounded-full font-medium">
							Pending Activation
						</span>
					</Show>
					<Show when={sub().status === 'cancelled'}>
						<span class="text-xs bg-red-500/15 text-red-500 px-2 py-0.5 rounded-full font-medium">
							Cancelled
						</span>
					</Show>
				</div>

				<Show when={sub().currentPeriodEnd}>
					<p class="text-sm text-[var(--fg-muted)]">
						{sub().status === 'cancelled'
							? 'Access until'
							: 'Next billing date'}
						:{' '}
						<strong class="text-[var(--fg)]">
							{new Date(sub().currentPeriodEnd ?? '').toLocaleDateString(
								undefined,
								{
									year: 'numeric',
									month: 'long',
									day: 'numeric',
								},
							)}
						</strong>
					</p>
				</Show>

				{/* Upgrade buttons for free users */}
				<Show when={sub().plan === 'free'}>
					<div class="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--fg-muted)]">
						<p class="font-medium text-[var(--fg)] mb-1">Upgrade your plan</p>
						<p class="text-xs mb-3">
							Subscribe via Stripe for instant activation. PayPal is available
							as a manual fallback.
						</p>
						<div class="flex flex-col gap-4">
							<div class="flex flex-col sm:flex-row gap-3">
								<Button
									size="sm"
									loading={loading()}
									onClick={() => void upgradeStripe('pro')}
								>
									⬆️ Pro — $9.99/month
								</Button>
								<Button
									size="sm"
									variant="outline"
									loading={loading()}
									onClick={() => void upgradeStripe('enterprise')}
								>
									🚀 Enterprise — $29.99/month
								</Button>
							</div>

							<div class="pt-3 border-t border-[var(--border)]">
								<p class="text-[10px] uppercase tracking-wider font-bold mb-2 opacity-50">
									Manual Fallback
								</p>
								<div class="flex flex-col sm:flex-row gap-2">
									<Button
										size="sm"
										variant="ghost"
										loading={loading()}
										onClick={() => void upgradePayPal('pro')}
									>
										Pay Pro via PayPal
									</Button>
									<Button
										size="sm"
										variant="ghost"
										loading={loading()}
										onClick={() => void upgradePayPal('enterprise')}
									>
										Pay Enterprise via PayPal
									</Button>
								</div>
							</div>
						</div>
					</div>
				</Show>

				{/* Cancel button for paid users with active subscription */}
				<Show when={sub().plan !== 'free' && sub().status === 'active'}>
					<Button
						size="sm"
						variant="outline"
						class="w-fit text-red-500 border-red-500/30 hover:bg-red-500/10"
						loading={loading()}
						onClick={() => void cancel()}
					>
						Cancel Subscription
					</Button>
				</Show>

				<Show when={msg()}>
					{m => (
						<p
							class={`text-sm ${m().type === 'ok' ? 'text-green-500' : 'text-red-500'}`}
						>
							{m().text}
						</p>
					)}
				</Show>
			</div>
		</Card>
	)
}

// ─── Account info card ────────────────────────────────────────────────────────

function AccountCard(props: {user: UserProfile}) {
	const initials = () => {
		const name = props.user.username ?? props.user.email ?? '?'
		return name.slice(0, 2).toUpperCase()
	}
	const joinDate = () => {
		if (!props.user.createdAt) return ''
		return new Date(props.user.createdAt).toLocaleDateString(undefined, {
			year: 'numeric',
			month: 'long',
			day: 'numeric',
		})
	}
	return (
		<Card>
			<CardHeader
				title="Account Information"
				description="Your public profile details."
			/>
			<div class="mt-4 flex items-center gap-4">
				<div class="w-14 h-14 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] flex items-center justify-center text-lg font-bold select-none">
					{initials()}
				</div>
				<div>
					<p class="font-semibold text-[var(--fg)] text-base">
						{props.user.username ?? 'No username'}
					</p>
					<p class="text-sm text-[var(--fg-muted)]">{props.user.email}</p>
				</div>
			</div>
			<div class="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
				<div class="rounded-lg bg-[var(--bg)] border border-[var(--border)] px-3 py-2">
					<p class="text-xs text-[var(--fg-muted)] mb-0.5">Login method</p>
					<p class="font-medium text-[var(--fg)]">
						{props.user.githubId ? 'GitHub OAuth' : 'Email + Password'}
					</p>
				</div>
				<div class="rounded-lg bg-[var(--bg)] border border-[var(--border)] px-3 py-2">
					<p class="text-xs text-[var(--fg-muted)] mb-0.5">Email verified</p>
					<p class="font-medium text-[var(--fg)]">
						{props.user.verified ? '✅ Verified' : '⚠️ Unverified'}
					</p>
				</div>
				<div class="rounded-lg bg-[var(--bg)] border border-[var(--border)] px-3 py-2">
					<p class="text-xs text-[var(--fg-muted)] mb-0.5">Member since</p>
					<p class="font-medium text-[var(--fg)]">{joinDate()}</p>
				</div>
			</div>
		</Card>
	)
}

// ─── Email card ───────────────────────────────────────────────────────────────

function EmailCard(props: {user: UserProfile; onUpdate: () => void}) {
	const [email, setEmail] = createSignal(untrack(() => props.user.email))
	const [loading, setLoading] = createSignal(false)
	const [msg, setMsg] = createSignal<{type: 'ok' | 'err'; text: string} | null>(
		null,
	)

	async function submit(e: SubmitEvent) {
		e.preventDefault()
		if (email() === props.user.email) return
		setLoading(true)
		setMsg(null)
		try {
			await profile.updateEmail(email())
			setMsg({type: 'ok', text: 'Email updated successfully.'})
			props.onUpdate()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text: err instanceof Error ? err.message : 'Failed to update email.',
			})
		} finally {
			setLoading(false)
		}
	}

	return (
		<Card>
			<CardHeader
				title="Email Address"
				description="Change the email associated with your account."
			/>
			<form onSubmit={submit} class="mt-4 flex flex-col sm:flex-row gap-3">
				<Input
					label="Email"
					type="email"
					value={email()}
					onInput={e => setEmail(e.currentTarget.value)}
					class="flex-1"
				/>
				<Button
					type="submit"
					size="sm"
					loading={loading()}
					disabled={email() === props.user.email}
					class="self-end sm:self-auto"
				>
					Update
				</Button>
			</form>
			<Show when={msg()}>
				{m => (
					<p
						class={`mt-2 text-sm ${m().type === 'ok' ? 'text-green-500' : 'text-red-500'}`}
					>
						{m().text}
					</p>
				)}
			</Show>
		</Card>
	)
}

// ─── Password card ────────────────────────────────────────────────────────────

function PasswordCard(props: {hasPassword: boolean; onUpdate: () => void}) {
	const [current, setCurrent] = createSignal('')
	const [next, setNext] = createSignal('')
	const [confirm, setConfirm] = createSignal('')
	const [loading, setLoading] = createSignal(false)
	const [msg, setMsg] = createSignal<{type: 'ok' | 'err'; text: string} | null>(
		null,
	)

	async function submit(e: SubmitEvent) {
		e.preventDefault()
		if (next() !== confirm()) {
			setMsg({type: 'err', text: 'New passwords do not match.'})
			return
		}
		if (next().length < 8) {
			setMsg({type: 'err', text: 'Password must be at least 8 characters.'})
			return
		}
		setLoading(true)
		setMsg(null)
		try {
			await profile.updatePassword({
				currentPassword: props.hasPassword ? current() : undefined,
				newPassword: next(),
			})
			setMsg({type: 'ok', text: 'Password updated successfully.'})
			setCurrent('')
			setNext('')
			setConfirm('')
			props.onUpdate()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text: err instanceof Error ? err.message : 'Failed to update password.',
			})
		} finally {
			setLoading(false)
		}
	}

	return (
		<Card>
			<CardHeader
				title={props.hasPassword ? 'Change Password' : 'Set Password'}
				description={
					props.hasPassword
						? 'Update your account password.'
						: 'Set a password so you can also sign in with email.'
				}
			/>
			<form onSubmit={submit} class="mt-4 flex flex-col gap-3 max-w-sm">
				<Show when={props.hasPassword}>
					<Input
						label="Current password"
						type="password"
						value={current()}
						onInput={e => setCurrent(e.currentTarget.value)}
						autocomplete="current-password"
					/>
				</Show>
				<Input
					label="New password"
					type="password"
					value={next()}
					onInput={e => setNext(e.currentTarget.value)}
					autocomplete="new-password"
				/>
				<Input
					label="Confirm new password"
					type="password"
					value={confirm()}
					onInput={e => setConfirm(e.currentTarget.value)}
					autocomplete="new-password"
					error={
						confirm() && next() !== confirm()
							? 'Passwords do not match'
							: undefined
					}
				/>
				<Button type="submit" size="sm" loading={loading()} class="w-fit">
					{props.hasPassword ? 'Change password' : 'Set password'}
				</Button>
			</form>
			<Show when={msg()}>
				{m => (
					<p
						class={`mt-2 text-sm ${m().type === 'ok' ? 'text-green-500' : 'text-red-500'}`}
					>
						{m().text}
					</p>
				)}
			</Show>
		</Card>
	)
}

// ─── 2FA card ─────────────────────────────────────────────────────────────────

function TwoFACard(props: {totpEnabled: boolean; onUpdate: () => void}) {
	const [setup, setSetup] = createSignal<{secret: string; uri: string} | null>(
		null,
	)
	const [qrImg, setQrImg] = createSignal('')
	const [code, setCode] = createSignal('')
	const [loading, setLoading] = createSignal(false)
	const [msg, setMsg] = createSignal<{type: 'ok' | 'err'; text: string} | null>(
		null,
	)

	// Generate QR code from URI whenever setup changes
	createEffect(() => {
		const s = setup()
		if (!s?.uri) {
			setQrImg('')
			return
		}
		void (async () => {
			try {
				const QRCode = await import('qrcode')
				const url = await QRCode.default.toDataURL(s.uri, {
					width: 192,
					margin: 2,
				})
				setQrImg(url)
			} catch {
				// ignore
			}
		})()
	})

	async function startSetup() {
		setLoading(true)
		setMsg(null)
		try {
			const res = await profile.setup2fa()
			setSetup(res as {secret: string; uri: string})
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text: err instanceof Error ? err.message : 'Failed to start 2FA setup.',
			})
		} finally {
			setLoading(false)
		}
	}

	async function enable() {
		setLoading(true)
		setMsg(null)
		try {
			await profile.enable2fa(code())
			setMsg({type: 'ok', text: '2FA enabled successfully.'})
			setSetup(null)
			setCode('')
			props.onUpdate()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text:
					err instanceof Error
						? err.message
						: 'Invalid code. Please try again.',
			})
		} finally {
			setLoading(false)
		}
	}

	async function disable() {
		if (!code()) {
			setMsg({type: 'err', text: 'Enter your current 2FA code to disable.'})
			return
		}
		setLoading(true)
		setMsg(null)
		try {
			await profile.disable2fa(code())
			setMsg({type: 'ok', text: '2FA disabled.'})
			setCode('')
			props.onUpdate()
		} catch (err: unknown) {
			setMsg({
				type: 'err',
				text:
					err instanceof Error
						? err.message
						: 'Invalid code. Please try again.',
			})
		} finally {
			setLoading(false)
		}
	}

	return (
		<Card>
			<CardHeader
				title="Two-Factor Authentication"
				description="Add an extra layer of security to your account with TOTP (e.g. Google Authenticator)."
			/>

			<Show
				when={!props.totpEnabled}
				fallback={
					<div class="mt-4 flex flex-col gap-3 max-w-sm">
						<div class="flex items-center gap-2 text-sm text-green-500 font-medium">
							<svg class="size-4" fill="currentColor" viewBox="0 0 20 20">
								<path
									fill-rule="evenodd"
									d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
									clip-rule="evenodd"
								/>
							</svg>
							2FA is enabled on your account
						</div>
						<Input
							label="Current 2FA code"
							type="text"
							inputmode="numeric"
							pattern="[0-9]*"
							maxlength="6"
							value={code()}
							onInput={e => setCode(e.currentTarget.value)}
						/>
						<Button
							size="sm"
							variant="outline"
							class="w-fit text-red-500 border-red-500/30 hover:bg-red-500/10"
							loading={loading()}
							onClick={disable}
						>
							Disable 2FA
						</Button>
					</div>
				}
			>
				<div class="mt-4">
					<Show
						when={setup()}
						fallback={
							<div class="flex flex-col gap-3">
								<p class="text-sm text-[var(--fg-muted)]">
									2FA is not enabled. Use an authenticator app to scan a QR code
									and protect your account.
								</p>
								<Button
									size="sm"
									loading={loading()}
									onClick={startSetup}
									class="w-fit"
								>
									Set up 2FA
								</Button>
							</div>
						}
					>
						{s => (
							<div class="flex flex-col gap-4">
								<p class="text-sm text-[var(--fg-muted)]">
									Scan the QR code with your authenticator app, then enter the
									6-digit code to confirm.
								</p>
								<div class="flex flex-col sm:flex-row gap-6 items-start">
									<div class="flex flex-col items-center gap-2">
										<Show
											when={qrImg()}
											fallback={
												<div class="w-48 h-48 bg-[var(--bg)] border border-[var(--border)] rounded-lg flex items-center justify-center text-[var(--fg-muted)] text-sm">
													Generating QR...
												</div>
											}
										>
											<img
												src={qrImg()}
												alt="2FA QR Code"
												class="rounded-lg border border-[var(--border)] w-48 h-48"
											/>
										</Show>
										<p class="text-xs text-[var(--fg-muted)] text-center">
											Or enter code manually:
										</p>
										<code class="font-mono text-sm bg-[var(--bg)] border border-[var(--border)] rounded-md px-2 py-1 text-[var(--fg)] tracking-widest break-all text-center">
											{s().secret}
										</code>
									</div>
									<div class="flex flex-col gap-3 flex-1 max-w-xs">
										<Input
											label="Verification code"
											type="text"
											inputmode="numeric"
											pattern="[0-9]*"
											maxlength="6"
											value={code()}
											onInput={e => setCode(e.currentTarget.value)}
										/>
										<div class="flex gap-2">
											<Button size="sm" loading={loading()} onClick={enable}>
												Verify & Enable
											</Button>
											<Button
												size="sm"
												variant="ghost"
												onClick={() => {
													setSetup(null)
													setCode('')
													setMsg(null)
												}}
											>
												Cancel
											</Button>
										</div>
									</div>
								</div>
							</div>
						)}
					</Show>
				</div>
			</Show>

			<Show when={msg()}>
				{m => (
					<p
						class={`mt-3 text-sm ${m().type === 'ok' ? 'text-green-500' : 'text-red-500'}`}
					>
						{m().text}
					</p>
				)}
			</Show>
		</Card>
	)
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
	const [data, {refetch}] = createResource(() => profile.get())
	const [tab, setTab] = createSignal<'account' | 'security' | 'subscription'>(
		'account',
	)

	const user = () => data()?.user
	const tabClass = (value: 'account' | 'security' | 'subscription') =>
		`rounded-lg px-3 py-1.5 text-sm border transition-colors ${
			tab() === value
				? 'bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]'
				: 'bg-[var(--bg)] text-[var(--fg)] border-[var(--border)] hover:border-[var(--primary)]/40'
		}`

	return (
		<DashboardLayout>
			<div class="max-w-2xl">
				<h1 class="text-2xl font-bold text-[var(--fg)] mb-1">Profile</h1>
				<p class="text-sm text-[var(--fg-muted)] mb-6">
					Manage your account settings and security.
				</p>
				<div class="flex items-center gap-2 mb-6 flex-wrap">
					<button
						type="button"
						class={tabClass('account')}
						onClick={() => setTab('account')}
					>
						Account Info
					</button>
					<button
						type="button"
						class={tabClass('security')}
						onClick={() => setTab('security')}
					>
						Security
					</button>
					<button
						type="button"
						class={tabClass('subscription')}
						onClick={() => setTab('subscription')}
					>
						Subscription
					</button>
				</div>

				<Show
					when={user()}
					fallback={
						<div class="flex items-center gap-2 text-[var(--fg-muted)] text-sm p-8">
							<svg class="size-4 animate-spin" fill="none" viewBox="0 0 24 24">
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
							Loading profile...
						</div>
					}
				>
					{u => (
						<div class="flex flex-col gap-6">
							<Show when={tab() === 'account'}>
								<AccountCard user={u()} />
								<EmailCard user={u()} onUpdate={() => refetch()} />
								<NotificationsCard user={u()} onUpdate={() => refetch()} />
							</Show>
							<Show when={tab() === 'security'}>
								<PasswordCard
									hasPassword={u().hasPassword}
									onUpdate={() => refetch()}
								/>
								<TwoFACard
									totpEnabled={u().totpEnabled}
									onUpdate={() => refetch()}
								/>
							</Show>
							<Show when={tab() === 'subscription'}>
								<SubscriptionCard />
							</Show>
						</div>
					)}
				</Show>
			</div>
		</DashboardLayout>
	)
}
