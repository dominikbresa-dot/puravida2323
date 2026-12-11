<script>
	import { untrack } from 'svelte';
	import { app, saveRecord, deleteRecord } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { KINDS } from '#lib/kinds.js';
	import { toInputDateTime, fromInputDateTime, allDayDate, fromInputDate } from '#lib/dates.js';
	import Icon from '#lib/Icon.svelte';

	// event: bestehender Termin, oder Vorlage { start, end, all_day } für neu
	let { event = null, onclose } = $props();
	const start = untrack(() => event ?? {});
	const isNew = !start.id;

	let dialog;
	let title = $state(start.title ?? '');
	let kindId = $state(start.kind || 'termin');
	let allDay = $state(!!start.all_day);
	let startDate = $state(allDayDate(start.start));
	let endDate = $state(allDayDate(start.end || start.start));
	let startTime = $state(toInputDateTime(start.start));
	let endTime = $state(toInputDateTime(start.end));
	let location = $state(start.location ?? '');
	let description = $state(start.description ?? '');
	let project = $state(start.project ?? '');
	let attendees = $state([...(start.attendees ?? (app.user ? [app.user.id] : []))]);
	let busy = $state(false);
	let error = $state('');
	let confirmDelete = $state(false);

	$effect(() => {
		dialog.showModal();
	});

	// Startzeit vorbelegen: nächste volle Stunde
	if (!startTime) {
		const d = new Date();
		d.setMinutes(0, 0, 0);
		d.setHours(d.getHours() + 1);
		startTime = toInputDateTime(d.toISOString());
	}
	if (!startDate) startDate = startTime.slice(0, 10);
	if (!endDate) endDate = startDate;

	function togglePerson(id) {
		attendees = attendees.includes(id) ? attendees.filter((a) => a !== id) : [...attendees, id];
	}

	async function save(e) {
		e.preventDefault();
		error = '';
		let data;
		if (allDay) {
			if (endDate < startDate) endDate = startDate;
			data = { start: fromInputDate(startDate), end: fromInputDate(endDate), all_day: true };
		} else {
			if (!startTime) return;
			let end = endTime;
			if (!end || end <= startTime) {
				const d = new Date(startTime);
				d.setHours(d.getHours() + 1);
				end = toInputDateTime(d.toISOString());
			}
			data = { start: fromInputDateTime(startTime), end: fromInputDateTime(end), all_day: false };
		}
		busy = true;
		try {
			await saveRecord(
				'events',
				{ ...data, title: title.trim(), kind: kindId, location, description, attendees, project },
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
			await deleteRecord('events', start.id);
			onclose();
		} catch {
			error = 'Löschen hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}
</script>

<dialog bind:this={dialog} onclose={onclose} aria-labelledby="ev-title">
	<form onsubmit={save}>
		<header>
			<h2 id="ev-title">{isNew ? 'Neuer Termin' : 'Termin bearbeiten'}</h2>
			<button type="button" class="x" onclick={() => dialog.close()} aria-label="Schließen"><Icon name="close" /></button>
		</header>

		<label class="field">
			Titel
			<!-- svelte-ignore a11y_autofocus -->
			<input bind:value={title} required maxlength="200" placeholder="z. B. Wochencall" autofocus />
		</label>

		<fieldset>
			<legend>Art</legend>
			<div class="kinds">
				{#each KINDS as k (k.id)}
					<label class:on={kindId === k.id} style="--bg:{k.bg};--ink:{k.ink}">
						<input type="radio" name="kind" value={k.id} bind:group={kindId} class="sr-only" />
						<span class="dot" aria-hidden="true"></span>{k.label}
					</label>
				{/each}
			</div>
		</fieldset>

		<label class="check">
			<input type="checkbox" bind:checked={allDay} />
			Ganztägig
		</label>

		<div class="row">
			{#if allDay}
				<label class="field">Von<input type="date" bind:value={startDate} required /></label>
				<label class="field">Bis<input type="date" bind:value={endDate} min={startDate} /></label>
			{:else}
				<label class="field">Beginn<input type="datetime-local" bind:value={startTime} required /></label>
				<label class="field">Ende<input type="datetime-local" bind:value={endTime} min={startTime} /></label>
			{/if}
		</div>

		<label class="field">
			Ort oder Link
			<input bind:value={location} maxlength="300" placeholder="z. B. Video-Call oder Adresse" />
		</label>

		{#if app.projects.length}
			<label class="field">
				Projekt
				<select bind:value={project}>
					<option value="">Kein Projekt</option>
					{#each app.projects as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
				</select>
			</label>
		{/if}

		<fieldset>
			<legend>Wer ist dabei?</legend>
			<div class="people">
				{#each app.users as u (u.id)}
					<button type="button" class:on={attendees.includes(u.id)} aria-pressed={attendees.includes(u.id)} onclick={() => togglePerson(u.id)}>
						{#if attendees.includes(u.id)}<Icon name="tick" size={14} />{/if}
						{displayName(u)}
					</button>
				{/each}
			</div>
		</fieldset>

		<label class="field">
			Notizen
			<textarea bind:value={description} maxlength="5000" placeholder="Agenda, Unterlagen, Zugangsdaten zum Call"></textarea>
		</label>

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
	dialog { border: 0; border-radius: 22px; padding: 0; width: min(580px, calc(100vw - 24px)); max-height: calc(100vh - 24px); }
	dialog::backdrop { background: rgba(18, 36, 29, 0.55); }
	form { padding: 26px; display: flex; flex-direction: column; gap: 16px; }
	header { display: flex; align-items: center; justify-content: space-between; }
	h2 { font-size: 22px; }
	.x { width: 44px; height: 44px; border: 0; background: var(--ground); border-radius: 10px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
	.row { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
	fieldset { border: 0; padding: 0; margin: 0; }
	legend { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 6px; }
	.kinds, .people { display: flex; flex-wrap: wrap; gap: 8px; }
	.kinds label { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 14px; border-radius: 10px; background: var(--ground); font-weight: 600; font-size: 14px; cursor: pointer; }
	.kinds label.on { background: var(--bg); color: var(--ink); }
	.kinds label:focus-within { outline: 2px solid var(--forest); }
	.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--bg); box-shadow: 0 0 0 2px #fff; }
	.people button { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid #d7dbd3; background: #fff; font-weight: 600; font-size: 14px; cursor: pointer; }
	.people button.on { background: var(--forest); color: #fff; border-color: var(--forest); }
	.check { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 14px; min-height: 44px; }
	.check input { width: 20px; height: 20px; accent-color: var(--green-ink); }
	footer { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
	.spacer { flex: 1; }
	.err { margin: 0; background: var(--late-bg); color: var(--late-ink); padding: 10px 12px; border-radius: 10px; font-weight: 600; font-size: 14px; }
</style>
