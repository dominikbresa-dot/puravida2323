# Hinweise für Claude

- Nutzer: Dominik (Coach, Mediengestalter, Anfänger in der Entwicklung). Antworten auf Deutsch, kurz, Technik einfach erklären.
- Stack: PocketBase 0.40 (backend/, JS-Migrationen in pb_migrations, Hooks in pb_hooks) + SvelteKit 3 / Svelte 5 Runes (frontend/).
- SvelteKit 3: Konfiguration steht in `vite.config.js` (kein svelte.config.js), Alias `#lib/...` mit Dateiendung, `$app/state` statt `$app/stores`.
- Frontend ist eine SPA (ssr = false) und wird mit adapter-static nach `backend/pb_public` gebaut.
- Gemeinsamer Zustand und Realtime: `frontend/src/lib/store.svelte.js`.
- Design: Farben und Schriften in `frontend/src/app.css` (Dunkelgrün #12241D, Mint #3DD68C, Inter + Space Grotesk, lokal via @fontsource).
- Alle Texte in der Oberfläche auf Deutsch, Touch-Ziele mindestens 44 px.
- Neue Datenfelder immer per Migration in `backend/pb_migrations/`, nie nur im Admin-UI.
