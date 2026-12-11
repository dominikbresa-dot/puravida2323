<script>
	import { app } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { daysFromToday, todayLong } from '#lib/dates.js';
	import TaskRow from '#lib/TaskRow.svelte';
	import TaskDialog from '#lib/TaskDialog.svelte';
	import Icon from '#lib/Icon.svelte';

	let editing = $state(undefined);

	const open = $derived(app.tasks.filter((t) => t.status !== 'erledigt'));
	const mine = $derived(open.filter((t) => t.assignee === app.user?.id));
	const dueToday = $derived(open.filter((t) => daysFromToday(t.due) !== null && daysFromToday(t.due) <= 0));
	const unassigned = $derived(open.filter((t) => !t.assignee));
	const doneWeek = $derived(
		app.tasks.filter((t) => t.status === 'erledigt' && t.done_at && daysFromToday(t.done_at) >= -7)
	);

	const greeting = $derived.by(() => {
		const h = new Date().getHours();
		const first = displayName(app.user).split(' ')[0];
		if (h < 11) return `Guten Morgen, ${first}`;
		if (h < 18) return `Guten Tag, ${first}`;
		return `Guten Abend, ${first}`;
	});

	const kpis = $derived([
		{ label: 'Offene Aufgaben', value: open.length, sub: `${mine.length} davon bei dir`, tone: 'dark' },
		{ label: 'Heute fällig oder überfällig', value: dueToday.length, sub: dueToday.length ? 'jetzt erledigen' : 'alles im Plan', tone: 'mint' },
		{ label: 'Ohne Zuständigkeit', value: unassigned.length, sub: unassigned.length ? 'bitte verteilen' : 'alles verteilt', tone: 'white' },
		{ label: 'Erledigt in 7 Tagen', value: doneWeek.length, sub: 'gut gemacht', tone: 'sand' }
	]);
</script>

<svelte:head><title>Start · SynerGrow</title></svelte:head>

<header class="top">
	<div>
		<p class="muted date">{todayLong()}</p>
		<h1>{greeting}</h1>
	</div>
	<button class="btn" onclick={() => (editing = null)}><Icon name="plus" size={18} /> Neue Aufgabe</button>
</header>

<section class="kpis" aria-label="Überblick">
	{#each kpis as k (k.label)}
		<div class="kpi {k.tone}">
			<span class="l">{k.label}</span>
			<span class="v">{app.loaded ? k.value : '–'}</span>
			<span class="s">{k.sub}</span>
		</div>
	{/each}
</section>

<div class="grid">
	<section class="card" aria-labelledby="mine">
		<div class="head">
			<h2 id="mine">Deine Aufgaben</h2>
			<a href="/aufgaben">Alle ansehen</a>
		</div>
		{#each mine.slice(0, 7) as t (t.id)}
			<TaskRow task={t} compact onopen={(x) => (editing = x)} />
		{:else}
			<p class="muted">Nichts offen bei dir.</p>
		{/each}
	</section>

	<section class="card" aria-labelledby="free">
		<div class="head">
			<h2 id="free">Ohne Zuständigkeit</h2>
		</div>
		{#each unassigned.slice(0, 7) as t (t.id)}
			<TaskRow task={t} compact onopen={(x) => (editing = x)} />
		{:else}
			<p class="muted">Jede Aufgabe hat eine Person.</p>
		{/each}
	</section>

	<section class="card soon" aria-label="Demnächst">
		<h2>Als Nächstes im Tool</h2>
		<ul>
			<li>Gemeinsamer Kalender mit Handy-Abo</li>
			<li>Zeitstrahl für Projekte</li>
			<li>Dateiablage mit Kommentaren</li>
			<li>Protokoll hochladen, Aufgaben entstehen automatisch</li>
		</ul>
	</section>
</div>

{#if editing !== undefined}
	<TaskDialog task={editing} onclose={() => (editing = undefined)} />
{/if}

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 16px;
		margin-bottom: 24px;
	}
	.date {
		margin: 0 0 6px;
		font-size: 14px;
	}
	h1 {
		font-size: 36px;
		letter-spacing: -0.8px;
	}
	.kpis {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
		gap: 16px;
		margin-bottom: 24px;
	}
	.kpi {
		border-radius: var(--radius);
		padding: 20px 22px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-height: 140px;
	}
	.kpi .l {
		font-size: 14px;
		font-weight: 500;
	}
	.kpi .v {
		font-family: var(--display);
		font-size: 44px;
		font-weight: 700;
		line-height: 1;
	}
	.kpi .s {
		font-size: 13px;
		opacity: 0.85;
	}
	.dark {
		background: var(--forest);
		color: #fff;
	}
	.mint {
		background: var(--mint);
		color: #0e2018;
	}
	.white {
		background: #fff;
	}
	.sand {
		background: var(--sand);
		color: #2a1e05;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
		gap: 20px;
		align-items: start;
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		margin-bottom: 8px;
	}
	h2 {
		font-size: 20px;
	}
	.head a {
		font-size: 14px;
		font-weight: 600;
	}
	.soon ul {
		margin: 12px 0 0;
		padding-left: 18px;
		color: var(--muted);
	}
	.soon li {
		margin-bottom: 6px;
	}
</style>
