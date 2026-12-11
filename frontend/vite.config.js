import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { defineConfig } from 'vite';

// Demo-Build (VITE_DEMO=1): läuft ohne Server, Daten im Browser, Adressen mit # statt echter Pfade
const DEMO = process.env.VITE_DEMO === '1';
const ROUTES = 'aufgaben|kalender|kontakte|notizen|dateien|projekte|protokolle|login';

// Im Demo-Build interne Links von "/seite" auf "#/seite" umschreiben
function hashLinks() {
	return {
		name: 'demo-hash-links',
		enforce: 'pre',
		transform(code, id) {
			if (!DEMO || !id.includes('/src/') || !/\.(svelte|js)$/.test(id) || id.includes('/lib/demo/')) return;
			const out = code
				.replace(new RegExp(`(["'\`])/(${ROUTES})\\b`, 'g'), '$1#/$2')
				.replace(/href="\/"/g, 'href="#/"')
				.replace(/href: '\/'/g, "href: '#/'")
				.replace(/goto\('\/'/g, "goto('#/'");
			return { code: out, map: null };
		}
	};
}

// Die Oberfläche wird als statische App gebaut und später direkt von PocketBase ausgeliefert.
export default defineConfig({
	plugins: [
		hashLinks(),
		sveltekit({
			adapter: adapter({
				pages: DEMO ? process.env.DEMO_OUT : '../backend/pb_public',
				assets: DEMO ? process.env.DEMO_OUT : '../backend/pb_public',
				fallback: 'index.html'
			}),
			...(DEMO ? { router: { type: 'hash' }, appDir: 'app' } : {})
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
