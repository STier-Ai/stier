import type {MonitorState, MonitorsState, StatusConfig} from './types'
import {renderToString} from 'react-dom/server'
import React from 'react'

interface RenderPageInput {
	config: StatusConfig
	state: MonitorsState
}

interface HistogramCell {
	day: string
	label: string
	tone: 'none' | 'ok' | 'fail'
}

const styles = `
:root {
  --bg: #f8fafc;
  --card: #ffffff;
  --text: #0f172a;
  --muted: #475569;
  --border: #e2e8f0;
  --ok: #16a34a;
  --fail: #f59e0b;
  --none: #cbd5e1;
}
html.dark {
  --bg: #0f172a;
  --card: #1e293b;
  --text: #e2e8f0;
  --muted: #94a3b8;
  --border: #334155;
  --none: #475569;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif;
  background: var(--bg);
  color: var(--text);
}
a { color: inherit; text-decoration: none; }
a:hover { text-decoration: underline; }
.container { max-width: 1080px; margin: 0 auto; padding: 1.5rem 1rem 2rem; }
.header {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1rem;
}
.title-wrap { display: flex; align-items: center; gap: 0.75rem; }
.title { margin: 0; font-size: 1.75rem; font-weight: 700; }
.controls { display: flex; gap: 0.5rem; align-items: center; }
.input, .button {
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  background: var(--card);
  color: var(--text);
  padding: 0.5rem 0.75rem;
}
.input { min-width: 220px; }
.status-banner {
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  background: var(--card);
}
.status-banner.ok { border-left: 4px solid var(--ok); }
.status-banner.fail { border-left: 4px solid var(--fail); }
.status-title { margin: 0; font-weight: 700; }
.status-meta { margin: 0.3rem 0 0; color: var(--muted); font-size: 0.9rem; }
.cards { display: grid; gap: 0.75rem; }
.card {
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  padding: 0.9rem 1rem;
  background: var(--card);
}
.card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}
.card-name { margin: 0; font-size: 1.1rem; font-weight: 600; }
.card-desc { margin: 0.4rem 0 0; color: var(--muted); font-size: 0.9rem; }
.badge {
  border-radius: 9999px;
  padding: 0.2rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 700;
  border: 1px solid var(--border);
  white-space: nowrap;
}
.badge.ok { color: var(--ok); }
.badge.fail { color: var(--fail); }
.badge.none { color: var(--muted); }
.histogram {
  margin-top: 0.8rem;
  display: grid;
  gap: 0.18rem;
  grid-template-columns: repeat(auto-fit, minmax(8px, 1fr));
}
.cell {
  height: 18px;
  border-radius: 3px;
  background: var(--none);
}
.cell.ok { background: var(--ok); }
.cell.fail { background: var(--fail); }
.card-meta {
  margin-top: 0.7rem;
  font-size: 0.85rem;
  color: var(--muted);
}
.footer {
  margin-top: 1rem;
  color: var(--muted);
  font-size: 0.85rem;
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}
`

const clientScript = `
(() => {
  const root = document.documentElement;
  const toggle = document.getElementById('theme-toggle');
  const filter = document.getElementById('monitor-filter');
  const cards = Array.from(document.querySelectorAll('[data-monitor-name]'));

  function applyTheme(theme) {
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem('status-page-theme', theme);
  }

  const saved = localStorage.getItem('status-page-theme');
  if (saved === 'dark' || saved === 'light') {
    applyTheme(saved);
  } else {
    applyTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }

  toggle?.addEventListener('click', () => {
    applyTheme(root.classList.contains('dark') ? 'light' : 'dark');
  });

  filter?.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const needle = target.value.trim().toLowerCase();
    for (const card of cards) {
      const name = (card.getAttribute('data-monitor-name') ?? '').toLowerCase();
      card.style.display = name.includes(needle) ? '' : 'none';
    }
  });
})();
`

function formatLastUpdate(time: number | undefined): string {
	if (!time) {
		return 'No checks have run yet.'
	}
	const formatted = new Intl.DateTimeFormat('en-US', {
		dateStyle: 'medium',
		timeStyle: 'short',
		timeZone: 'UTC',
	}).format(new Date(time))
	return `${formatted} UTC`
}

function getMonitorBadge(
	config: StatusConfig,
	monitorState: MonitorState | undefined,
): {label: string; tone: 'none' | 'ok' | 'fail'} {
	if (!monitorState?.lastCheck) {
		return {label: config.settings.monitorLabelNoData, tone: 'none'}
	}
	if (monitorState.lastCheck.operational) {
		return {label: config.settings.monitorLabelOperational, tone: 'ok'}
	}
	return {label: config.settings.monitorLabelNotOperational, tone: 'fail'}
}

function buildHistogramCells(
	config: StatusConfig,
	monitorState: MonitorState | undefined,
): HistogramCell[] {
	const cells: HistogramCell[] = []
	const cursor = new Date()
	cursor.setDate(cursor.getDate() - (config.settings.daysInHistogram - 1))

	for (
		let dayIndex = 0;
		dayIndex < config.settings.daysInHistogram;
		dayIndex += 1
	) {
		const day = cursor.toISOString().split('T')[0] ?? cursor.toISOString()
		const checked = Boolean(
			monitorState &&
			monitorState.firstCheck <= day &&
			monitorState.checks &&
			Object.prototype.hasOwnProperty.call(monitorState.checks, day),
		)
		const failedChecks = checked ? (monitorState?.checks[day]?.fails ?? 0) : 0
		let tone: HistogramCell['tone'] = 'none'
		let label = config.settings.dayInHistogramNoData

		if (monitorState && monitorState.firstCheck <= day) {
			if (failedChecks > 0) {
				tone = 'fail'
				label = `${failedChecks} ${config.settings.dayInHistogramNotOperational}`
			} else {
				tone = 'ok'
				label = config.settings.dayInHistogramOperational
			}
		}

		cells.push({day, label, tone})
		cursor.setDate(cursor.getDate() + 1)
	}

	return cells
}

function StatusPage({
	config,
	state,
}: {
	config: StatusConfig
	state: MonitorsState
}): React.JSX.Element {
	const overallTone = state.lastUpdate.allOperational ? 'ok' : 'fail'
	const overallLabel = state.lastUpdate.time
		? state.lastUpdate.allOperational
			? config.settings.allMonitorsOperational
			: config.settings.notAllMonitorsOperational
		: config.settings.monitorLabelNoData

	return (
		<html lang="en" className="light">
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width,initial-scale=1" />
				<title>{config.settings.title}</title>
				<style>{styles}</style>
			</head>
			<body>
				<div className="container">
					<header className="header">
						<div className="title-wrap">
							<span aria-hidden="true">🛰️</span>
							<h1 className="title">{config.settings.title}</h1>
						</div>
						<div className="controls">
							<input
								id="monitor-filter"
								className="input"
								type="search"
								placeholder="Filter monitors..."
								aria-label="Filter monitors"
							/>
							<button id="theme-toggle" className="button" type="button">
								Toggle theme
							</button>
						</div>
					</header>

					<section className={`status-banner ${overallTone}`}>
						<p className="status-title">{overallLabel}</p>
						<p className="status-meta">
							Last check: {formatLastUpdate(state.lastUpdate.time)} · Location:{' '}
							{state.lastUpdate.loc ?? 'unknown'}
						</p>
					</section>

					<main className="cards">
						{config.monitors.map(monitor => {
							const monitorState = state.monitors[monitor.id]
							const badge = getMonitorBadge(config, monitorState)
							const histogramCells = buildHistogramCells(config, monitorState)
							const lastCheckText = monitorState?.lastCheck
								? `${monitorState.lastCheck.status} ${monitorState.lastCheck.statusText}`
								: 'No checks yet'
							const method = monitor.method ?? 'GET'
							return (
								<article
									key={monitor.id}
									className="card"
									data-monitor-name={monitor.name}
								>
									<div className="card-head">
										<div>
											<h2 className="card-name">
												{monitor.linkable === false ? (
													<span>{monitor.name}</span>
												) : (
													<a
														href={monitor.url}
														target="_blank"
														rel="noreferrer"
													>
														{monitor.name}
													</a>
												)}
											</h2>
											{monitor.description ? (
												<p className="card-desc">{monitor.description}</p>
											) : null}
										</div>
										<span className={`badge ${badge.tone}`}>{badge.label}</span>
									</div>
									<div
										className="histogram"
										aria-label={`History for ${monitor.name}`}
									>
										{histogramCells.map(cell => (
											<div
												key={`${monitor.id}-${cell.day}`}
												className={`cell ${cell.tone}`}
												title={`${cell.day}: ${cell.label}`}
											/>
										))}
									</div>
									<p className="card-meta">
										{method} {monitor.url} · Last response: {lastCheckText}
									</p>
								</article>
							)
						})}
					</main>

					<footer className="footer">
						<span>Powered by Cloudflare Workers</span>
						<a
							href="https://github.com/eidam/cf-workers-status-page"
							target="_blank"
							rel="noreferrer"
						>
							Original inspiration
						</a>
					</footer>
				</div>
				<script dangerouslySetInnerHTML={{__html: clientScript}} />
			</body>
		</html>
	)
}

export function renderStatusPage(input: RenderPageInput): string {
	return `<!doctype html>${renderToString(
		<StatusPage config={input.config} state={input.state} />,
	)}`
}
