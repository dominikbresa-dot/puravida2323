<script>
	import { app, setStatus } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { dueLabel, dueTone } from '#lib/dates.js';
	import Icon from '#lib/Icon.svelte';

	let { task, onopen, compact = false, showProject = true } = $props();
	const proj = $derived(showProject && task.project ? app.projects.find((p) => p.id === task.project) : null);
	const done = $derived(task.status === 'erledigt');
	const person = $derived(task.expand?.assignee);

	function toggle() {
		setStatus(task, done ? 'offen' : 'erledigt').catch(() => alert('Konnte nicht gespeichert werden.'));
	}
</script>

<div class="row" class:compact>
	<button class="box" class:done onclick={toggle} aria-label={(done ? 'Wieder öffnen: ' : 'Erledigt: ') + task.title}>
		{#if done}<Icon name="tick" size={14} />{/if}
	</button>
	<button class="body" onclick={() => onopen?.(task)}>
		<span class="title" class:done>{task.title}</span>
		<span class="meta">
			{#if done}
				<span class="pill done">erledigt</span>
			{:else if task.due}
				<span class="pill {dueTone(task.due, done)}">{dueLabel(task.due)}</span>
			{/if}
			{#if task.status === 'in_arbeit'}<span class="pill progress">In Arbeit</span>{/if}
			{#if proj}<span class="pill proj" style="--c:{proj.color || '#3DD68C'}">{proj.name}</span>{/if}
			<span class="muted who">{person ? displayName(person) : 'Zuständigkeit offen'}</span>
		</span>
	</button>
</div>

<style>
	.proj { background: color-mix(in srgb, var(--c) 22%, #fff); color: var(--ink); max-width: 160px; overflow: hidden; text-overflow: ellipsis; }
	.row {
		display: flex;
		align-items: flex-start;
		gap: 4px;
		border-radius: 12px;
	}
	.row:hover {
		background: #f6f7f4;
	}
	.box {
		flex: none;
		width: 44px;
		height: 44px;
		border: 0;
		background: transparent;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		position: relative;
		color: #fff;
	}
	.box::before {
		content: '';
		position: absolute;
		width: 24px;
		height: 24px;
		border-radius: 7px;
		border: 2px solid #9aa39a;
		background: #fff;
		box-sizing: border-box;
	}
	.box.done::before {
		background: var(--green-ink);
		border-color: var(--green-ink);
	}
	.box :global(svg) {
		position: relative;
		stroke-width: 3.2;
	}
	.body {
		flex: 1;
		min-width: 0;
		text-align: left;
		background: transparent;
		border: 0;
		padding: 10px 8px 10px 0;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.title {
		font-weight: 600;
		font-size: 15px;
	}
	.title.done {
		color: #6b726b;
		text-decoration: line-through;
	}
	.meta {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		align-items: center;
	}
	.who {
		font-size: 13px;
	}
	.compact .title {
		font-size: 14px;
	}
</style>
