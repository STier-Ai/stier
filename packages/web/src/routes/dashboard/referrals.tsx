import {DashboardLayout} from '~/components/layout/DashboardLayout'
import {createResource, createSignal, For, Show} from 'solid-js'
import {referrals, type ReferralStats} from '~/lib/api'
import {CardHeader, Card} from '~/components/ui/Card'
import {Button} from '~/components/ui/Button'

function CopyButton(props: {text: string}) {
	const [copied, setCopied] = createSignal(false)

	async function copy() {
		await navigator.clipboard.writeText(props.text)
		setCopied(true)
		setTimeout(() => setCopied(false), 2000)
	}

	return (
		<Button size="sm" variant="outline" onClick={copy}>
			{copied() ? '✓ Copied' : 'Copy'}
		</Button>
	)
}

export default function ReferralsPage() {
	const [data] = createResource(() => referrals.stats())

	const stats = () => data() as ReferralStats | undefined

	return (
		<DashboardLayout>
			<div class="max-w-2xl">
				<h1 class="text-2xl font-bold text-[var(--fg)] mb-1">Referrals</h1>
				<p class="text-sm text-[var(--fg-muted)] mb-6">
					Invite friends and earn rewards when they sign up.
				</p>

				<Show
					when={stats()}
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
							Loading...
						</div>
					}
				>
					{s => {
						const shareLink = () =>
							s().shareUrl ??
							`${window.location.origin}/auth/register?ref=${s().referralCode}`

						return (
							<div class="flex flex-col gap-6">
								{/* Your referral link */}
								<Card>
									<CardHeader
										title="Your Referral Link"
										description="Share this link with friends. You earn rewards when they sign up."
									/>
									<div class="mt-4 flex flex-col gap-3">
										<div class="flex items-center gap-2">
											<input
												type="text"
												readOnly
												class="flex-1 font-mono text-sm bg-[var(--bg)] border border-[var(--border)] rounded-lg px-3 py-2 text-[var(--fg)] outline-none cursor-text"
												value={shareLink()}
											/>
											<CopyButton text={shareLink()} />
										</div>
										<p class="text-xs text-[var(--fg-muted)]">
											Your code:{' '}
											<strong class="text-[var(--fg)] font-mono">
												{s().referralCode}
											</strong>
										</p>
									</div>
								</Card>

								{/* Stats */}
								<Card>
									<CardHeader
										title="Your Stats"
										description="Track how many people you've referred."
									/>
									<div class="mt-4 grid grid-cols-2 gap-3">
										<div class="rounded-lg bg-[var(--bg)] border border-[var(--border)] px-4 py-3">
											<p class="text-xs text-[var(--fg-muted)] mb-1">
												Total referrals
											</p>
											<p class="text-2xl font-bold text-[var(--fg)]">
												{s().stats.total}
											</p>
										</div>
										<div class="rounded-lg bg-[var(--bg)] border border-[var(--border)] px-4 py-3">
											<p class="text-xs text-[var(--fg-muted)] mb-1">
												Rewards granted
											</p>
											<p class="text-2xl font-bold text-[var(--fg)]">
												{s().stats.rewarded}
											</p>
										</div>
									</div>

									{/* Progress to next tier */}
									<Show when={s().nextTier}>
										{tier => (
											<div class="mt-4">
												<div class="flex justify-between text-xs text-[var(--fg-muted)] mb-1">
													<span>Progress to next reward</span>
													<span>
														{s().stats.total} / {tier().referrals} referrals
													</span>
												</div>
												<div class="h-2 bg-[var(--border)] rounded-full overflow-hidden">
													<div
														class="h-full bg-[var(--primary)] rounded-full transition-all"
														style={`width: ${Math.min(100, (s().stats.total / tier().referrals) * 100)}%`}
													/>
												</div>
												<p class="mt-1.5 text-xs text-[var(--fg-muted)]">
													{tier().referrals - s().stats.total} more referral
													{tier().referrals - s().stats.total !== 1
														? 's'
														: ''}{' '}
													until{' '}
													<strong class="text-[var(--fg)]">
														{tier().reward}
													</strong>
												</p>
											</div>
										)}
									</Show>
								</Card>

								{/* Reward tiers */}
								<Card>
									<CardHeader
										title="Reward Tiers"
										description="The more you refer, the bigger the rewards."
									/>
									<div class="mt-4 flex flex-col gap-2">
										<For each={s().tiers}>
											{tier => {
												const achieved = () => s().stats.total >= tier.referrals
												return (
													<div
														class={`flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors ${achieved() ? 'border-[var(--primary)] bg-[var(--primary)]/5' : 'border-[var(--border)] bg-[var(--bg)]'}`}
													>
														<div
															class={`size-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${achieved() ? 'bg-[var(--primary)] text-[var(--primary-fg)]' : 'bg-[var(--border)] text-[var(--fg-muted)]'}`}
														>
															{tier.referrals}
														</div>
														<div class="flex-1">
															<p class="text-sm font-medium text-[var(--fg)]">
																{tier.referrals} referral
																{tier.referrals !== 1 ? 's' : ''}
															</p>
															<p class="text-xs text-[var(--fg-muted)]">
																{tier.reward}
															</p>
														</div>
														<Show when={achieved()}>
															<span class="text-xs text-[var(--primary)] font-medium">
																✓ Unlocked
															</span>
														</Show>
													</div>
												)
											}}
										</For>
									</div>
								</Card>
							</div>
						)
					}}
				</Show>
			</div>
		</DashboardLayout>
	)
}
