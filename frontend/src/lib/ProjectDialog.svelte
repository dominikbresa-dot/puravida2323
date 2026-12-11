<script>
	import { untrack } from 'svelte';
	import { app, saveRecord, deleteRecord } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { allDayDate, fromInputDate } from '#lib/dates.js';
	import { PROJECT_COLORS, PROJECT_STATUS } from '#lib/kinds.js';
	import Icon from '#lib/Icon.svelte';

	let { project = null, onclose, onsaved } = $props();
	const p = untrack(() => project ?? {});
	const isNew = !p.id;

	const today = new Date().toISOString().slice(0, 10);
	const inMonths = (n) => {
		const d = new Date();
		d.setMonth(d.getMonth() + n);
		return d.toISOString().slice(0, 10);
	};

	let dialog;
	let name = $state(p.name ?? '');
	let description = $state(p.description ?? '');
	let color = $state(p.color || PROJECT_COLORS[app.projects.length % PROJECT_COLORS.length]);
	let start = $state(allDayDate(p.start) || today);
	let end = $state(allDayDate(p.end) || inMonths(2));
	let status = $state(p.status || 'laufend');
	let lead = $state(p.lead ?? app.user?.id ?? '');
	let busy = $state(false);
	let error = $state('');
	let confirmDelete = $state(false);

	$effect(() => {
		dialog.showModal();
	});

	async function save(e) {
		e.preventDefault();
		if (end && start && end < start) end = start;
		busy = true;
		try {
			const rec = await saveRecord('projects', { name: name.trim(), description, color, start: fromInputDate(start), end: fromInputDate(end), status, lead }, isNew ? undefined : p.id);
			onsaved?.(rec);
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
			await deleteRecord('projects', p.id);
			onsaved?.(null);
			dialog.close();
		} catch {
			error = 'Löschen hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="pd-title">
	<form onsubmit={save}>
		<header>
			<h2 id="pd-title">{isNew ? 'Neues Projekt' : 'Projekt bearbeiten'}</h2>
			<button type="button" class="x" onclick={() => dialog.close()} aria-label="Schließen"><Icon name="close" /></button>
		</header>
		<!-- svelte-ignore a11y_autofocus -->
		<label class="field">Name<input bind:value={name} required maxlength="200" autofocus placeholder="z. B. Webseite Relaunch" /></label>
		<div class="row">
			<label class="field">Start<input type="date" bind:value={start} required /></label>
			<label class="field">Ende<input type="date" bind:value={end} min={start} required /></label>
		</div>
		<div class="row">
			<label class="field">Verantwortlich
				<select bind:value={lead}>
					<option value="">Noch offen</option>
					{#each app.users as u (u.id)}<option value={u.id}>{displayName(u)}</option>{/each}
				</select>
			</label>
			<label class="field">Stand
				<select bind:value={status}>
					{#each PROJECT_STATUS as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
				</select>
			</label>
		</div>
		<fieldset>
			<legend>Farbe im Zeitstrahl</legend>
			<div class="colors">
				{#each PROJECT_COLORS as c (c)}
					<label class="sw" class:on={color === c} style="background:{c}">
						<input type="radio" name="color" value={c} bind:group={color} class="sr-only" />
						<span class="sr-only">Farbe {c}</span>
						{#if color === c}<Icon name="tick" size={18} />{/if}
					</label>
				{/each}
			</div>
		</fieldset>
		<label class="field">Worum geht es?<textarea bind:value={description} maxlength="5000" rows="3" placeholder="Ziel, wichtige Links, Absprachen"></textarea></label>
		{#if error}<p class="err" role="alert">{error}</p>{/if}
		<footer>
			{#if !isNew}
				{#if confirmDelete}
					<button type="button" class="btn danger" onclick={remove} disabled={busy}>Wirklich löschen</button>
				{:else}
					<button type="button" class="btn ghost" onclick={() => (confirmDelete = true)}><Icon name="trash" size={16} /> Löschen</button>
				{/if}
			{/if}
			<span class="grow"></span>
			<button type="button" class="btn ghost" onclick={() => dialog.close()}>Abbrechen</button>
			<button class="btn mint" disabled={busy || !name.trim()}>Speichern</button>
		</footer>
		{#if confirmDelete}<p class="muted hint">Aufgaben und Termine bleiben erhalten, sie verlieren nur die Zuordnung.</p>{/if}
	</form>
</dialog>

<style>
	dialog { border: 0; border-radius: 22px; padding: 0; width: min(560px, calc(100vw - 24px)); max-height: calc(100vh - 24px); }
	dialog::backdrop { background: rgba(18, 36, 29, 0.55); }
	form { padding: 26px; display: flex; flex-direction: column; gap: 16px; }
	header { display: flex; justify-content: space-between; align-items: center; }
	.x { width: 44px; height: 44px; border: 0; background: transparent; cursor: pointer; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
	.x:hover { background: var(--ground); }
	.row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
	@media (max-width: 520px) { .row { grid-template-columns: 1fr; } }
	fieldset { border: 0; padding: 0; margin: 0; }
	legend { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 6px; }
	.colors { display: flex; gap: 8px; flex-wrap: wrap; }
	.sw { width: 44px; height: 44px; border-radius: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; color: var(--forest); }
	.sw.on { box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--forest); }
	footer { display: flex; gap: 8px; flex-wrap: wrap; }
	.grow { flex: 1; }
	.err { color: var(--late-ink); margin: 0; }
	.hint { margin: 0; font-size: 13px; }
</style>
