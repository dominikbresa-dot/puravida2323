<script>
	import { prefs } from '#lib/prefs.js';
	import { goto } from '$app/navigation';
	import { app } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { allDayDate } from '#lib/dates.js';
	import { projectStatus } from '#lib/kinds.js';
	import Timeline from '#lib/Timeline.svelte';
	import ProjectDialog from '#lib/ProjectDialog.svelte';
	import TaskDialog from '#lib/TaskDialog.svelte';
	import Icon from '#lib/Icon.svelte';

	let months = $state(Number(prefs.get('tl-months')) || 6);
	let offset = $state(0);
	let editing = $state(undefined);
	let editingTask = $state(undefined);
	let showDone = $state(false);

	$effect(() => prefs.set('tl-months', String(months)));

	const visible = $derived(app.projects.filter((p) => showDone || p.status !== 'fertig'));

	function stats(p) {
		const tasks = app.tasks.filter((t) => t.project === p.id);
		const done = tasks.filter((t) => t.status === 'erledigt').length;
		return { total: tasks.length, done, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
	}
	function fmt(v) {
		const s = allDayDate(v);
		return s ? new Date(s + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) : '';
	}
	function daysLeft(p) {
		const s = allDayDate(p.end);
		if (!s) return '';
		const n = Math.round((new Date(s + 'T12:00:00') - new Date()) / 86400000);
		if (p.status === 'fertig') return 'abgeschlossen';
		if (n < 0) return `${-n} Tage drüber`;
		if (n === 0) return 'endet heute';
		return `noch ${n} Tage`;
	}
</script>

<svelte:head><title>Projekte · SynerGrow</title></svelte:head>

<header class="top">
	<div>
		<h1>Projekte</h1>
		<p class="muted">{app.projects.filter((p) => p.status !== 'fertig').length} aktiv, alles auf einem Zeitstrahl</p>
	</div>
	<button class="btn" onclick={() => (editing = null)}><Icon name="plus" size={18} /> Neues Projekt</button>
</header>

<section class="card tlcard" aria-label="Zeitstrahl">
	<div class="tools">
		<div class="seg" role="group" aria-label="Zeitraum">
			{#each [3, 6, 12] as m (m)}
				<button class:on={months === m} aria-pressed={months === m} onclick={() => ((months = m), (offset = 0))}>{m} Monate</button>
			{/each}
		</div>
		<div class="nav">
			<button class="btn ghost icon" onclick={() => (offset -= Math.max(1, months / 3))} aria-label="Früher"><Icon name="back" size={18} /></button>
			<button class="btn ghost" onclick={() => (offset = 0)}>Heute</button>
			<button class="btn ghost icon" onclick={() => (offset += Math.max(1, months / 3))} aria-label="Später"><Icon name="chevron" size={18} /></button>
		</div>
		<label class="check"><input type="checkbox" bind:checked={showDone} /> Fertige zeigen</label>
	</div>
	{#if visible.length || app.tasks.some((t) => t.due)}
		<Timeline projects={visible} {months} {offset} onproject={(p) => goto(`/projekte/${p.id}`)} ontask={(t) => (editingTask = t)} />
	{/if}
	{#if !app.projects.length}
		<div class="empty">
			<p><strong>Noch keine Projekte.</strong></p>
			<p class="muted">Lege ein Projekt mit Start und Ende an, zum Beispiel „Webseite Relaunch“ oder „Schulungsvideos“. Aufgaben ordnest du dann dem Projekt zu.</p>
			<button class="btn mint" onclick={() => (editing = null)}><Icon name="plus" size={18} /> Erstes Projekt anlegen</button>
		</div>
	{/if}
	<div class="legend" aria-hidden="true">
		<span><i class="lb"></i> Projekt (dunkler Teil = erledigt)</span>
		<span><i class="ld"></i> Aufgabe offen</span>
		<span><i class="ld done"></i> erledigt</span>
		<span><i class="ld late"></i> überfällig</span>
		<span><i class="le"></i> Termin</span>
	</div>
</section>

<div class="grid">
	{#each visible as p (p.id)}
		{@const s = stats(p)}
		{@const st = projectStatus(p.status)}
		<a class="card pcard" href="/projekte/{p.id}" style="--c:{p.color || '#3DD68C'}">
			<span class="stripe"></span>
			<span class="ptop">
				<span class="pname">{p.name}</span>
				<span class="pill">{st.label}</span>
			</span>
			<span class="muted small">{fmt(p.start)} bis {fmt(p.end)} · {daysLeft(p)}</span>
			<span class="prog"><span style="width:{s.pct}%"></span></span>
			<span class="small">
				<strong>{s.done} von {s.total}</strong> Aufgaben erledigt
				{#if p.lead}<span class="muted"> · {displayName(p.expand?.lead)}</span>{/if}
			</span>
		</a>
	{/each}
</div>

{#if editing !== undefined}
	<ProjectDialog project={editing} onclose={() => (editing = undefined)} />
{/if}
{#if editingTask !== undefined}
	<TaskDialog task={editingTask} onclose={() => (editingTask = undefined)} />
{/if}

<style>
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
	h1 { font-size: 34px; }
	.top p { margin: 4px 0 0; }
	.tlcard { padding: 18px 20px 14px; margin-bottom: 20px; }
	.tools { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
	.seg { display: flex; background: var(--ground); border-radius: 12px; padding: 4px; gap: 4px; }
	.seg button { min-height: 38px; padding: 0 14px; border: 0; border-radius: 9px; background: transparent; font-weight: 600; font-size: 14px; cursor: pointer; color: var(--muted); }
	.seg button.on { background: var(--forest); color: #fff; }
	.nav { display: flex; gap: 6px; }
	.btn.icon { width: 44px; padding: 0; }
	.check { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; color: var(--muted); margin-left: auto; min-height: 44px; cursor: pointer; }
	.empty { text-align: center; padding: 24px; }
	.empty p { margin: 4px 0 12px; }
	.legend { display: flex; gap: 16px; flex-wrap: wrap; font-size: 12px; color: var(--muted); margin-top: 10px; }
	.legend span { display: inline-flex; align-items: center; gap: 6px; }
	.legend i { display: inline-block; }
	.lb { width: 22px; height: 10px; border-radius: 4px; background: linear-gradient(90deg, #2fae72 50%, var(--mint) 50%); }
	.ld { width: 9px; height: 9px; transform: rotate(45deg); border: 2px solid var(--forest); background: #fff; border-radius: 2px; }
	.ld.done { background: var(--mint); border-color: var(--green-ink); }
	.ld.late { background: #f4a77a; border-color: var(--late-ink); }
	.le { width: 14px; height: 8px; border-radius: 3px; background: #7fb3f5; }
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
	.pcard { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 8px; text-decoration: none; color: inherit; padding: 20px 20px 20px 26px; }
	.pcard:hover { box-shadow: 0 0 0 2px var(--c); }
	.stripe { position: absolute; left: 0; top: 0; bottom: 0; width: 8px; background: var(--c); }
	.ptop { display: flex; justify-content: space-between; gap: 8px; align-items: flex-start; }
	.pname { font-family: var(--display); font-weight: 700; font-size: 18px; }
	.small { font-size: 13px; }
	.prog { height: 8px; border-radius: 99px; background: var(--ground); overflow: hidden; }
	.prog span { display: block; height: 100%; background: var(--c); }
</style>
