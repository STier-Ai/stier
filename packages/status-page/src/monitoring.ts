import type {
	Env,
	MonitorConfig,
	MonitorState,
	MonitorsState,
	StatusSettings,
} from './types'
import {statusConfig} from './config'

const KV_DATA_KEY = 'monitors_data_v1_1'

function toIsoDate(date: Date): string {
	return date.toISOString().split('T')[0] ?? date.toISOString()
}

function getTodayIsoDate(): string {
	return toIsoDate(new Date())
}

function getCutoffIsoDate(daysInHistogram: number): string {
	const date = new Date()
	date.setDate(date.getDate() - daysInHistogram)
	return toIsoDate(date)
}

function isConfiguredSecret(secret: string | undefined): secret is string {
	return Boolean(secret && secret !== 'default-gh-action-secret')
}

function createInitialMonitorState(checkDay: string): MonitorState {
	return {
		firstCheck: checkDay,
		lastCheck: undefined,
		checks: {},
	}
}

function createInitialMonitorsState(): MonitorsState {
	return {
		lastUpdate: {allOperational: true},
		monitors: {},
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null
}

function normalizeMonitorsState(value: unknown): MonitorsState | undefined {
	if (!isRecord(value)) {
		return undefined
	}

	const lastUpdateValue = isRecord(value.lastUpdate) ? value.lastUpdate : {}
	const monitorsValue = isRecord(value.monitors) ? value.monitors : {}

	const lastUpdate = {
		allOperational:
			typeof lastUpdateValue.allOperational === 'boolean'
				? lastUpdateValue.allOperational
				: true,
		time:
			typeof lastUpdateValue.time === 'number'
				? lastUpdateValue.time
				: undefined,
		loc:
			typeof lastUpdateValue.loc === 'string' ? lastUpdateValue.loc : undefined,
	}

	const monitors: MonitorsState['monitors'] = {}
	for (const [monitorId, monitorStateValue] of Object.entries(monitorsValue)) {
		if (!isRecord(monitorStateValue)) {
			continue
		}

		const checksValue = isRecord(monitorStateValue.checks)
			? monitorStateValue.checks
			: {}
		const checks: MonitorState['checks'] = {}

		for (const [day, dayStateValue] of Object.entries(checksValue)) {
			if (!isRecord(dayStateValue)) {
				continue
			}

			const responsesValue = isRecord(dayStateValue.res)
				? dayStateValue.res
				: {}
			const responses: MonitorState['checks'][string]['res'] = {}

			for (const [location, responseValue] of Object.entries(responsesValue)) {
				if (!isRecord(responseValue)) {
					continue
				}

				const count = typeof responseValue.n === 'number' ? responseValue.n : 0
				const totalMs =
					typeof responseValue.ms === 'number' ? responseValue.ms : 0
				const average =
					typeof responseValue.a === 'number' ? responseValue.a : 0
				responses[location] = {n: count, ms: totalMs, a: average}
			}

			checks[day] = {
				fails:
					typeof dayStateValue.fails === 'number' ? dayStateValue.fails : 0,
				res: responses,
			}
		}

		const lastCheckValue = isRecord(monitorStateValue.lastCheck)
			? monitorStateValue.lastCheck
			: undefined

		monitors[monitorId] = {
			firstCheck:
				typeof monitorStateValue.firstCheck === 'string'
					? monitorStateValue.firstCheck
					: getTodayIsoDate(),
			lastCheck: lastCheckValue
				? {
						status:
							typeof lastCheckValue.status === 'number'
								? lastCheckValue.status
								: 0,
						statusText:
							typeof lastCheckValue.statusText === 'string'
								? lastCheckValue.statusText
								: 'Unknown',
						operational:
							typeof lastCheckValue.operational === 'boolean'
								? lastCheckValue.operational
								: false,
						checkedAt:
							typeof lastCheckValue.checkedAt === 'number'
								? lastCheckValue.checkedAt
								: Date.now(),
						responseTimeMs:
							typeof lastCheckValue.responseTimeMs === 'number'
								? lastCheckValue.responseTimeMs
								: 0,
					}
				: undefined,
			checks,
		}
	}

	return {lastUpdate, monitors}
}

export async function getKVMonitors(
	env: Env,
): Promise<MonitorsState | undefined> {
	const rawValue = await env.KV_STATUS_PAGE.get(KV_DATA_KEY)
	if (!rawValue) {
		return undefined
	}

	try {
		const parsed = JSON.parse(rawValue) as unknown
		return normalizeMonitorsState(parsed)
	} catch {
		return undefined
	}
}

export async function setKVMonitors(
	env: Env,
	state: MonitorsState,
): Promise<void> {
	await env.KV_STATUS_PAGE.put(KV_DATA_KEY, JSON.stringify(state))
}

function getOperationalLabel(
	settings: StatusSettings,
	operational: boolean,
): string {
	return operational
		? settings.monitorLabelOperational
		: settings.monitorLabelNotOperational
}

async function notifySlack(
	env: Env,
	monitor: MonitorConfig,
	operational: boolean,
): Promise<void> {
	if (!isConfiguredSecret(env.SECRET_SLACK_WEBHOOK_URL)) {
		return
	}

	const payload = {
		attachments: [
			{
				fallback: `Monitor ${monitor.name} changed status to ${getOperationalLabel(
					statusConfig.settings,
					operational,
				)}`,
				color: operational ? '#36a64f' : '#f2c744',
				blocks: [
					{
						type: 'section',
						text: {
							type: 'mrkdwn',
							text: `Monitor *${
								monitor.name
							}* changed status to *${getOperationalLabel(
								statusConfig.settings,
								operational,
							)}*`,
						},
					},
					{
						type: 'context',
						elements: [
							{
								type: 'mrkdwn',
								text: `${operational ? ':white_check_mark:' : ':x:'} \`${
									monitor.method ?? 'GET'
								} ${monitor.url}\` - :eyes: <${
									statusConfig.settings.url
								}|Status Page>`,
							},
						],
					},
				],
			},
		],
	}

	await fetch(env.SECRET_SLACK_WEBHOOK_URL, {
		method: 'POST',
		headers: {'Content-Type': 'application/json'},
		body: JSON.stringify(payload),
	})
}

async function notifyDiscord(
	env: Env,
	monitor: MonitorConfig,
	operational: boolean,
): Promise<void> {
	if (!isConfiguredSecret(env.SECRET_DISCORD_WEBHOOK_URL)) {
		return
	}

	const payload = {
		username: statusConfig.settings.title,
		avatar_url: statusConfig.settings.logo
			? `${statusConfig.settings.url}/${statusConfig.settings.logo}`
			: undefined,
		embeds: [
			{
				title: `${monitor.name} is ${getOperationalLabel(
					statusConfig.settings,
					operational,
				)} ${operational ? ':white_check_mark:' : ':x:'}`,
				description: `\`${monitor.method ?? 'GET'} ${
					monitor.url
				}\` - :eyes: [Status Page](${statusConfig.settings.url})`,
				color: operational ? 3581519 : 13632027,
			},
		],
	}

	await fetch(env.SECRET_DISCORD_WEBHOOK_URL, {
		method: 'POST',
		headers: {'Content-Type': 'application/json'},
		body: JSON.stringify(payload),
	})
}

function getTelegramMessage(
	monitor: MonitorConfig,
	operational: boolean,
): string {
	const escapedName = monitor.name.replaceAll('-', '\\-')
	const method = monitor.method ?? 'GET'
	const label = getOperationalLabel(statusConfig.settings, operational)
	return `Monitor *${escapedName}* changed status to *${label}*
${operational ? '✅' : '❌'} \`${method} ${
		monitor.url
	}\` \\- 👀 [Status Page](${statusConfig.settings.url})`
}

async function notifyTelegram(
	env: Env,
	monitor: MonitorConfig,
	operational: boolean,
): Promise<void> {
	if (
		!isConfiguredSecret(env.SECRET_TELEGRAM_API_TOKEN) ||
		!isConfiguredSecret(env.SECRET_TELEGRAM_CHAT_ID)
	) {
		return
	}

	const payload = new FormData()
	payload.append('chat_id', env.SECRET_TELEGRAM_CHAT_ID)
	payload.append('parse_mode', 'MarkdownV2')
	payload.append('text', getTelegramMessage(monitor, operational))

	const telegramUrl = `https://api.telegram.org/bot${env.SECRET_TELEGRAM_API_TOKEN}/sendMessage`
	await fetch(telegramUrl, {
		method: 'POST',
		body: payload,
	})
}

async function getCheckLocation(): Promise<string> {
	try {
		const response = await fetch('https://cloudflare-dns.com/dns-query', {
			method: 'OPTIONS',
		})
		const cfRay = response.headers.get('cf-ray')
		if (!cfRay) {
			return 'UNKNOWN'
		}
		const [, location] = cfRay.split('-')
		return location ?? 'UNKNOWN'
	} catch {
		return 'UNKNOWN'
	}
}

function ensureMonitorDayState(
	monitorState: MonitorState,
	checkDay: string,
): MonitorState['checks'][string] {
	if (!monitorState.checks[checkDay]) {
		monitorState.checks[checkDay] = {fails: 0, res: {}}
	}
	return monitorState.checks[checkDay]
}

function pruneOldChecks(state: MonitorsState): void {
	const allowedMonitorIds = new Set(
		statusConfig.monitors.map(monitor => monitor.id),
	)
	const cutoffDate = getCutoffIsoDate(statusConfig.settings.daysInHistogram)

	for (const monitorId of Object.keys(state.monitors)) {
		if (!allowedMonitorIds.has(monitorId)) {
			delete state.monitors[monitorId]
			continue
		}

		const monitorState = state.monitors[monitorId]
		if (!monitorState) {
			continue
		}
		const checks = monitorState.checks
		for (const checkDay of Object.keys(checks)) {
			if (checkDay < cutoffDate) {
				delete checks[checkDay]
			}
		}
	}
}

export async function processCronTrigger(
	env: Env,
	ctx: ExecutionContext,
): Promise<void> {
	const checkLocation = await getCheckLocation()
	const checkDay = getTodayIsoDate()
	const monitorsState =
		(await getKVMonitors(env)) ?? createInitialMonitorsState()

	monitorsState.lastUpdate.allOperational = true

	for (const monitor of statusConfig.monitors) {
		if (!monitorsState.monitors[monitor.id]) {
			monitorsState.monitors[monitor.id] = createInitialMonitorState(checkDay)
		}
		const monitorState = monitorsState.monitors[monitor.id]
		if (!monitorState) {
			continue
		}

		const expectedStatus = monitor.expectStatus ?? 200
		const requestInit: RequestInit = {
			method: monitor.method ?? 'GET',
			redirect: monitor.followRedirect ? 'follow' : 'manual',
			headers: {
				'User-Agent': statusConfig.settings.userAgent,
			},
		}

		const requestStartTime = Date.now()
		let status = 0
		let statusText = 'Request failed'
		let operational = false

		try {
			// Use service binding for same-account workers to avoid error 1042
			// (Cloudflare blocks Worker→workers.dev HTTP fetch with error code 1042)
			const fetcher =
				monitor.serviceBinding != null ? env[monitor.serviceBinding] : null
			const response =
				fetcher instanceof Object && 'fetch' in fetcher
					? await (fetcher as Fetcher).fetch(monitor.url, requestInit)
					: await fetch(monitor.url, requestInit)
			status = response.status
			statusText = response.statusText
			operational = response.status === expectedStatus
		} catch (error) {
			if (error instanceof Error && error.message) {
				statusText = error.message
			}
		}

		const responseTimeMs = Math.round(Date.now() - requestStartTime)
		const previousOperational = monitorState.lastCheck?.operational
		const monitorStatusChanged =
			previousOperational !== undefined && previousOperational !== operational

		monitorState.lastCheck = {
			status,
			statusText,
			operational,
			checkedAt: Date.now(),
			responseTimeMs,
		}

		if (monitorStatusChanged) {
			ctx.waitUntil(notifySlack(env, monitor, operational))
			ctx.waitUntil(notifyTelegram(env, monitor, operational))
			ctx.waitUntil(notifyDiscord(env, monitor, operational))
		}

		if (statusConfig.settings.collectResponseTimes || !operational) {
			ensureMonitorDayState(monitorState, checkDay)
		}

		if (statusConfig.settings.collectResponseTimes && operational) {
			const dayState = ensureMonitorDayState(monitorState, checkDay)
			if (!dayState.res[checkLocation]) {
				dayState.res[checkLocation] = {n: 0, ms: 0, a: 0}
			}

			const locationState = dayState.res[checkLocation]
			if (!locationState) {
				continue
			}
			locationState.n += 1
			locationState.ms += responseTimeMs
			locationState.a = Math.round(locationState.ms / locationState.n)
		} else if (!operational) {
			monitorsState.lastUpdate.allOperational = false
			const dayState = ensureMonitorDayState(monitorState, checkDay)
			if (monitorStatusChanged || dayState.fails === 0) {
				dayState.fails += 1
			}
		}
	}

	pruneOldChecks(monitorsState)
	monitorsState.lastUpdate.time = Date.now()
	monitorsState.lastUpdate.loc = checkLocation

	await setKVMonitors(env, monitorsState)
}
