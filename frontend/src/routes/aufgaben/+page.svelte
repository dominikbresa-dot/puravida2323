<script>
	import { prefs } from '#lib/prefs.js';
	import { app, setStatus } from '#lib/store.svelte.js';
	import { STATUS, displayName } from '#lib/pb.js';
	import { dueLabel, dueTone } from '#lib/dates.js';
	import TaskRow from '#lib/TaskRow.svelte';
	import TaskDialog from '#lib/TaskDialog.svelte';
	import Icon from '#lib/Icon.svelte';

	let view = $state(prefs.get('aufgaben-ansicht') ?? 'liste');
	let filter = $state('alle');
	let showDone = $state(false);
	let editing = $state(undefined); // undefined = zu, null = neu, Objekt = bearbeiten

	$effect(() => prefs.set('aufgaben-ansicht', view));

	const filters = [
		{ id: 'alle', label: 'Alle' },
		{ id: 'meine', label: 'Meine' },
		{ id: 'offen', label: 'Ohne Zuständigkeit' }
	];

	const visible = $derived(
		app.tasks.filter((t) => {
			if (filter === 'meine' && t.assignee !== app.user?.id) return false;
			if (filter === 'offen' && t.assignee) return false;
			return true;
		})
	);
	const openList = $derived(visible.filter((t) => t.status !== 'erledigt'));
	const doneList = $derived(visible.filter((t) => t.status === 'erledigt'));

	function column(id) {
		return visible.filter((t) => t.status === id);
	}

	function move(task, dir) {
		const i = STATUS.findIndex((s) => s.id === task.status);
		const next = STATUS[i + dir];
		if (next) setStatus(task, next.id).catch(() => alert('Konnte nicht gespeichert werden.'));
	}
</script>

<svelte:head><title>Aufgaben · SynerGrow</title></svelte:head>

<header class="top">
	<div>
		<h1>Aufgaben</h1>
		<p class="muted">{openList.length} offen · {doneList.length} erledigt</p>
	</div>
	<button class="btn" onclick={() => (editing = null)}><Icon name="plus" size={18} /> Neue Aufgabe</button>
</header>

<div class="bar">
	<div class="seg" role="group" aria-label="Filter">
		{#each filters as f (f.id)}
			<button class:on={filter === f.id} aria-pressed={filter === f.id} onclick={() => (filter = f.id)}>{f.label}</button>
		{/each}
	</div>
	<div class="seg" role="group" aria-label="Ansicht">
		<button class:on={view === 'liste'} aria-pressed={view === 'liste'} onclick={() => (view = 'liste')}><Icon name="list" size={16} /> Liste</button>
		<button class:on={view === 'board'} aria-pressed={view === 'board'} onclick={() => (view = 'board')}><Icon name="board" size={16} /> Board</button>
	</div>
</div>

{#if !app.loaded}
	<p class="muted">Lade Aufgaben …</p>
{:else if view === 'liste'}
	<section class="card list" aria-label="Offene Aufgaben">
		{#each openList as t (t.id)}
			<TaskRow task={t} onopen={(x) => (editing = x)} />
		{:else}
			<div class="empty">
				<p><strong>Alles erledigt.</strong></p>
				<p class="muted">Neue Aufgabe anlegen oder später ein Protokoll hochladen.</p>
			</div>
		{/each}
	</section>
	{#if doneList.length}
		<button class="toggle" onclick={() => (showDone = !showDone)} aria-expanded={showDone}>
			{showDone ? 'Erledigte ausblenden' : `Erledigte anzeigen (${doneList.length})`}
		</button>
		{#if showDone}
			<section class="card list" aria-label="Erledigte Aufgaben">
				{#each doneList as t (t.id)}
					<TaskRow task={t} onopen={(x) => (editing = x)} />
				{/each}
			</section>
		{/if}
	{/if}
{:else}
	<div class="board">
		{#each STATUS as s, i (s.id)}
			<section class="col" aria-label={s.label}>
				<h2>{s.label} <span class="count">{column(s.id).length}</span></h2>
				{#each column(s.id) as t (t.id)}
					<article class="tile">
						<button class="open" onclick={() => (editing = t)}>
							<span class="t">{t.title}</span>
							<span class="meta">
								{#if t.due && s.id !== 'erledigt'}<span class="pill {dueTone(t.due, false)}">{dueLabel(t.due)}</span>{/if}
								<span class="muted who">{t.expand?.assignee ? displayName(t.expand.assignee) : 'offen'}</span>
							</span>
						</button>
						<div class="moves">
							{#if i > 0}
								<button class="mv" onclick={() => move(t, -1)} aria-label="Zurück nach {STATUS[i - 1].label}">←</button>
							{/if}
							{#if i < STATUS.length - 1}
								<button class="mv fwd" onclick={() => move(t, 1)} aria-label="Weiter nach {STATUS[i + 1].label}">
									{STATUS[i + 1].label} →
								</button>
							{/if}
						</div>
					</article>
				{:else}
					<p class="muted none">Keine Aufgaben</p>
				{/each}
			</section>
		{/each}
	</div>
{/if}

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
		margin-bottom: 20px;
	}
	h1 {
		font-size: 34px;
	}
	.top p {
		margin: 4px 0 0;
	}
	.bar {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		margin-bottom: 16px;
	}
	.seg {
		display: flex;
		background: #fff;
		border-radius: 12px;
		padding: 4px;
		gap: 4px;
		flex-wrap: wrap;
	}
	.seg button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 38px;
		padding: 0 14px;
		border: 0;
		border-radius: 9px;
		background: transparent;
		font-weight: 600;
		font-size: 14px;
		cursor: pointer;
		color: var(--muted);
	}
	.seg button.on {
		background: var(--forest);
		color: #fff;
	}
	.list {
		padding: 10px 14px;
		display: flex;
		flex-direction: column;
	}
	.empty {
		padding: 24px 12px;
		text-align: center;
	}
	.empty p {
		margin: 4px 0;
	}
	.toggle {
		margin: 16px 0 10px;
		border: 0;
		background: transparent;
		color: var(--green-ink);
		font-weight: 600;
		cursor: pointer;
		min-height: 44px;
		padding: 0 4px;
	}
	.board {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 16px;
		align-items: start;
	}
	.col {
		background: #e4e7e0;
		border-radius: var(--radius);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.col h2 {
		font-size: 16px;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 4px 6px;
	}
	.count {
		font-family: var(--font);
		font-size: 12px;
		background: #fff;
		border-radius: 999px;
		padding: 1px 8px;
		color: var(--muted);
	}
	.tile {
		background: #fff;
		border-radius: 12px;
		padding: 4px;
	}
	.open {
		width: 100%;
		text-align: left;
		border: 0;
		background: transparent;
		padding: 10px;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.t {
		font-weight: 600;
	}
	.meta {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
	}
	.who {
		font-size: 13px;
	}
	.moves {
		display: flex;
		justify-content: space-between;
		gap: 6px;
		padding: 0 6px 6px;
	}
	.mv {
		min-height: 36px;
		min-width: 44px;
		border: 0;
		border-radius: 8px;
		background: var(--ground);
		font-weight: 600;
		font-size: 13px;
		cursor: pointer;
	}
	.mv.fwd {
		margin-left: auto;
		padding: 0 12px;
		background: var(--mint-soft);
		color: var(--green-ink);
	}
	.none {
		padding: 6px;
		margin: 0;
		font-size: 14px;
	}
</style>
