<script>
	import { untrack } from 'svelte';
	import { saveRecord, deleteRecord } from '#lib/store.svelte.js';
	import Icon from '#lib/Icon.svelte';

	let { note = null, onclose } = $props();
	const n = untrack(() => note ?? {});
	const isNew = !n.id;

	let dialog;
	let title = $state(n.title ?? '');
	let body = $state(n.body ?? '');
	let pinned = $state(!!n.pinned);
	let busy = $state(false);
	let error = $state('');
	let confirmDelete = $state(false);

	$effect(() => {
		dialog.showModal();
	});

	async function save(e) {
		e.preventDefault();
		busy = true;
		try {
			await saveRecord('notes', { title: title.trim(), body, pinned }, isNew ? undefined : n.id);
			onclose();
		} catch {
			error = 'Speichern hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}

	async function remove() {
		busy = true;
		try {
			await deleteRecord('notes', n.id);
			onclose();
		} catch {
			error = 'Löschen hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="nt-title">
	<form onsubmit={save}>
		<header>
			<h2 id="nt-title">{isNew ? 'Neue Notiz' : 'Notiz'}</h2>
			<button type="button" class="x" onclick={() => dialog.close()} aria-label="Schließen"><Icon name="close" /></button>
		</header>
		<!-- svelte-ignore a11y_autofocus -->
		<label class="field">Überschrift<input bind:value={title} required maxlength="200" autofocus /></label>
		<label class="field">Text<textarea bind:value={body} maxlength="20000" rows="12"></textarea></label>
		<label class="check"><input type="checkbox" bind:checked={pinned} /> Oben anheften</label>
		{#if error}<p class="err" role="alert">{error}</p>{/if}
		<footer>
			{#if !isNew}
				{#if confirmDelete}
					<button type="button" class="btn danger" onclick={remove} disabled={busy}>Wirklich löschen</button>
				{:else}
					<button type="button" class="btn ghost" onclick={() => (confirmDelete = true)}><Icon name="trash" size={16} /> Löschen</button>
				{/if}
			{/if}
			<span class="spacer"></span>
			<button type="button" class="btn ghost" onclick={() => dialog.close()}>Abbrechen</button>
			<button type="submit" class="btn mint" disabled={busy}>{busy ? 'Speichern …' : 'Speichern'}</button>
		</footer>
	</form>
</dialog>

<style>
	dialog { border: 0; border-radius: 22px; padding: 0; width: min(680px, calc(100vw - 24px)); max-height: calc(100vh - 24px); }
	dialog::backdrop { background: rgba(18, 36, 29, 0.55); }
	form { padding: 26px; display: flex; flex-direction: column; gap: 16px; }
	header { display: flex; align-items: center; justify-content: space-between; }
	h2 { font-size: 22px; }
	.x { width: 44px; height: 44px; border: 0; background: var(--ground); border-radius: 10px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
	.field textarea { min-height: 260px; line-height: 1.55; }
	.check { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 14px; min-height: 44px; }
	.check input { width: 20px; height: 20px; accent-color: var(--green-ink); }
	footer { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
	.spacer { flex: 1; }
	.err { margin: 0; background: var(--late-bg); color: var(--late-ink); padding: 10px 12px; border-radius: 10px; font-weight: 600; font-size: 14px; }
</style>
