<script>
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { pb, displayName, initials } from '#lib/pb.js';
	import { app, files, refreshFileToken, versionUrl, downloadUrl, uploadVersion, saveRecord, deleteRecord } from '#lib/store.svelte.js';
	import { relativeTime } from '#lib/dates.js';
	import { FILE_STATUS, fileStatus, KIND_ICON, KIND_LABEL, fileSize, extension, timecode } from '#lib/filetypes.js';
	import Icon from '#lib/Icon.svelte';

	const id = $derived(page.params.id);
	const file = $derived(app.files.find((f) => f.id === id));
	const folder = $derived(app.folders.find((f) => f.id === file?.folder));

	let versions = $state([]);
	let comments = $state([]);
	let selectedId = $state('');
	let missing = $state(false);

	// Versionen und Kommentare dieser Datei laden und live halten
	$effect(() => {
		const fileId = id;
		let stop = [];
		let alive = true;
		selectedId = '';
		missing = false;
		refreshFileToken();
		const filter = pb.filter('file = {:id}', { id: fileId });
		(async () => {
			try {
				const [v, c] = await Promise.all([
					pb.collection('file_versions').getFullList({ filter, sort: '-number' }),
					pb.collection('comments').getFullList({ filter, sort: 'created' })
				]);
				if (!alive) return;
				versions = v;
				comments = c;
				stop.push(
					await pb.collection('file_versions').subscribe('*', (e) => {
						if (e.record.file !== fileId) return;
						versions = [...versions.filter((x) => x.id !== e.record.id), ...(e.action === 'delete' ? [] : [e.record])].sort((a, b) => b.number - a.number);
					}, { filter })
				);
				stop.push(
					await pb.collection('comments').subscribe('*', (e) => {
						if (e.record.file !== fileId) return;
						comments = [...comments.filter((x) => x.id !== e.record.id), ...(e.action === 'delete' ? [] : [e.record])].sort((a, b) => (a.created < b.created ? -1 : 1));
					}, { filter })
				);
			} catch {
				missing = true;
			}
		})();
		return () => {
			alive = false;
			for (const s of stop) s();
		};
	});

	const latest = $derived(versions[0]);
	const version = $derived(versions.find((v) => v.id === selectedId) ?? latest);
	const isLatest = $derived(!version || version.id === latest?.id);
	const timed = $derived(file?.kind === 'video' || file?.kind === 'audio');
	const person = (uid) => app.users.find((u) => u.id === uid);

	// Kommentare: zur angezeigten Version (ältere ohne Version zählen zur ersten)
	let showDone = $state(false);
	const forVersion = $derived(
		comments.filter((c) => (c.version ? c.version === version?.id : version?.number === 1 || versions.length <= 1))
	);
	const visible = $derived(
		(showDone ? forVersion : forVersion.filter((c) => !c.resolved)).toSorted((a, b) => (timed ? (a.time || 0) - (b.time || 0) : 0))
	);
	const pins = $derived(forVersion.filter((c) => c.x || c.y));
	const pinNo = (c) => pins.indexOf(c) + 1;
	const doneCount = $derived(forVersion.filter((c) => c.resolved).length);
	// Offene Kommentare an älteren Versionen, damit nichts verloren geht
	const olderOpen = $derived(comments.filter((c) => !c.resolved && !forVersion.includes(c)));
	const olderVersion = $derived(versions.find((v) => v.id === olderOpen[0]?.version));

	// ---- Neuer Kommentar ----
	let body = $state('');
	let pending = $state(null); // Markierung {x, y} auf dem Foto
	let useTime = $state(true);
	let current = $state(0); // aktuelle Abspielzeit
	let duration = $state(0);
	let media = $state();
	let textarea = $state();
	let sending = $state(false);
	let error = $state('');

	function mark(e) {
		const r = e.currentTarget.getBoundingClientRect();
		pending = {
			x: Math.round(((e.clientX - r.left) / r.width) * 1000) / 10,
			y: Math.round(((e.clientY - r.top) / r.height) * 1000) / 10
		};
		textarea?.focus();
	}

	async function addComment(e) {
		e.preventDefault();
		if (!body.trim()) return;
		sending = true;
		error = '';
		try {
			const data = { file: id, version: version?.id ?? '', body: body.trim() };
			if (pending) Object.assign(data, pending);
			if (timed && useTime) data.time = Math.round(current * 10) / 10;
			const rec = await pb.collection('comments').create(data);
			comments = [...comments.filter((x) => x.id !== rec.id), rec];
			body = '';
			pending = null;
		} catch {
			error = 'Kommentar konnte nicht gespeichert werden.';
		} finally {
			sending = false;
		}
	}

	async function toggleResolved(c) {
		const rec = await pb.collection('comments').update(c.id, { resolved: !c.resolved });
		comments = comments.map((x) => (x.id === rec.id ? rec : x));
	}

	async function removeComment(c) {
		await pb.collection('comments').delete(c.id);
		comments = comments.filter((x) => x.id !== c.id);
	}

	function jump(c) {
		if (timed && media) {
			media.currentTime = c.time || 0;
			media.pause();
		}
	}

	// ---- Status und Weitergabe ----
	let handTo = $state('');
	let handNote = $state('');
	let handBusy = $state(false);
	const others = $derived(app.users.filter((u) => u.id !== app.user?.id));
	$effect(() => {
		if (!handTo && others.length) handTo = others[0].id;
	});

	async function setFileStatus(status) {
		await saveRecord('files', { status }, file.id);
	}

	async function handoff(e) {
		e.preventDefault();
		handBusy = true;
		try {
			// Gleiche Person nochmal: kurz leeren, damit wieder eine Aufgabe entsteht
			if (file.handoff_to === handTo) await pb.collection('files').update(file.id, { handoff_to: '' });
			await saveRecord('files', { handoff_to: handTo, handoff_note: handNote.trim(), status: file.status === 'freigegeben' ? 'in_arbeit' : file.status }, file.id);
			handNote = '';
		} finally {
			handBusy = false;
		}
	}

	async function approve() {
		await saveRecord('files', { status: 'freigegeben' }, file.id);
	}

	// ---- Neue Version ----
	let vPicker = $state();
	let vNote = $state('');
	let vProgress = $state(-1);
	let vError = $state('');

	async function pickVersion(e) {
		const blob = e.currentTarget.files?.[0];
		e.currentTarget.value = '';
		if (!blob) return;
		vError = '';
		vProgress = 0;
		try {
			await refreshFileToken();
			const rec = await uploadVersion(file.id, blob, vNote.trim(), (p) => (vProgress = p));
			versions = [rec, ...versions.filter((x) => x.id !== rec.id)].sort((a, b) => b.number - a.number);
			selectedId = '';
			vNote = '';
		} catch (err) {
			vError = err.message || 'Upload fehlgeschlagen';
		} finally {
			vProgress = -1;
		}
	}

	// ---- Umbenennen und Löschen ----
	let renaming = $state(false);
	let newName = $state('');
	let confirmDelete = $state(false);

	async function rename(e) {
		e.preventDefault();
		if (newName.trim()) await saveRecord('files', { name: newName.trim() }, file.id);
		renaming = false;
	}

	async function removeFile() {
		const back = file.folder ? `/dateien?ordner=${file.folder}` : '/dateien';
		await deleteRecord('files', file.id);
		goto(back);
	}
</script>

<svelte:head><title>{file?.name ?? 'Datei'} · SynerGrow</title></svelte:head>

{#if !file}
	<div class="card empty">
		{#if app.loaded || missing}
			<p><strong>Diese Datei gibt es nicht mehr.</strong></p>
			<a class="btn ghost" href="/dateien">Zu den Dateien</a>
		{:else}
			<p class="muted">Lädt …</p>
		{/if}
	</div>
{:else}
	{@const st = fileStatus(file.status)}
	<header class="top">
		<div class="title">
			<a class="back" href={file.folder ? `/dateien?ordner=${file.folder}` : '/dateien'}>
				<Icon name="back" size={16} /> {folder?.name ?? 'Dateien'}
			</a>
			{#if renaming}
				<form class="rename" onsubmit={rename}>
					<!-- svelte-ignore a11y_autofocus -->
					<input bind:value={newName} maxlength="250" autofocus aria-label="Neuer Dateiname" />
					<button class="btn mint">Speichern</button>
					<button type="button" class="btn ghost" onclick={() => (renaming = false)}>Abbrechen</button>
				</form>
			{:else}
				<h1>{file.name}</h1>
			{/if}
			<p class="muted sub">
				<span class="pill" style="background:{st.bg};color:{st.ink}">{st.label}</span>
				{KIND_LABEL[file.kind] ?? 'Datei'} · {fileSize(version?.size ?? file.size)} · hochgeladen von {displayName(person(version?.uploaded_by ?? file.created_by))}
			</p>
		</div>
		<div class="actions">
			{#if version}
				<a class="btn ghost" href={downloadUrl(version)} download><Icon name="download" size={18} /> Herunterladen</a>
			{/if}
			{#if !renaming}
				<button class="btn ghost" onclick={() => ((newName = file.name), (renaming = true))}>Umbenennen</button>
			{/if}
		</div>
	</header>

	<div class="layout">
		<div class="main">
			<section class="viewer" aria-label="Vorschau">
				{#if !version || !files.token}
					<div class="placeholder muted">Lädt …</div>
				{:else if file.kind === 'image'}
					<div class="stage">
						<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
						<img src={versionUrl(version, '1200x0')} alt={file.name} onclick={mark} />
						{#each pins as c (c.id)}
							<button
								class="pin"
								class:done={c.resolved}
								style="left:{c.x}%;top:{c.y}%"
								onclick={() => document.getElementById('c-' + c.id)?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
								aria-label="Markierung {pinNo(c)}: {c.body}">{pinNo(c)}</button
							>
						{/each}
						{#if pending}<span class="pin new" style="left:{pending.x}%;top:{pending.y}%" aria-hidden="true">+</span>{/if}
					</div>
					<p class="tip muted">Tippe ins Bild, um eine Stelle zu markieren.</p>
				{:else if file.kind === 'video'}
					<!-- svelte-ignore a11y_media_has_caption -->
					<video bind:this={media} src={versionUrl(version)} controls playsinline preload="metadata" bind:currentTime={current} bind:duration></video>
					{#if duration}
						<div class="markers" aria-label="Kommentare im Zeitverlauf">
							{#each forVersion.filter((c) => !c.resolved) as c (c.id)}
								<button class="mk" style="left:{Math.min(100, ((c.time || 0) / duration) * 100)}%" onclick={() => jump(c)} aria-label="Kommentar bei {timecode(c.time)}"></button>
							{/each}
						</div>
					{/if}
				{:else if file.kind === 'audio'}
					<div class="placeholder"><Icon name="play" size={40} /></div>
					<audio bind:this={media} src={versionUrl(version)} controls bind:currentTime={current} bind:duration></audio>
				{:else if file.kind === 'pdf'}
					<iframe src={versionUrl(version)} title={file.name}></iframe>
				{:else}
					<div class="placeholder">
						<Icon name={KIND_ICON[file.kind] ?? 'file'} size={48} />
						<b>{extension(file.name)}</b>
						<span class="muted">Für diesen Dateityp gibt es keine Vorschau.</span>
						<a class="btn mint" href={downloadUrl(version)} download><Icon name="download" size={18} /> Herunterladen</a>
					</div>
				{/if}
			</section>

			<section class="card versions" aria-labelledby="vh">
				<div class="vhead">
					<h2 id="vh"><Icon name="layers" size={18} /> Versionen</h2>
					<div class="vnew">
						<label class="sr-only" for="vnote">Was hat sich geändert?</label>
						<input id="vnote" bind:value={vNote} placeholder="Was hat sich geändert? (optional)" maxlength="300" />
						<button class="btn" onclick={() => vPicker.click()} disabled={vProgress >= 0}>
							<Icon name="upload" size={18} />
							{vProgress >= 0 ? `${Math.round(vProgress * 100)} %` : 'Neue Version'}
						</button>
						<input bind:this={vPicker} type="file" hidden onchange={pickVersion} />
					</div>
				</div>
				{#if vError}<p class="err" role="alert">{vError}</p>{/if}
				<ol class="vlist">
					{#each versions as v (v.id)}
						<li>
							<button class:on={v.id === version?.id} onclick={() => (selectedId = v.id)} aria-pressed={v.id === version?.id}>
								<span class="vn">V{v.number}</span>
								<span class="vt">
									<span>{v.note || (v.number === 1 ? 'Erste Fassung' : 'Ohne Notiz')}</span>
									<span class="muted">{displayName(person(v.uploaded_by))}, {relativeTime(v.created)} · {fileSize(v.size)}</span>
								</span>
								{#if v.id === latest?.id}<span class="pill done">aktuell</span>{/if}
							</button>
						</li>
					{/each}
				</ol>
				{#if !isLatest}<p class="muted note">Du siehst eine ältere Version. Neue Kommentare gehören zu dieser Version.</p>{/if}
			</section>
		</div>

		<aside class="side">
			<section class="card" aria-labelledby="sh">
				<h2 id="sh">Status</h2>
				<div class="seg" role="group" aria-label="Status">
					{#each FILE_STATUS as s (s.id)}
						<button class:on={file.status === s.id} aria-pressed={file.status === s.id} onclick={() => setFileStatus(s.id)}>
							<span class="dot" style="background:{s.dot}"></span>{s.label}
						</button>
					{/each}
				</div>
			</section>

			<section class="card" aria-labelledby="hh">
				<h2 id="hh">Weitergeben</h2>
				{#if file.handoff_to && file.status !== 'freigegeben'}
					<div class="holder">
						<span class="av">{initials(file.expand?.handoff_to)}</span>
						<span>
							<strong>Liegt bei {displayName(file.expand?.handoff_to)}</strong>
							{#if file.handoff_note}<span class="hnote">„{file.handoff_note}“</span>{/if}
						</span>
					</div>
					{#if file.handoff_to === app.user?.id}
						<button class="btn mint full" onclick={approve}><Icon name="tick" size={18} /> Passt so, freigeben</button>
					{/if}
				{/if}
				{#if others.length}
					<form class="hand" onsubmit={handoff}>
						<label class="field">An
							<select bind:value={handTo}>
								{#each others as u (u.id)}<option value={u.id}>{displayName(u)}</option>{/each}
							</select>
						</label>
						<label class="field">Was soll passieren?
							<textarea bind:value={handNote} rows="2" maxlength="1000" placeholder="z. B. Bitte Farben prüfen und Schnitt bei 0:40 kürzen"></textarea>
						</label>
						<button class="btn full" disabled={handBusy}><Icon name="handoff" size={18} /> Weitergeben</button>
						<p class="muted tiny">Die Person bekommt automatisch eine Aufgabe für morgen.</p>
					</form>
				{:else}
					<p class="muted">Sobald weitere Personen im Team sind, kannst du hier weitergeben.</p>
				{/if}
			</section>

			<section class="card comments" aria-labelledby="ch">
				<div class="chead">
					<h2 id="ch">Kommentare</h2>
					{#if doneCount}
						<label class="check"><input type="checkbox" bind:checked={showDone} /> {doneCount} erledigte zeigen</label>
					{/if}
				</div>
				{#if olderOpen.length && olderVersion}
					<button class="older" onclick={() => (selectedId = olderVersion.id)}>
						{olderOpen.length} offene{olderOpen.length === 1 ? 'r Kommentar' : ' Kommentare'} an V{olderVersion.number} ansehen
					</button>
				{/if}
				<ul>
					{#each visible as c (c.id)}
						{@const who = person(c.author)}
						<li id="c-{c.id}" class:resolved={c.resolved}>
							<span class="cav">{initials(who)}</span>
							<div class="cbody">
								<div class="cmeta">
									<strong>{displayName(who)}</strong>
									<span class="muted">{relativeTime(c.created)}</span>
								</div>
								<div class="ctags">
									{#if timed}
										<button class="chip" onclick={() => jump(c)}><Icon name="play" size={11} /> {timecode(c.time)}</button>
									{/if}
									{#if c.x || c.y}<span class="chip mark">Markierung {pinNo(c)}</span>{/if}
								</div>
								<p>{c.body}</p>
								<div class="cact">
									<button onclick={() => toggleResolved(c)}>{c.resolved ? 'Wieder öffnen' : 'Erledigt'}</button>
									{#if c.author === app.user?.id}<button onclick={() => removeComment(c)}>Löschen</button>{/if}
								</div>
							</div>
						</li>
					{:else}
						<li class="none muted">Noch keine Kommentare{file.kind === 'image' ? '. Tippe ins Bild, um eine Stelle zu markieren.' : '.'}</li>
					{/each}
				</ul>
				<form class="new" onsubmit={addComment}>
					{#if pending}
						<span class="chip mark">Neue Markierung <button type="button" onclick={() => (pending = null)} aria-label="Markierung entfernen">×</button></span>
					{/if}
					{#if timed}
						<label class="check"><input type="checkbox" bind:checked={useTime} /> bei {timecode(current)}</label>
					{/if}
					<label class="sr-only" for="cbody">Kommentar</label>
					<textarea
						id="cbody"
						bind:this={textarea}
						bind:value={body}
						rows="3"
						maxlength="5000"
						placeholder="Was fällt dir auf?"
						onkeydown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && addComment(e)}
					></textarea>
					{#if error}<p class="err" role="alert">{error}</p>{/if}
					<button class="btn mint full" disabled={sending || !body.trim()}><Icon name="send" size={16} /> Kommentieren</button>
				</form>
			</section>

			<section class="danger-zone">
				{#if confirmDelete}
					<p>Datei mit allen Versionen und Kommentaren löschen?</p>
					<div class="row">
						<button class="btn danger" onclick={removeFile}>Ja, löschen</button>
						<button class="btn ghost" onclick={() => (confirmDelete = false)}>Abbrechen</button>
					</div>
				{:else}
					<button class="btn ghost" onclick={() => (confirmDelete = true)}><Icon name="trash" size={16} /> Datei löschen</button>
				{/if}
			</section>
		</aside>
	</div>
{/if}

<style>
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
	.title { min-width: 0; flex: 1 1 320px; }
	.back { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; font-size: 14px; text-decoration: none; min-height: 32px; }
	h1 { font-size: 28px; overflow-wrap: anywhere; }
	.sub { margin: 6px 0 0; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-size: 14px; }
	.actions { display: flex; gap: 8px; flex-wrap: wrap; }
	.rename { display: flex; gap: 8px; flex-wrap: wrap; }
	.rename input { flex: 1 1 240px; min-height: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid #d7dbd3; font-size: 18px; }

	.layout { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 20px; align-items: start; }
	@media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } }
	.main { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
	.side { display: flex; flex-direction: column; gap: 16px; }
	.side .card { padding: 20px; display: flex; flex-direction: column; gap: 12px; }
	h2 { font-size: 18px; display: flex; align-items: center; gap: 8px; }

	.viewer { background: var(--forest); border-radius: var(--radius); padding: 16px; display: flex; flex-direction: column; align-items: center; gap: 10px; min-height: 320px; justify-content: center; }
	.stage { position: relative; display: inline-block; max-width: 100%; }
	.stage img { display: block; max-width: 100%; max-height: 70vh; border-radius: 8px; cursor: crosshair; }
	.tip { color: #a9c2b6; font-size: 13px; margin: 0; }
	.pin { position: absolute; transform: translate(-50%, -50%); width: 30px; height: 30px; border-radius: 50% 50% 50% 4px; border: 2px solid #fff; background: var(--sand); color: var(--forest); font-weight: 700; font-size: 13px; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35); padding: 0; }
	.pin::before { content: ''; position: absolute; inset: -8px; }
	.pin.done { background: #cfd5cf; opacity: 0.8; }
	.pin.new { background: var(--mint); pointer-events: none; }
	video { width: 100%; max-height: 70vh; border-radius: 8px; background: #000; }
	audio { width: 100%; }
	iframe { width: 100%; height: 75vh; border: 0; border-radius: 8px; background: #fff; }
	.placeholder { color: #e6efea; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 40px; text-align: center; }
	.placeholder b { font-family: var(--display); letter-spacing: 1px; }
	.placeholder .muted { color: #a9c2b6; }
	.markers { position: relative; width: 100%; height: 14px; }
	.mk { position: absolute; top: 0; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--sand); border: 2px solid var(--forest); cursor: pointer; padding: 0; }
	.mk::before { content: ''; position: absolute; inset: -15px; }

	.versions { padding: 20px; }
	.vhead { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 12px; }
	.vnew { display: flex; gap: 8px; flex-wrap: wrap; flex: 1 1 320px; justify-content: flex-end; }
	.vnew input { flex: 1 1 200px; max-width: 320px; min-height: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid #d7dbd3; }
	.vlist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
	.vlist button { width: 100%; display: flex; align-items: center; gap: 12px; text-align: left; border: 1px solid var(--line); background: #fff; border-radius: 12px; padding: 10px 12px; min-height: 52px; cursor: pointer; }
	.vlist button.on { border-color: var(--mint); box-shadow: 0 0 0 1px var(--mint); }
	.vn { font-family: var(--display); font-weight: 700; width: 40px; height: 32px; border-radius: 8px; background: var(--forest); color: var(--mint); display: flex; align-items: center; justify-content: center; flex: none; }
	.vt { display: flex; flex-direction: column; flex: 1; min-width: 0; font-size: 14px; }
	.vt .muted { font-size: 12px; }
	.note { font-size: 13px; margin: 10px 0 0; }

	.seg { display: flex; flex-direction: column; gap: 6px; }
	.seg button { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--line); background: #fff; font-weight: 600; cursor: pointer; text-align: left; }
	.seg button.on { background: var(--forest); color: #fff; border-color: var(--forest); }
	.dot { width: 10px; height: 10px; border-radius: 50%; }
	.holder { display: flex; gap: 12px; align-items: center; background: #fbf0d9; border-radius: 12px; padding: 12px; }
	.holder > span:last-child { display: flex; flex-direction: column; }
	.hnote { font-size: 14px; }
	.av, .cav { flex: none; width: 36px; height: 36px; border-radius: 50%; background: var(--forest); color: var(--mint); font-weight: 700; font-size: 13px; display: flex; align-items: center; justify-content: center; }
	.hand { display: flex; flex-direction: column; gap: 10px; }
	.full { width: 100%; }
	.tiny { font-size: 12px; margin: 0; }

	.chead { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
	.check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); min-height: 32px; cursor: pointer; }
	.comments ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; max-height: 50vh; overflow: auto; }
	.comments li { display: flex; gap: 10px; }
	.comments li.resolved { opacity: 0.55; }
	.cav { width: 32px; height: 32px; font-size: 12px; }
	.cbody { flex: 1; min-width: 0; }
	.cmeta { display: flex; gap: 8px; align-items: baseline; font-size: 14px; }
	.cmeta .muted { font-size: 12px; }
	.cbody p { margin: 4px 0; white-space: pre-wrap; overflow-wrap: anywhere; }
	.ctags { display: flex; gap: 6px; flex-wrap: wrap; }
	.chip { display: inline-flex; align-items: center; gap: 4px; border: 0; background: var(--forest); color: var(--mint); font-weight: 700; font-size: 12px; border-radius: 6px; padding: 3px 8px; cursor: pointer; }
	.chip.mark { background: var(--sand); color: var(--forest); cursor: default; }
	.chip button { border: 0; background: transparent; font-weight: 700; cursor: pointer; padding: 0 2px; }
	.cact { display: flex; gap: 4px; }
	.cact button { border: 0; background: transparent; color: var(--green-ink); font-weight: 600; font-size: 13px; padding: 6px 8px 6px 0; min-height: 32px; cursor: pointer; }
	.none { font-size: 14px; }
	.older { border: 0; background: #fbf0d9; color: #6b4a0b; font-weight: 600; font-size: 13px; border-radius: 10px; min-height: 40px; padding: 0 12px; cursor: pointer; text-align: left; }
	.new { display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--line); padding-top: 12px; }
	.new textarea { min-height: 80px; padding: 10px 12px; border-radius: 10px; border: 1px solid #d7dbd3; resize: vertical; }
	.new textarea:focus { outline: 2px solid var(--mint); border-color: transparent; }
	.err { color: var(--late-ink); margin: 0; font-size: 14px; }
	.danger-zone { display: flex; flex-direction: column; gap: 8px; }
	.danger-zone p { margin: 0; }
	.danger-zone .row { display: flex; gap: 8px; }
	.empty { text-align: center; padding: 48px; }
</style>
