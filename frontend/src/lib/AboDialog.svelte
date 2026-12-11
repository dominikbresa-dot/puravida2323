<script>
	import { pb } from '#lib/pb.js';
	import Icon from '#lib/Icon.svelte';

	let { onclose } = $props();
	let dialog;
	let path = $state('');
	let copied = $state(false);
	let error = $state('');

	const httpsUrl = $derived(path ? window.location.origin + path : '');
	const webcalUrl = $derived(httpsUrl.replace(/^https?:/, 'webcal:'));

	async function load(fresh = false) {
		error = '';
		try {
			const res = await pb.send('/api/ical-link' + (fresh ? '?neu=1' : ''), { method: 'GET' });
			path = res.path;
		} catch {
			error = 'Link konnte nicht geladen werden.';
		}
	}

	$effect(() => {
		dialog.showModal();
		load();
	});

	async function copy() {
		await navigator.clipboard.writeText(httpsUrl);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="abo-title">
	<div class="body">
		<header>
			<h2 id="abo-title">Kalender aufs Handy</h2>
			<button type="button" class="x" onclick={() => dialog.close()} aria-label="Schließen"><Icon name="close" /></button>
		</header>
		<p>Mit diesem persönlichen Link erscheinen alle Termine und deine fälligen Aufgaben im Kalender deines Handys oder Computers. Er aktualisiert sich etwa stündlich. Aufgaben erinnern dich am Fälligkeitstag um 8 Uhr.</p>

		{#if error}<p class="err" role="alert">{error}</p>{/if}
		{#if path}
			<div class="link">
				<code>{httpsUrl}</code>
				<button class="btn ghost" onclick={copy}>{copied ? 'Kopiert' : 'Kopieren'}</button>
			</div>
			<a class="btn mint" href={webcalUrl}>Jetzt abonnieren</a>

			<details>
				<summary>So geht es auf dem iPhone</summary>
				<p>Einstellungen › Kalender › Accounts › Account hinzufügen › Andere › Kalenderabo hinzufügen. Link einfügen, fertig.</p>
			</details>
			<details>
				<summary>So geht es mit Android oder Google Kalender</summary>
				<p>Am Computer calendar.google.com öffnen › links bei „Weitere Kalender“ auf + › Per URL. Link einfügen. Der Kalender erscheint dann auch in der Handy-App.</p>
			</details>
			<details>
				<summary>So geht es mit Outlook</summary>
				<p>Kalender › Kalender hinzufügen › Aus dem Internet abonnieren. Link einfügen.</p>
			</details>

			<p class="small">Der Link ist wie ein Schlüssel. Nicht weitergeben. Falls er doch in falsche Hände geraten ist:
				<button class="linkbtn" onclick={() => load(true)}>neuen Link erzeugen</button> (der alte funktioniert dann nicht mehr).</p>
		{/if}
	</div>
</dialog>

<style>
	dialog { border: 0; border-radius: 22px; padding: 0; width: min(560px, calc(100vw - 24px)); }
	dialog::backdrop { background: rgba(18, 36, 29, 0.55); }
	.body { padding: 26px; display: flex; flex-direction: column; gap: 14px; }
	header { display: flex; align-items: center; justify-content: space-between; }
	h2 { font-size: 22px; }
	p { margin: 0; }
	.x { width: 44px; height: 44px; border: 0; background: var(--ground); border-radius: 10px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
	.link { display: flex; gap: 8px; align-items: center; background: var(--ground); border-radius: 12px; padding: 8px 8px 8px 12px; }
	code { flex: 1; font-size: 12px; overflow-wrap: anywhere; }
	details { background: #f6f7f4; border-radius: 10px; padding: 10px 14px; }
	summary { cursor: pointer; font-weight: 600; min-height: 28px; }
	details p { margin-top: 8px; color: var(--muted); font-size: 14px; }
	.small { font-size: 13px; color: var(--muted); }
	.linkbtn { border: 0; background: none; padding: 0; color: var(--green-ink); font-weight: 600; text-decoration: underline; cursor: pointer; font-size: 13px; }
	.err { background: var(--late-bg); color: var(--late-ink); padding: 10px 12px; border-radius: 10px; font-weight: 600; }
</style>
