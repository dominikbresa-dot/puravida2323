<script>
	import { untrack } from 'svelte';
	import { app, saveRecord, deleteRecord } from '#lib/store.svelte.js';
	import Icon from '#lib/Icon.svelte';

	let { folder = null, parent = '', onclose } = $props();
	const f = untrack(() => folder ?? {});
	const isNew = !f.id;
	const empty = $derived(!app.folders.some((x) => x.parent === f.id) && !app.files.some((x) => x.folder === f.id));

	let dialog;
	let name = $state(f.name ?? '');
	let busy = $state(false);
	let error = $state('');

	$effect(() => {
		dialog.showModal();
	});

	async function save(e) {
		e.preventDefault();
		busy = true;
		try {
			const data = { name: name.trim() };
			if (isNew) data.parent = untrack(() => parent) || '';
			await saveRecord('folders', data, isNew ? undefined : f.id);
			dialog.close();
		} catch {
			error = 'Speichern hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}

	async function remove() {
		busy = true;
		try {
			await deleteRecord('folders', f.id);
			dialog.close();
		} catch {
			error = 'Löschen hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="fd-title">
	<form onsubmit={save}>
		<header>
			<h2 id="fd-title">{isNew ? 'Neuer Ordner' : 'Ordner umbenennen'}</h2>
			<button type="button" class="x" onclick={() => dialog.close()} aria-label="Schließen"><Icon name="close" /></button>
		</header>
		<!-- svelte-ignore a11y_autofocus -->
		<label class="field">Name<input bind:value={name} required maxlength="120" autofocus placeholder="z. B. Kurs Videos" /></label>
		{#if error}<p class="err" role="alert">{error}</p>{/if}
		<footer>
			{#if !isNew}
				<button type="button" class="btn danger" onclick={remove} disabled={busy || !empty} title={empty ? '' : 'Nur leere Ordner können gelöscht werden'}>
					<Icon name="trash" size={18} /> Löschen
				</button>
			{/if}
			<span class="grow"></span>
			<button type="button" class="btn ghost" onclick={() => dialog.close()}>Abbrechen</button>
			<button class="btn mint" disabled={busy || !name.trim()}>Speichern</button>
		</footer>
		{#if !isNew && !empty}<p class="muted hint">Ordner mit Inhalt können nicht gelöscht werden.</p>{/if}
	</form>
</dialog>

<style>
	dialog { border: 0; border-radius: var(--radius); padding: 0; width: min(440px, calc(100vw - 24px)); }
	dialog::backdrop { background: rgba(18, 36, 29, 0.45); }
	form { padding: 24px; display: flex; flex-direction: column; gap: 16px; }
	header { display: flex; justify-content: space-between; align-items: center; }
	.x { width: 44px; height: 44px; border: 0; background: transparent; cursor: pointer; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
	.x:hover { background: var(--ground); }
	footer { display: flex; gap: 8px; flex-wrap: wrap; }
	.grow { flex: 1; }
	.err { color: var(--late-ink); margin: 0; }
	.hint { margin: 0; font-size: 13px; }
</style>
