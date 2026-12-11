<script>
	import { untrack } from 'svelte';
	import { app, saveRecord, deleteRecord } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { TAGS } from '#lib/kinds.js';
	import Icon from '#lib/Icon.svelte';

	let { contact = null, onclose } = $props();
	const c = untrack(() => contact ?? {});
	const isNew = !c.id;

	let dialog;
	let f = $state({
		name: c.name ?? '',
		company: c.company ?? '',
		role: c.role ?? '',
		email: c.email ?? '',
		phone: c.phone ?? '',
		website: c.website ?? '',
		owner: c.owner ?? '',
		notes: c.notes ?? ''
	});
	let tags = $state([...(c.tags ?? [])]);
	let busy = $state(false);
	let error = $state('');
	let confirmDelete = $state(false);

	$effect(() => {
		dialog.showModal();
	});

	function toggleTag(id) {
		tags = tags.includes(id) ? tags.filter((t) => t !== id) : [...tags, id];
	}

	async function save(e) {
		e.preventDefault();
		busy = true;
		error = '';
		let website = f.website.trim();
		if (website && !/^https?:\/\//.test(website)) website = 'https://' + website;
		try {
			await saveRecord('contacts', { ...f, name: f.name.trim(), website, tags }, isNew ? undefined : c.id);
			onclose();
		} catch (err) {
			const d = err?.response?.data ?? {};
			error = d.email ? 'Die E-Mail-Adresse sieht nicht richtig aus.' : d.website ? 'Die Webseite sieht nicht richtig aus.' : 'Speichern hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}

	async function remove() {
		busy = true;
		try {
			await deleteRecord('contacts', c.id);
			onclose();
		} catch {
			error = 'Löschen hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="ct-title">
	<form onsubmit={save}>
		<header>
			<h2 id="ct-title">{isNew ? 'Neuer Kontakt' : 'Kontakt bearbeiten'}</h2>
			<button type="button" class="x" onclick={() => dialog.close()} aria-label="Schließen"><Icon name="close" /></button>
		</header>
		<div class="row">
			<!-- svelte-ignore a11y_autofocus -->
			<label class="field">Name<input bind:value={f.name} required maxlength="200" autofocus /></label>
			<label class="field">Firma<input bind:value={f.company} maxlength="200" /></label>
			<label class="field">Funktion<input bind:value={f.role} maxlength="200" placeholder="z. B. Geschäftsführer" /></label>
			<label class="field">Zuständig bei uns
				<select bind:value={f.owner}>
					<option value="">Niemand</option>
					{#each app.users as u (u.id)}<option value={u.id}>{displayName(u)}</option>{/each}
				</select>
			</label>
			<label class="field">E-Mail<input type="email" bind:value={f.email} /></label>
			<label class="field">Telefon<input type="tel" bind:value={f.phone} maxlength="60" /></label>
			<label class="field wide">Webseite<input bind:value={f.website} placeholder="www.beispiel.de" /></label>
		</div>
		<fieldset>
			<legend>Einordnung</legend>
			<div class="tags">
				{#each TAGS as t (t.id)}
					<button type="button" class:on={tags.includes(t.id)} aria-pressed={tags.includes(t.id)} style="--bg:{t.bg};--ink:{t.ink}" onclick={() => toggleTag(t.id)}>{t.label}</button>
				{/each}
			</div>
		</fieldset>
		<label class="field">Notizen<textarea bind:value={f.notes} maxlength="10000" placeholder="Was wissen wir, was wurde besprochen?"></textarea></label>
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
	dialog { border: 0; border-radius: 22px; padding: 0; width: min(640px, calc(100vw - 24px)); max-height: calc(100vh - 24px); }
	dialog::backdrop { background: rgba(18, 36, 29, 0.55); }
	form { padding: 26px; display: flex; flex-direction: column; gap: 16px; }
	header { display: flex; align-items: center; justify-content: space-between; }
	h2 { font-size: 22px; }
	.x { width: 44px; height: 44px; border: 0; background: var(--ground); border-radius: 10px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
	.row { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
	.wide { grid-column: 1 / -1; }
	fieldset { border: 0; padding: 0; margin: 0; }
	legend { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 6px; }
	.tags { display: flex; flex-wrap: wrap; gap: 8px; }
	.tags button { min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #d7dbd3; background: #fff; font-weight: 600; font-size: 14px; cursor: pointer; }
	.tags button.on { background: var(--bg); color: var(--ink); border-color: var(--ink); }
	footer { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
	.spacer { flex: 1; }
	.err { margin: 0; background: var(--late-bg); color: var(--late-ink); padding: 10px 12px; border-radius: 10px; font-weight: 600; font-size: 14px; }
</style>
