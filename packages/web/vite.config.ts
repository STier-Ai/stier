import tailwindcss from '@tailwindcss/vite'
import solid from 'vite-plugin-solid'
import {defineConfig} from 'vite'
import path from 'path'

export default defineConfig({
	plugins: [solid(), tailwindcss()],
	resolve: {
		alias: {
			'~': path.resolve(__dirname, 'src'),
		},
	},
	build: {
		target: 'esnext',
		outDir: 'dist/public',
	},
})
