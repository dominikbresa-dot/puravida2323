<script>
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { app } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { allDayDate, parseDue, timeLabel } from '#lib/dates.js';
	import { projectStatus, kind } from '#lib/kinds.js';
	import Timeline from '#lib/Timeline.svelte';
	import ProjectDialog from '#lib/ProjectDialog.svelte';
	import TaskDialog from '#lib/TaskDialog.svelte';
	import EventDialog from '#lib/EventDialog.svelte';
	import TaskRow from '#lib/TaskRow.svelte';
	import Icon from '#lib/Icon.svelte';

	const project = $derived(app.projects.find((p) => p.id === page.params.id));
	const tasks = $derived(app.tasks.filter((t) => t.project === project?.id));
	const open = $derived(tasks.filter((t) => t.status !== 'erledigt'));
	const done = $derived(tasks.filter((t) => t.status === 'erledigt'));
	const events = $derived(app.events.filter((e) => e.project === project?.id));
	const protocols = $derived(app.protocols.filter((p) => p.project === project?.id));
	const pct = $derived(tasks.length ? Math.round((done.length / tasks.length) * 100) : 0);

	let editing = $state(false);
	let editingTask = $state(undefined);
	let editingEvent = $state(undefined);
	let showDone = $state(false);

	function fmt(v) {
		const s = allDayDate(v);
		return s ? new Date(s + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
	}
</script>

<svelte:head><title>{project?.name ?? 'Projekt'} · SynerGrow</title></svelte:head>

{#if !project}
	<div class="card empty">
		{#if app.loaded}
			<p><strong>Dieses Projekt gibt es nicht mehr.</strong></p>
			<a class="btn ghost" href="/projekte">Zu den Projekten</a>
		{:else}<p class="muted">Lädt …</p>{/if}
	</div>
{:else}
	{@const st = projectStatus(project.status)}
	<header class="top" style="--c:{project.color || '#3DD68C'}">
		<div>
			<a class="back" href="/projekte"><Icon name="back" size={16} /> Projekte</a>
			<h1><span class="sw"></span>{project.name}</h1>
			<p class="muted sub">
				<span class="pill">{st.label}</span>
				{fmt(project.start)} bis {fmt(project.end)}
				{#if project.lead}· verantwortlich: {displayName(project.expand?.lead)}{/if}
			</p>
		</div>
		<div class="actions">
			<button class="btn ghost" onclick={() => (editing = true)}>Bearbeiten</button>
			<button class="btn ghost" onclick={() => (editingEvent = { project: project.id })}><Icon name="calendar" size={18} /> Termin</button>
			<button class="btn" onclick={() => (editingTask = { project: project.id, assignee: project.lead || app.user?.id })}><Icon name="plus" size={18} /> Aufgabe</button>
		</div>
	</header>

	<div class="kpis">
		<div class="kpi dark"><span class="l">Fortschritt</span><span class="v">{pct} %</span><span class="bar"><span style="width:{pct}%"></span></span></div>
		<div class="kpi"><span class="l">Offene Aufgaben</span><span class="v">{open.length}</span></div>
		<div class="kpi"><span class="l">Erledigt</span><span class="v">{done.length}</span></div>
		<div class="kpi"><span class="l">Termine</span><span class="v">{events.length}</span></div>
	</div>

	<section class="card tl">
		<Timeline projects={[project]} {events} showEvents={events.length > 0} months={6} showLoose={false} compact onproject={() => (editing = true)} ontask={(t) => (editingTask = t)} />
	</section>

	{#if project.description}
		<section class="card desc"><p>{project.description}</p></section>
	{/if}

	<div class="grid">
		<section class="card">
			<div class="head">
				<h2>Aufgaben</h2>
				{#if done.length}<label class="check"><input type="checkbox" bind:checked={showDone} /> Erledigte zeigen</label>{/if}
			</div>
			{#each showDone ? tasks : open as t (t.id)}
				<TaskRow task={t} compact showProject={false} onopen={(x) => (editingTask = x)} />
			{:else}
				<p class="muted">Noch keine offenen Aufgaben in diesem Projekt.</p>
			{/each}
		</section>
		<div class="col">
			<section class="card">
				<div class="head"><h2>Termine</h2></div>
				{#each events as ev (ev.id)}
					{@const k = kind(ev.kind)}
					<button class="evrow" onclick={() => (editingEvent = ev)}>
						<span class="dot" style="background:{k.bg}"></span>
						<span><strong>{ev.title}</strong><br /><span class="muted small">{parseDue(ev.start)?.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}{ev.all_day ? '' : `, ${timeLabel(ev.start)}`}</span></span>
					</button>
				{:else}
					<p class="muted">Keine Termine zugeordnet.</p>
				{/each}
			</section>
			{#if protocols.length}
				<section class="card">
					<div class="head"><h2>Protokolle</h2></div>
					{#each protocols as pr (pr.id)}
						<a class="evrow" href="/protokolle/{pr.id}"><Icon name="doc" size={18} /> <span>{pr.title}</span></a>
					{/each}
				</section>
			{/if}
		</div>
	</div>
{/if}

{#if editing}
	<ProjectDialog project={project} onclose={() => (editing = false)} onsaved={(r) => !r && goto('/projekte')} />
{/if}
{#if editingTask !== undefined}
	<TaskDialog task={editingTask} onclose={() => (editingTask = undefined)} />
{/if}
{#if editingEvent !== undefined}
	<EventDialog event={editingEvent} onclose={() => (editingEvent = undefined)} />
{/if}

<style>
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
	.back { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; font-size: 14px; text-decoration: none; min-height: 32px; }
	h1 { font-size: 32px; display: flex; align-items: center; gap: 12px; }
	.sw { width: 18px; height: 18px; border-radius: 6px; background: var(--c); flex: none; }
	.sub { margin: 6px 0 0; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
	.actions { display: flex; gap: 8px; flex-wrap: wrap; }
	.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; margin-bottom: 20px; }
	.kpi { background: #fff; border-radius: var(--radius); padding: 18px 20px; display: flex; flex-direction: column; gap: 6px; }
	.kpi.dark { background: var(--forest); color: #fff; }
	.kpi .l { font-size: 13px; font-weight: 500; opacity: 0.85; }
	.kpi .v { font-family: var(--display); font-size: 34px; font-weight: 700; line-height: 1; }
	.kpi .bar { height: 6px; border-radius: 99px; background: rgba(255, 255, 255, 0.15); overflow: hidden; }
	.kpi .bar span { display: block; height: 100%; background: var(--mint); }
	.tl { padding: 12px 18px; margin-bottom: 20px; }
	.desc { margin-bottom: 20px; }
	.desc p { margin: 0; white-space: pre-wrap; }
	.grid { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 20px; align-items: start; }
	@media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
	.col { display: flex; flex-direction: column; gap: 20px; }
	.head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 8px; }
	h2 { font-size: 20px; }
	.check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); min-height: 32px; }
	.evrow { display: flex; gap: 12px; align-items: center; width: 100%; border: 0; background: transparent; text-align: left; padding: 8px 4px; border-radius: 10px; cursor: pointer; color: inherit; text-decoration: none; min-height: 44px; }
	.evrow:hover { background: #f6f7f4; }
	.dot { width: 10px; height: 10px; border-radius: 50%; flex: none; }
	.small { font-size: 13px; }
	.empty { text-align: center; padding: 48px; }
</style>
