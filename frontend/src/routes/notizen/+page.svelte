<script>
	import { app } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { relativeTime } from '#lib/dates.js';
	import NoteDialog from '#lib/NoteDialog.svelte';
	import Icon from '#lib/Icon.svelte';

	let q = $state('');
	let editing = $state(undefined);
	const list = $derived(
		app.notes.filter((n) => !q.trim() || (n.title + ' ' + n.body).toLowerCase().includes(q.toLowerCase()))
	);
</script>

<svelte:head><title>Notizen · SynerGrow</title></svelte:head>

<header class="top">
	<div>
		<h1>Notizen</h1>
		<p class="muted">Ideen, Absprachen, Wissen für alle</p>
	</div>
	<button class="btn" onclick={() => (editing = null)}><Icon name="plus" size={18} /> Neue Notiz</button>
</header>

<label class="search">
	<span class="sr-only">Suchen</span>
	<input type="search" bind:value={q} placeholder="Notizen durchsuchen" />
</label>

<div class="grid">
	{#each list as n (n.id)}
		<button class="card note" class:pinned={n.pinned} onclick={() => (editing = n)}>
			{#if n.pinned}<span class="pin">Angeheftet</span>{/if}
			<span class="t">{n.title}</span>
			<span class="b">{n.body}</span>
			<span class="muted meta">{displayName(n.expand?.created_by)} · {relativeTime(n.updated)}</span>
		</button>
	{:else}
		<div class="card empty">
			<p><strong>Noch keine Notizen.</strong></p>
			<p class="muted">Zum Beispiel Ideen für Schulungsvideos oder Texte für die Webseite.</p>
		</div>
	{/each}
</div>

{#if editing !== undefined}
	<NoteDialog note={editing} onclose={() => (editing = undefined)} />
{/if}

<style>
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
	h1 { font-size: 34px; }
	.top p { margin: 4px 0 0; }
	.search { display: block; max-width: 420px; margin-bottom: 16px; }
	.search input { width: 100%; min-height: 46px; padding: 0 14px; border-radius: 12px; border: 1px solid #d7dbd3; background: #fff; font-size: 15px; }
	.search input:focus { outline: 2px solid var(--mint); border-color: transparent; }
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; align-items: start; }
	.note { text-align: left; border: 0; cursor: pointer; display: flex; flex-direction: column; gap: 8px; min-height: 160px; }
	.note:hover { box-shadow: 0 0 0 2px var(--mint); }
	.note.pinned { background: #fdf3df; }
	.pin { font-size: 12px; font-weight: 700; color: #7a5a00; }
	.t { font-family: var(--display); font-weight: 600; font-size: 18px; }
	.b { color: #3d433d; font-size: 14px; white-space: pre-line; display: -webkit-box; -webkit-line-clamp: 6; line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
	.meta { font-size: 12px; margin-top: auto; }
	.empty { grid-column: 1 / -1; text-align: center; }
	.empty p { margin: 4px 0; }
</style>
