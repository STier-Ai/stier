export interface StatusSettings {
	title: string
	url: string
	logo?: string
	daysInHistogram: number
	collectResponseTimes: boolean
	userAgent: string
	allMonitorsOperational: string
	notAllMonitorsOperational: string
	monitorLabelOperational: string
	monitorLabelNotOperational: string
	monitorLabelNoData: string
	dayInHistogramNoData: string
	dayInHistogramOperational: string
	dayInHistogramNotOperational: string
}

export interface MonitorConfig {
	id: string
	name: string
	description?: string
	url: string
	method?: string
	expectStatus?: number
	followRedirect?: boolean
	linkable?: boolean
	/** Name of the service binding in Env to use instead of global fetch() */
	serviceBinding?: keyof Env
}

export interface StatusConfig {
	settings: StatusSettings
	monitors: MonitorConfig[]
}

export interface MonitorLastCheck {
	status: number
	statusText: string
	operational: boolean
	checkedAt: number
	responseTimeMs: number
}

export interface MonitorLocationStats {
	n: number
	ms: number
	a: number
}

export interface MonitorDayState {
	fails: number
	res: Record<string, MonitorLocationStats>
}

export interface MonitorState {
	firstCheck: string
	lastCheck: MonitorLastCheck | undefined
	checks: Record<string, MonitorDayState>
}

export interface LastUpdateState {
	allOperational: boolean
	time?: number
	loc?: string
}

export interface MonitorsState {
	lastUpdate: LastUpdateState
	monitors: Record<string, MonitorState>
}

export interface StatusApiResponse {
	config: StatusConfig
	state: MonitorsState
}

export interface Env {
	KV_STATUS_PAGE: KVNamespace
	// Service bindings for same-account Worker health checks (avoids error 1042)
	API_SERVICE: Fetcher
	GATEWAY_SERVICE: Fetcher
	WEB_SERVICE: Fetcher
	SECRET_SLACK_WEBHOOK_URL?: string
	SECRET_DISCORD_WEBHOOK_URL?: string
	SECRET_TELEGRAM_API_TOKEN?: string
	SECRET_TELEGRAM_CHAT_ID?: string
}
