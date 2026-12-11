<script>
	import { goto } from '$app/navigation';
	import { pb, DEMO } from '#lib/pb.js';
	import { app, saveRecord } from '#lib/store.svelte.js';
	import { pdfToText, parseProtocol } from '#lib/protocol.js';
	import { fromInputDate, allDayDate } from '#lib/dates.js';
	import Icon from '#lib/Icon.svelte';

	let busy = $state('');
	let error = $state('');
	let dragging = $state(false);
	let picker = $state();

	async function handle(file) {
		error = '';
		if (!file) return;
		if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
			error = 'Bitte eine PDF-Datei hochladen.';
			return;
		}
		try {
			busy = 'PDF wird gelesen …';
			const text = await pdfToText(file);
			if (text.replace(/\s/g, '').length < 40) {
				error = 'In dieser PDF steht kein lesbarer Text (vermutlich ein Scan). Bitte das Protokoll als Text-PDF exportieren.';
				busy = '';
				return;
			}
			busy = 'Aufgaben werden erkannt …';
			const r = parseProtocol(text, app.users);
			busy = 'Wird gespeichert …';
			const form = new FormData();
			form.append('title', r.title || file.name.replace(/\.pdf$/i, ''));
			if (r.date) form.append('meeting_date', fromInputDate(r.date));
			form.append('participants', r.participants);
			form.append('text', text.slice(0, 300000));
			form.append('summary', r.summary);
			form.append('items', JSON.stringify({ format: r.format, decisions: r.decisions, next: r.next, list: r.items }));
			form.append('pdf', file);
			const rec = await saveRecord('protocols', form);
			goto(`/protokolle/${rec.id}`);
		} catch (err) {
			console.error(err);
			error = 'Das hat nicht geklappt: ' + (err?.message || 'unbekannter Fehler');
		} finally {
			busy = '';
		}
	}

	// Demo: das Kontora-Protokoll vom 10.12. als Beispiel einlesen
	async function loadExample() {
		const res = await fetch(new URL('demo/Protokoll_Wochencall.pdf', document.baseURI));
		const blob = await res.blob();
		handle(new File([blob], 'Protokoll_Wochencall.pdf', { type: 'application/pdf' }));
	}

	function onDrop(e) {
		e.preventDefault();
		dragging = false;
		handle(e.dataTransfer?.files?.[0]);
	}

	function fmt(v) {
		const s = allDayDate(v);
		return s ? new Date(s + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
	}
</script>

<svelte:head><title>Protokolle · SynerGrow</title></svelte:head>

<header class="top">
	<div>
		<h1>Protokolle</h1>
		<p class="muted">Wochencall hochladen, Aufgaben prüfen, fertig.</p>
	</div>
</header>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="drop"
	class:dragging
	ondragover={(e) => (e.preventDefault(), (dragging = true))}
	ondragleave={() => (dragging = false)}
	ondrop={onDrop}
>
	<span class="ic"><Icon name="doc" size={30} /></span>
	{#if busy}
		<strong>{busy}</strong>
		<span class="spinner" aria-hidden="true"></span>
	{:else}
		<strong>Protokoll als PDF hierher ziehen</strong>
		<span class="muted">zum Beispiel aus Kontora. Daraus werden Aufgaben mit Person, Frist und Erinnerung, die du vorher prüfst.</span>
		<span class="btns">
			<button class="btn mint" onclick={() => picker.click()}><Icon name="upload" size={18} /> PDF auswählen</button>
			{#if DEMO}
				<button class="btn ghost" onclick={loadExample}>Beispielprotokoll laden</button>
			{/if}
		</span>
	{/if}
	<input bind:this={picker} type="file" accept="application/pdf,.pdf" hidden onchange={(e) => { handle(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
	{#if error}<p class="err" role="alert">{error}</p>{/if}
</div>

<section class="list">
	{#each app.protocols as p (p.id)}
		<a class="card item" href="/protokolle/{p.id}">
			<span class="date">
				<b>{p.meeting_date ? new Date(allDayDate(p.meeting_date) + 'T12:00:00').getDate() : '–'}</b>
				<small>{p.meeting_date ? new Date(allDayDate(p.meeting_date) + 'T12:00:00').toLocaleDateString('de-DE', { month: 'short' }) : ''}</small>
			</span>
			<span class="info">
				<span class="t">{p.title}</span>
				<span class="muted small">{fmt(p.meeting_date || p.created)}{p.participants ? ` · ${p.participants}` : ''}</span>
			</span>
			{#if p.status === 'ausgewertet'}
				<span class="pill done">{p.task_count} Aufgaben angelegt</span>
			{:else}
				<span class="pill today">Prüfen</span>
			{/if}
			<Icon name="chevron" size={18} />
		</a>
	{:else}
		<p class="muted none">Noch keine Protokolle hochgeladen.</p>
	{/each}
</section>

<style>
	.top { margin-bottom: 20px; }
	h1 { font-size: 34px; }
	.top p { margin: 4px 0 0; }
	.drop { border: 2px dashed #c7d3cb; border-radius: 22px; background: #fff; padding: 36px 24px; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; margin-bottom: 24px; transition: background 0.15s; }
	.drop.dragging { background: var(--mint-soft); border-color: var(--mint); }
	.drop strong { font-family: var(--display); font-size: 20px; }
	.drop .muted { max-width: 520px; }
	.ic { width: 64px; height: 64px; border-radius: 18px; background: var(--forest); color: var(--mint); display: flex; align-items: center; justify-content: center; }
	.err { color: var(--late-ink); margin: 6px 0 0; }
	.btns { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
	.spinner { width: 28px; height: 28px; border-radius: 50%; border: 3px solid var(--mint-soft); border-top-color: var(--mint); animation: spin 0.8s linear infinite; }
	@keyframes spin { to { transform: rotate(360deg); } }
	.list { display: flex; flex-direction: column; gap: 10px; }
	.item { display: flex; align-items: center; gap: 16px; text-decoration: none; color: inherit; padding: 16px 20px; }
	.item:hover { box-shadow: 0 0 0 2px var(--mint); }
	.date { width: 54px; height: 58px; border-radius: 12px; background: var(--forest); color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; flex: none; }
	.date b { font-family: var(--display); font-size: 22px; line-height: 1; }
	.date small { font-size: 12px; color: var(--mint); }
	.info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
	.t { font-weight: 700; font-size: 16px; }
	.small { font-size: 13px; }
	.none { text-align: center; }
</style>
