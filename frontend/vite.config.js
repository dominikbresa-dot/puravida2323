import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { defineConfig } from 'vite';

// Die Oberfläche wird als statische App gebaut und später direkt von PocketBase ausgeliefert.
export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter({
				pages: '../backend/pb_public',
				assets: '../backend/pb_public',
				fallback: 'index.html'
			})
		})
	],
	server: {
		// In der Entwicklung leitet Vite API-Anfragen an PocketBase weiter
		proxy: {
			'/api': 'http://127.0.0.1:8090',
			'/_': 'http://127.0.0.1:8090'
		}
	}
});
