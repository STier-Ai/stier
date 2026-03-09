import {createSignal} from 'solid-js'

type Theme = 'dark' | 'light'

function getInitial(): Theme {
	if (typeof document === 'undefined') return 'dark'
	return (localStorage.getItem('theme') as Theme) ?? 'dark'
}

const [theme, setThemeSignal] = createSignal<Theme>(getInitial())

export {theme}

export function setTheme(t: Theme) {
	setThemeSignal(t)
	if (typeof document !== 'undefined') {
		document.documentElement.setAttribute('data-theme', t)
		localStorage.setItem('theme', t)
	}
}

export function toggleTheme() {
	setTheme(theme() === 'dark' ? 'light' : 'dark')
}
