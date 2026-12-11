<script>
	import { app, saveTask, deleteTask } from '#lib/store.svelte.js';
	import { STATUS, displayName } from '#lib/pb.js';
	import { toInputDate, fromInputDate } from '#lib/dates.js';
	import { REMINDERS } from '#lib/kinds.js';
	import Icon from '#lib/Icon.svelte';
	import { untrack } from 'svelte';

	// task: bestehende Aufgabe oder null für neu; onclose: schließt den Dialog
	let { task = null, onclose } = $props();
	// Startwerte einmalig übernehmen, danach bearbeitet das Formular eine Kopie
	const start = untrack(() => task);

	let dialog;
	let title = $state(start?.title ?? '');
	let description = $state(start?.description ?? '');
	let assignee = $state(start?.assignee ?? app.user?.id ?? '');
	let due = $state(toInputDate(start?.due));
	let status = $state(start?.status ?? 'offen');
	let project = $state(start?.project ?? '');
	let reminder = $state(start?.reminder || 'am_tag');
	const isNew = !start?.id;
	let busy = $state(false);
	let error = $state('');
	let confirmDelete = $state(false);

	$effect(() => {
		dialog.showModal();
	});

	async function save(e) {
		e.preventDefault();
		if (!title.trim()) return;
		busy = true;
		error = '';
		try {
			await saveTask(
				{ title: title.trim(), description, assignee: assignee || '', due: fromInputDate(due), status, project, reminder },
				isNew ? undefined : start.id
			);
			onclose();
		} catch (err) {
			error = 'Speichern hat nicht geklappt. Bitte nochmal versuchen.';
			console.error(err);
		} finally {
			busy = false;
		}
	}

	async function remove() {
		busy = true;
		try {
			await deleteTask(start.id);
			onclose();
		} catch {
			error = 'Löschen hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="dlg-title">
	<form onsubmit={save}>
		<header>
			<h2 id="dlg-title">{isNew ? 'Neue Aufgabe' : 'Aufgabe bearbeiten'}</h2>
			<button type="button" class="x" onclick={() => dialog.close()} aria-label="Schließen"><Icon name="close" /></button>
		</header>

		<label class="field">
			Was ist zu tun?
			<!-- svelte-ignore a11y_autofocus -->
			<input bind:value={title} required maxlength="200" placeholder="z. B. Hetzner-Kosten prüfen" autofocus />
		</label>

		<div class="row">
			<label class="field">
				Zuständig
				<select bind:value={assignee}>
					<option value="">Noch offen</option>
					{#each app.users as u (u.id)}
						<option value={u.id}>{displayName(u)}{u.id === app.user?.id ? ' (ich)' : ''}</option>
					{/each}
				</select>
			</label>
			<label class="field">
				Fällig am
				<input type="date" bind:value={due} />
			</label>
		</div>

		<div class="row">
			<label class="field">
				Projekt
				<select bind:value={project}>
					<option value="">Kein Projekt</option>
					{#each app.projects as p (p.id)}
						<option value={p.id}>{p.name}</option>
					{/each}
				</select>
			</label>
			<label class="field">
				Erinnerung
				<select bind:value={reminder} disabled={!due}>
					{#each REMINDERS as r (r.id)}<option value={r.id}>{r.label}</option>{/each}
				</select>
			</label>
		</div>

		<fieldset>
			<legend>Status</legend>
			<div class="seg">
				{#each STATUS as s (s.id)}
					<label class:on={status === s.id}>
						<input type="radio" name="status" value={s.id} bind:group={status} class="sr-only" />
						{s.label}
					</label>
				{/each}
			</div>
		</fieldset>

		<label class="field">
			Notizen
			<textarea bind:value={description} maxlength="5000" placeholder="Details, Links, nächste Schritte"></textarea>
		</label>

		{#if error}<p class="err" role="alert">{error}</p>{/if}

		<footer>
			{#if !isNew}
				{#if confirmDelete}
					<button type="button" class="btn danger" onclick={remove} disabled={busy}>Wirklich löschen</button>
				{:else}
					<button type="button" class="btn ghost" onclick={() => (confirmDelete = true)}>
						<Icon name="trash" size={16} /> Löschen
					</button>
				{/if}
			{/if}
			<span class="spacer"></span>
			<button type="button" class="btn ghost" onclick={() => dialog.close()}>Abbrechen</button>
			<button type="submit" class="btn mint" disabled={busy}>{busy ? 'Speichern …' : 'Speichern'}</button>
		</footer>
	</form>
</dialog>

<style>
	dialog {
		border: 0;
		border-radius: 22px;
		padding: 0;
		width: min(560px, calc(100vw - 24px));
		max-height: calc(100vh - 24px);
	}
	dialog::backdrop {
		background: rgba(18, 36, 29, 0.55);
	}
	form {
		padding: 26px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	h2 {
		font-size: 22px;
	}
	.x {
		width: 44px;
		height: 44px;
		border: 0;
		background: var(--ground);
		border-radius: 10px;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 14px;
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0;
	}
	legend {
		font-size: 13px;
		font-weight: 600;
		color: var(--muted);
		margin-bottom: 6px;
	}
	.seg {
		display: flex;
		background: var(--ground);
		border-radius: 10px;
		padding: 4px;
		gap: 4px;
	}
	.seg label {
		flex: 1;
		min-height: 38px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 8px;
		font-weight: 600;
		font-size: 14px;
		cursor: pointer;
	}
	.seg label.on {
		background: #fff;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
	}
	.seg label:focus-within {
		outline: 2px solid var(--mint);
	}
	footer {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
		align-items: center;
	}
	.spacer {
		flex: 1;
	}
	.err {
		margin: 0;
		background: var(--late-bg);
		color: var(--late-ink);
		padding: 10px 12px;
		border-radius: 10px;
		font-weight: 600;
		font-size: 14px;
	}
</style>
