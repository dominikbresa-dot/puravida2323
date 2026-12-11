<script>
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { pb, displayName } from '#lib/pb.js';
	import { app, saveRecord, deleteRecord, refreshFileToken, files } from '#lib/store.svelte.js';
	import { allDayDate, fromInputDate } from '#lib/dates.js';
	import { REMINDERS } from '#lib/kinds.js';
	import { matchPerson, parseFrist, iso } from '#lib/protocol.js';
	import Icon from '#lib/Icon.svelte';

	const id = $derived(page.params.id);
	let rec = $state(null);
	let data = $state({ list: [], decisions: [], next: '', format: '' });
	let missing = $state(false);
	let project = $state('');
	let busy = $state(false);
	let error = $state('');
	let result = $state(null);
	let kiAvailable = $state(false);
	let kiBusy = $state(false);
	let noteSaved = $state(false);
	let confirmDelete = $state(false);
	let filter = $state('alle');

	$effect(() => {
		const pid = id;
		missing = false;
		result = null;
		refreshFileToken();
		pb.collection('protocols')
			.getOne(pid)
			.then((r) => {
				rec = r;
				const d = r.items && typeof r.items === 'object' ? r.items : {};
				data = { list: d.list ?? [], decisions: d.decisions ?? [], next: d.next ?? '', format: d.format ?? '' };
				project = r.project || '';
			})
			.catch(() => (missing = true));
		pb.send('/api/protokoll/ki', {}).then((r) => (kiAvailable = !!r.available)).catch(() => {});
	});

	// Änderungen an der Prüfliste nach kurzer Pause speichern
	let timer;
	function persist() {
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (rec) pb.collection('protocols').update(rec.id, { items: $state.snapshot(data), project }).catch(() => {});
		}, 800);
	}

	const pending = $derived(data.list.filter((i) => !i.created));
	const chosen = $derived(pending.filter((i) => i.include));
	const chosenTasks = $derived(chosen.filter((i) => i.type !== 'event'));
	const chosenEvents = $derived(chosen.filter((i) => i.type === 'event'));
	const noPerson = $derived(chosenTasks.filter((i) => !i.assignee).length);
	const shown = $derived(
		data.list
			.map((item, index) => ({ item, index }))
			.filter(({ item }) => (filter === 'offen' ? !item.created && !item.assignee && item.type !== 'event' : filter === 'gewaehlt' ? item.include && !item.created : true))
	);

	function update(index, patch) {
		data.list[index] = { ...data.list[index], ...patch };
		persist();
	}

	function setAll(include) {
		data.list = data.list.map((i) => (i.created ? i : { ...i, include }));
		persist();
	}

	let bulkPerson = $state('');
	function assignEmpty() {
		if (!bulkPerson) return;
		data.list = data.list.map((i) => (!i.created && i.include && !i.assignee && i.type !== 'event' ? { ...i, assignee: bulkPerson } : i));
		bulkPerson = '';
		persist();
	}

	function addRow() {
		const d = new Date();
		d.setDate(d.getDate() + 7);
		data.list = [...data.list, { type: 'task', include: true, title: '', description: '', assignee: '', due: iso(d), reminder: 'vortag', source: 'Ergänzt', estimated: false }];
		persist();
	}

	async function create() {
		error = '';
		busy = true;
		try {
			const items = chosen.map((i) => ({ type: i.type ?? 'task', title: i.title, description: i.description, assignee: i.assignee, due: i.due, reminder: i.reminder }));
			const res = await pb.send(`/api/protokoll/${rec.id}/anlegen`, { method: 'POST', body: { items, project } });
			data.list = data.list.map((i) => (i.include && !i.created ? { ...i, created: true } : i));
			const updated = await pb.collection('protocols').update(rec.id, { items: $state.snapshot(data), project });
			rec = updated;
			result = { tasks: res.created.length, events: res.events };
		} catch (err) {
			error = err?.message || 'Anlegen hat nicht geklappt.';
		} finally {
			busy = false;
		}
	}

	async function runKi() {
		kiBusy = true;
		error = '';
		try {
			const r = await pb.send('/api/protokoll/ki', {
				method: 'POST',
				body: { text: rec.text, today: new Date().toISOString().slice(0, 10), people: app.users.map((u) => displayName(u)) }
			});
			const base = rec.meeting_date ? new Date(allDayDate(rec.meeting_date) + 'T12:00:00') : new Date();
			const fallback = new Date(Math.max(base.getTime(), Date.now()) + 7 * 86400000);
			const kept = data.list.filter((i) => i.created);
			const fresh = (r.tasks ?? []).map((t) => {
				const due = /^\d{4}-\d{2}-\d{2}$/.test(t.due ?? '') ? t.due : parseFrist(t.due_text, base);
				return {
					type: 'task',
					include: true,
					title: String(t.title ?? '').slice(0, 200),
					description: t.description ?? '',
					person: t.person ?? '',
					assignee: matchPerson(t.person, app.users),
					due: due || iso(fallback),
					estimated: !due,
					due_text: t.due_text ?? '',
					reminder: 'vortag',
					source: 'KI'
				};
			});
			data = { ...data, list: [...kept, ...fresh], decisions: (r.decisions ?? []).map((d) => ({ text: String(d), reason: '' })) };
			if (r.summary) rec.summary = r.summary;
			persist();
		} catch (err) {
			error = err?.message || 'Die KI hat nicht geantwortet.';
		} finally {
			kiBusy = false;
		}
	}

	async function saveAsNote() {
		const parts = [];
		if (rec.summary) parts.push('Zusammenfassung\n' + rec.summary);
		if (data.next) parts.push('Nächste Schritte\n' + data.next);
		if (data.decisions.length) parts.push('Entscheidungen\n' + data.decisions.map((d) => '• ' + d.text + (d.reason ? `\n  (${d.reason})` : '')).join('\n'));
		await saveRecord('notes', { title: 'Protokoll: ' + rec.title, body: parts.join('\n\n').slice(0, 20000), pinned: false });
		noteSaved = true;
	}

	async function remove() {
		await deleteRecord('protocols', rec.id);
		goto('/protokolle');
	}

	const pdfUrl = $derived(rec?.pdf && files.token ? pb.files.getURL(rec, rec.pdf, { token: files.token }) : '');
	function fmt(v) {
		const s = allDayDate(v);
		return s ? new Date(s + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
	}
	const SOURCE_TONE = { 'Action Point': 'mint', 'Offener Punkt': 'sand', 'Umsetzung offen': 'blue', 'Nächster Termin': 'dark', KI: 'blue', Ergänzt: '', Gefunden: '' };
</script>

<svelte:head><title>{rec?.title ?? 'Protokoll'} · SynerGrow</title></svelte:head>

{#if missing}
	<div class="card empty">
		<p><strong>Dieses Protokoll gibt es nicht mehr.</strong></p>
		<a class="btn ghost" href="/protokolle">Zu den Protokollen</a>
	</div>
{:else if !rec}
	<p class="muted">Lädt …</p>
{:else}
	<header class="top">
		<div>
			<a class="back" href="/protokolle"><Icon name="back" size={16} /> Protokolle</a>
			<h1>{rec.title}</h1>
			<p class="muted sub">{fmt(rec.meeting_date || rec.created)}{rec.participants ? ` · ${rec.participants}` : ''}</p>
		</div>
		<div class="actions">
			{#if pdfUrl}<a class="btn ghost" href={pdfUrl} target="_blank" rel="noopener"><Icon name="doc" size={18} /> PDF ansehen</a>{/if}
			{#if kiAvailable}
				<button class="btn ghost" onclick={runKi} disabled={kiBusy}>{kiBusy ? 'KI liest …' : 'Mit KI neu auswerten'}</button>
			{/if}
		</div>
	</header>

	{#if result}
		<div class="success" role="status">
			<span class="ok"><Icon name="tick" size={22} /></span>
			<span>
				<strong>{result.tasks} Aufgaben{result.events ? ` und ${result.events} Termin${result.events > 1 ? 'e' : ''}` : ''} angelegt.</strong>
				Alle Beteiligten sehen sie sofort, Erinnerungen laufen über das Kalender-Abo.
			</span>
			<a class="btn mint" href="/aufgaben">Zu den Aufgaben</a>
		</div>
	{/if}

	<div class="layout">
		<section class="card check" aria-labelledby="pl">
			<div class="phead">
				<div>
					<h2 id="pl">Prüfliste</h2>
					<p class="muted small">
						{#if data.format === 'kontora'}Kontora-Protokoll erkannt.{:else if data.list.some((i) => i.source === 'KI')}Von der KI vorgeschlagen.{:else}Automatisch gefunden, bitte genau prüfen.{/if}
						Haken raus, was keine Aufgabe ist. Person, Frist und Erinnerung kannst du anpassen.
					</p>
				</div>
			</div>

			{#if pending.length}
				<div class="bulk">
					<label class="field grow">Alles einem Projekt zuordnen
						<select bind:value={project} onchange={persist}>
							<option value="">Kein Projekt</option>
							{#each app.projects as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
						</select>
					</label>
					{#if noPerson}
						<label class="field grow">{noPerson} ohne Person, zuweisen an
							<span class="inline">
								<select bind:value={bulkPerson}>
									<option value="">Person wählen</option>
									{#each app.users as u (u.id)}<option value={u.id}>{displayName(u)}</option>{/each}
								</select>
								<button class="btn ghost" onclick={assignEmpty} disabled={!bulkPerson}>Zuweisen</button>
							</span>
						</label>
					{/if}
				</div>
				<div class="filters">
					<div class="seg" role="group" aria-label="Anzeigen">
						<button class:on={filter === 'alle'} onclick={() => (filter = 'alle')}>Alle {data.list.length}</button>
						<button class:on={filter === 'gewaehlt'} onclick={() => (filter = 'gewaehlt')}>Ausgewählt {chosen.length}</button>
						<button class:on={filter === 'offen'} onclick={() => (filter = 'offen')}>Ohne Person {noPerson}</button>
					</div>
					<span class="links">
						<button class="link" onclick={() => setAll(true)}>Alle wählen</button>
						<button class="link" onclick={() => setAll(false)}>Keine</button>
					</span>
				</div>
			{/if}

			<ol class="items">
				{#each shown as { item, index } (index)}
					<li class:off={!item.include && !item.created} class:created={item.created} class:event={item.type === 'event'}>
						<label class="tick">
							<input type="checkbox" checked={item.include || item.created} disabled={item.created} onchange={(e) => update(index, { include: e.currentTarget.checked })} />
							<span class="sr-only">Übernehmen</span>
						</label>
						<div class="ibody">
							<div class="irow1">
								{#if item.source}<span class="src {SOURCE_TONE[item.source] ?? ''}">{#if item.type === 'event'}<Icon name="calendar" size={12} /> {/if}{item.source}</span>{/if}
								{#if item.created}<span class="src mint"><Icon name="tick" size={12} /> angelegt</span>{/if}
								{#if item.duplicateOf && !item.created}<span class="dup">ähnlich wie „{item.duplicateOf}“</span>{/if}
							</div>
							<textarea class="title" rows="1" value={item.title} disabled={item.created} placeholder="Was ist zu tun?" aria-label="Titel" maxlength="200" onchange={(e) => update(index, { title: e.currentTarget.value })}></textarea>
							<div class="irow2">
								{#if item.type !== 'event'}
									<label class="mini" class:warn={!item.assignee && item.include && !item.created}>
										<span>Wer</span>
										<select value={item.assignee} disabled={item.created} onchange={(e) => update(index, { assignee: e.currentTarget.value, guessed: false })}>
											<option value="">Niemand</option>
											{#each app.users as u (u.id)}<option value={u.id}>{displayName(u)}</option>{/each}
										</select>
										{#if item.guessed && item.assignee}<small>aus dem Text erkannt</small>{/if}
									</label>
								{/if}
								<label class="mini" class:soft={item.estimated}>
									<span>{item.type === 'event' ? 'Wann' : 'Bis'}</span>
									<input type="date" value={item.due} disabled={item.created} onchange={(e) => update(index, { due: e.currentTarget.value, estimated: false })} />
									{#if item.estimated && !item.created}<small>geschätzt</small>{:else if item.due_text}<small>„{item.due_text}“</small>{/if}
								</label>
								{#if item.type !== 'event'}
									<label class="mini">
										<span>Erinnern</span>
										<select value={item.reminder} disabled={item.created} onchange={(e) => update(index, { reminder: e.currentTarget.value })}>
											{#each REMINDERS as r (r.id)}<option value={r.id}>{r.label}</option>{/each}
										</select>
									</label>
								{/if}
							</div>
							{#if item.description}
								<details>
									<summary>Details aus dem Protokoll</summary>
									<p>{item.description}</p>
								</details>
							{/if}
						</div>
					</li>
				{/each}
			</ol>
			{#if pending.length || !data.list.length}
				<button class="link add" onclick={addRow}><Icon name="plus" size={16} /> Aufgabe ergänzen</button>
			{/if}

			{#if error}<p class="err" role="alert">{error}</p>{/if}

			{#if chosen.length}
				<div class="cta">
					<span class="muted small">
						{#if noPerson}{noPerson} ohne Person, die landen unter „Ohne Zuständigkeit“.{:else}Alles zugewiesen.{/if}
					</span>
					<button class="btn mint big" onclick={create} disabled={busy || !chosen.length || chosen.some((i) => !i.title.trim())}>
						<Icon name="tick" size={18} />
						{busy ? 'Wird angelegt …' : `${chosenTasks.length} Aufgaben${chosenEvents.length ? ` und ${chosenEvents.length} Termin` : ''} anlegen`}
					</button>
				</div>
			{/if}
		</section>

		<aside class="side">
			{#if rec.summary}
				<section class="card">
					<h2>Auf einen Blick</h2>
					<p class="prose">{rec.summary}</p>
				</section>
			{/if}
			{#if data.next}
				<section class="card">
					<h2>Nächste Schritte</h2>
					<p class="prose">{data.next}</p>
				</section>
			{/if}
			{#if data.decisions.length}
				<section class="card">
					<h2>Entscheidungen</h2>
					<ul class="dec">
						{#each data.decisions as d, i (i)}
							<li><span class="num">{i + 1}</span><span>{d.text}{#if d.reason}<small class="muted">{d.reason}</small>{/if}</span></li>
						{/each}
					</ul>
				</section>
			{/if}
			{#if rec.summary || data.decisions.length}
				<button class="btn ghost" onclick={saveAsNote} disabled={noteSaved}>
					<Icon name="note" size={18} /> {noteSaved ? 'Als Notiz gespeichert' : 'Zusammenfassung als Notiz speichern'}
				</button>
			{/if}
			<div class="danger">
				{#if confirmDelete}
					<p class="small">Protokoll löschen? Angelegte Aufgaben bleiben.</p>
					<button class="btn danger" onclick={remove}>Ja, löschen</button>
					<button class="btn ghost" onclick={() => (confirmDelete = false)}>Abbrechen</button>
				{:else}
					<button class="btn ghost" onclick={() => (confirmDelete = true)}><Icon name="trash" size={16} /> Protokoll löschen</button>
				{/if}
			</div>
		</aside>
	</div>
{/if}

<style>
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
	.back { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; font-size: 14px; text-decoration: none; min-height: 32px; }
	h1 { font-size: 30px; }
	.sub { margin: 6px 0 0; }
	.actions { display: flex; gap: 8px; flex-wrap: wrap; }
	.success { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; background: var(--forest); color: #fff; border-radius: var(--radius); padding: 16px 20px; margin-bottom: 20px; }
	.success > span:nth-child(2) { flex: 1 1 300px; }
	.ok { width: 44px; height: 44px; border-radius: 50%; background: var(--mint); color: var(--forest); display: flex; align-items: center; justify-content: center; flex: none; }
	.layout { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(280px, 1fr); gap: 20px; align-items: start; }
	@media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
	h2 { font-size: 20px; margin-bottom: 8px; }
	.small { font-size: 13px; }
	.phead p { margin: 0 0 14px; }
	.bulk { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
	.grow { flex: 1 1 220px; }
	.inline { display: flex; gap: 8px; }
	.inline select { flex: 1; }
	.filters { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
	.seg { display: flex; background: var(--ground); border-radius: 12px; padding: 4px; gap: 4px; flex-wrap: wrap; }
	.seg button { min-height: 36px; padding: 0 12px; border: 0; border-radius: 9px; background: transparent; font-weight: 600; font-size: 13px; cursor: pointer; color: var(--muted); }
	.seg button.on { background: var(--forest); color: #fff; }
	.links { display: flex; gap: 4px; }
	.link { border: 0; background: transparent; color: var(--green-ink); font-weight: 600; font-size: 14px; cursor: pointer; min-height: 40px; padding: 0 8px; display: inline-flex; align-items: center; gap: 6px; }
	.items { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
	.items li { display: flex; gap: 10px; border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px 12px 6px; background: #fff; }
	.items li.event { background: #f3f7fd; }
	.items li.off { opacity: 0.5; background: #fafbf9; }
	.items li.created { background: #f2f8f4; border-color: #cfe7d9; }
	.tick { width: 44px; min-height: 44px; display: flex; align-items: flex-start; justify-content: center; padding-top: 8px; flex: none; cursor: pointer; }
	.tick input { width: 22px; height: 22px; accent-color: var(--green-ink); cursor: pointer; }
	.ibody { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; }
	.irow1 { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; min-height: 20px; }
	.src { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 6px; background: var(--ground); color: var(--muted); text-transform: uppercase; letter-spacing: 0.3px; }
	.src.mint { background: var(--mint-soft); color: var(--green-ink); }
	.src.sand { background: #fbf0d9; color: #6b4a0b; }
	.src.blue { background: var(--blue-bg); color: var(--blue-ink); }
	.src.dark { background: var(--forest); color: var(--mint); }
	.dup { font-size: 12px; color: var(--late-ink); }
	.title { field-sizing: content; resize: none; line-height: 1.4; font-family: inherit; border: 1px solid transparent; border-radius: 8px; padding: 6px 8px; margin-left: -8px; font-weight: 600; font-size: 15px; background: transparent; width: 100%; min-height: 40px; }
	.title:hover:not(:disabled), .title:focus { border-color: #d7dbd3; background: #fff; outline: none; }
	.irow2 { display: flex; gap: 10px; flex-wrap: wrap; }
	.mini { display: flex; flex-direction: column; gap: 2px; font-size: 11px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.3px; flex: 1 1 150px; }
	.mini select, .mini input { min-height: 40px; border-radius: 9px; border: 1px solid #d7dbd3; padding: 0 8px; background: #fff; font-size: 14px; text-transform: none; letter-spacing: 0; font-weight: 400; color: var(--ink); }
	.mini small { font-weight: 500; text-transform: none; letter-spacing: 0; font-size: 11px; }
	.mini.warn select { border-color: #f4a77a; background: #fff7f1; }
	.mini.soft input { border-style: dashed; }
	details { font-size: 13px; color: var(--muted); }
	summary { cursor: pointer; min-height: 28px; }
	details p { margin: 4px 0 0; }
	.add { margin-top: 8px; }
	.err { color: var(--late-ink); }
	.cta { position: sticky; bottom: 12px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 16px; padding: 12px 14px; background: #fff; border-radius: 14px; box-shadow: 0 6px 24px rgba(18, 36, 29, 0.14); }
	.btn.big { min-height: 52px; font-size: 16px; padding: 0 22px; }
	.side { display: flex; flex-direction: column; gap: 16px; }
	.side .card { padding: 20px; }
	.prose { margin: 0; white-space: pre-wrap; font-size: 14px; line-height: 1.55; }
	.dec { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; font-size: 14px; }
	.dec li { display: flex; gap: 10px; }
	.dec small { display: block; margin-top: 2px; font-size: 12px; }
	.num { flex: none; width: 24px; height: 24px; border-radius: 7px; background: var(--forest); color: var(--mint); font-weight: 700; font-size: 12px; display: flex; align-items: center; justify-content: center; }
	.danger { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
	.danger p { margin: 0; width: 100%; }
	.empty { text-align: center; padding: 48px; }
</style>
