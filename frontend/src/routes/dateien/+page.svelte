<script>
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { app, files, refreshFileToken, versionUrl, uploadNewFile } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { relativeTime } from '#lib/dates.js';
	import { FILE_STATUS, fileStatus, KIND_ICON, fileSize, extension } from '#lib/filetypes.js';
	import FolderDialog from '#lib/FolderDialog.svelte';
	import Icon from '#lib/Icon.svelte';

	// Ordner steht in der Adresse (?ordner=…), in der Demo hinter dem #
	const folderId = $derived.by(() => {
		const url = page.url;
		const q = location.hash.includes('?') ? location.hash.split('?')[1] : url.search;
		return new URLSearchParams(q).get('ordner') ?? '';
	});
	const current = $derived(app.folders.find((f) => f.id === folderId));

	let q = $state('');
	let filter = $state('');
	let editing = $state(undefined);
	let dragging = $state(false);
	let uploads = $state([]);
	let picker = $state();

	$effect(() => {
		refreshFileToken();
	});

	// Pfad vom Hauptordner bis zum aktuellen Ordner
	const trail = $derived.by(() => {
		const list = [];
		let f = current;
		while (f && list.length < 20) {
			list.unshift(f);
			f = app.folders.find((x) => x.id === f.parent);
		}
		return list;
	});

	const searching = $derived(!!q.trim() || !!filter);
	const subfolders = $derived(searching ? [] : app.folders.filter((f) => (f.parent || '') === folderId));

	const shown = $derived(
		app.files.filter((f) => {
			if (!searching) return (f.folder || '') === folderId;
			if (filter === 'mir') {
				if (f.handoff_to !== app.user?.id || f.status === 'freigegeben') return false;
			} else if (filter && f.status !== filter) return false;
			if (!q.trim()) return true;
			return q.toLowerCase().split(/\s+/).every((w) => f.name.toLowerCase().includes(w));
		})
	);

	const forMe = $derived(app.files.filter((f) => f.handoff_to === app.user?.id && f.status !== 'freigegeben').length);

	function countIn(id) {
		return app.files.filter((f) => f.folder === id).length + app.folders.filter((f) => f.parent === id).length;
	}

	function folderName(id) {
		return app.folders.find((f) => f.id === id)?.name ?? 'Dateien';
	}

	function open(id) {
		goto(id ? `/dateien?ordner=${id}` : '/dateien');
	}

	async function startUploads(list) {
		const target = folderId;
		await refreshFileToken();
		for (const blob of list) {
			const item = { id: crypto.randomUUID(), name: blob.name, size: blob.size, progress: 0, error: '' };
			uploads = [...uploads, item];
			const set = (patch) => (uploads = uploads.map((u) => (u.id === item.id ? { ...u, ...patch } : u)));
			try {
				await uploadNewFile(blob, target, (p) => set({ progress: p }));
				set({ progress: 1, done: true });
				setTimeout(() => (uploads = uploads.filter((u) => u.id !== item.id)), 2500);
			} catch (err) {
				set({ error: err.message || 'Upload fehlgeschlagen' });
			}
		}
	}

	function pick(e) {
		const list = [...(e.currentTarget.files ?? [])];
		e.currentTarget.value = '';
		if (list.length) startUploads(list);
	}

	function onDrop(e) {
		e.preventDefault();
		dragging = false;
		const list = [...(e.dataTransfer?.files ?? [])].filter((f) => f.size > 0 || f.type);
		if (list.length) startUploads(list);
	}

	function onDragOver(e) {
		if (e.dataTransfer?.types?.includes('Files')) {
			e.preventDefault();
			dragging = true;
		}
	}
</script>

<svelte:head><title>Dateien · SynerGrow</title></svelte:head>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="wrap" ondragover={onDragOver} ondragleave={(e) => !e.relatedTarget && (dragging = false)} ondrop={onDrop}>
	<header class="top">
		<div>
			<nav class="crumbs" aria-label="Ordnerpfad">
				<button onclick={() => open('')} class:here={!current}>Dateien</button>
				{#each trail as f (f.id)}
					<Icon name="chevron" size={14} />
					<button onclick={() => open(f.id)} class:here={f.id === folderId}>{f.name}</button>
				{/each}
			</nav>
			<h1>{current ? current.name : 'Dateien'}</h1>
		</div>
		<div class="actions">
			{#if current}
				<button class="btn ghost" onclick={() => (editing = current)}>Umbenennen</button>
			{/if}
			<button class="btn ghost" onclick={() => (editing = null)}><Icon name="folder" size={18} /> Neuer Ordner</button>
			<button class="btn mint" onclick={() => picker.click()}><Icon name="upload" size={18} /> Hochladen</button>
			<input bind:this={picker} type="file" multiple hidden onchange={pick} />
		</div>
	</header>

	<div class="bar">
		<label class="search">
			<span class="sr-only">Dateien suchen</span>
			<input type="search" bind:value={q} placeholder="In allen Dateien suchen" />
		</label>
		<div class="seg" role="group" aria-label="Filter">
			<button class:on={filter === ''} aria-pressed={filter === ''} onclick={() => (filter = '')}>Alle</button>
			<button class:on={filter === 'mir'} aria-pressed={filter === 'mir'} onclick={() => (filter = 'mir')}>
				Für mich {#if forMe}<span class="badge">{forMe}</span>{/if}
			</button>
			{#each FILE_STATUS as s (s.id)}
				<button class:on={filter === s.id} aria-pressed={filter === s.id} onclick={() => (filter = s.id)}>{s.label}</button>
			{/each}
		</div>
	</div>

	{#if uploads.length}
		<ul class="uploads card" aria-label="Uploads">
			{#each uploads as u (u.id)}
				<li>
					<span class="uname">{u.name}</span>
					<span class="muted usize">{fileSize(u.size)}</span>
					{#if u.error}
						<span class="uerr" role="alert">{u.error}</span>
						<button class="btn ghost small" onclick={() => (uploads = uploads.filter((x) => x.id !== u.id))}>Ausblenden</button>
					{:else}
						<span class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(u.progress * 100)}>
							<span style="width:{Math.round(u.progress * 100)}%"></span>
						</span>
						<span class="pct">{u.done ? 'Fertig' : `${Math.round(u.progress * 100)} %`}</span>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}

	{#if subfolders.length}
		<div class="folders">
			{#each subfolders as f (f.id)}
				<button class="folder card" onclick={() => open(f.id)}>
					<span class="ficon"><Icon name="folder" size={22} /></span>
					<span class="fname">{f.name}</span>
					<span class="muted fcount">{countIn(f.id)}</span>
				</button>
			{/each}
		</div>
	{/if}

	<div class="files">
		{#each shown as f (f.id)}
			{@const st = fileStatus(f.status)}
			{@const v = f.expand?.latest}
			<a class="file card" href="/dateien/{f.id}">
				<span class="thumb">
					{#if f.kind === 'image' && v && files.token}
						<img src={versionUrl(v, '480x320')} alt="" loading="lazy" />
					{:else if f.kind === 'video' && v && files.token}
						<video src="{versionUrl(v)}#t=0.5" preload="metadata" muted playsinline></video>
						<span class="play"><Icon name="play" size={18} /></span>
					{:else}
						<span class="ext">
							<Icon name={KIND_ICON[f.kind] ?? 'file'} size={30} />
							<b>{extension(f.name)}</b>
						</span>
					{/if}
					{#if f.open_comments}<span class="ccount" title="Offene Kommentare"><Icon name="chat" size={14} /> {f.open_comments}</span>{/if}
				</span>
				<span class="meta">
					<span class="name">{f.name}</span>
					<span class="row">
						<span class="pill" style="background:{st.bg};color:{st.ink}">{st.label}</span>
						{#if f.version_count > 1}<span class="pill">V{f.version_count}</span>{/if}
						<span class="muted small">{fileSize(f.size)}</span>
					</span>
					<span class="muted small">
						{#if f.handoff_to && f.status !== 'freigegeben'}
							<Icon name="handoff" size={13} /> bei {displayName(f.expand?.handoff_to)}
						{:else}
							{relativeTime(f.updated)}
						{/if}
						{#if searching && f.folder}· {folderName(f.folder)}{/if}
					</span>
				</span>
			</a>
		{:else}
			{#if !subfolders.length}
				<div class="card empty">
					{#if searching}
						<p>Nichts gefunden.</p>
					{:else}
						<span class="big"><Icon name="upload" size={30} /></span>
						<p><strong>Noch nichts hier.</strong></p>
						<p class="muted">Ziehe Fotos, Videos oder Dokumente hierher oder tippe auf Hochladen.</p>
					{/if}
				</div>
			{/if}
		{/each}
	</div>

	{#if dragging}
		<div class="drop" aria-hidden="true">
			<Icon name="upload" size={40} />
			<span>Loslassen zum Hochladen{current ? ` in „${current.name}“` : ''}</span>
		</div>
	{/if}
</div>

{#if editing !== undefined}
	<FolderDialog folder={editing} parent={folderId} onclose={() => (editing = undefined)} />
{/if}

<style>
	.wrap { position: relative; min-height: calc(100vh - 64px); }
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
	h1 { font-size: 34px; }
	.crumbs { display: flex; align-items: center; gap: 2px; flex-wrap: wrap; color: var(--muted); margin-bottom: 2px; }
	.crumbs button { border: 0; background: transparent; color: var(--green-ink); font-weight: 600; font-size: 14px; min-height: 32px; padding: 0 6px; border-radius: 8px; cursor: pointer; }
	.crumbs button.here { color: var(--muted); }
	.crumbs button:hover { background: #fff; }
	.actions { display: flex; gap: 8px; flex-wrap: wrap; }
	.bar { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
	.search { flex: 1 1 240px; max-width: 380px; }
	.search input { width: 100%; min-height: 46px; padding: 0 14px; border-radius: 12px; border: 1px solid #d7dbd3; background: #fff; font-size: 15px; }
	.search input:focus { outline: 2px solid var(--mint); border-color: transparent; }
	.seg { display: flex; background: #fff; border-radius: 12px; padding: 4px; gap: 4px; flex-wrap: wrap; }
	.seg button { min-height: 38px; padding: 0 14px; border: 0; border-radius: 9px; background: transparent; font-weight: 600; font-size: 14px; cursor: pointer; color: var(--muted); display: inline-flex; align-items: center; gap: 6px; }
	.seg button.on { background: var(--forest); color: #fff; }
	.badge { background: var(--sand); color: var(--forest); border-radius: 999px; font-size: 12px; padding: 0 7px; line-height: 20px; }

	.uploads { list-style: none; margin: 0 0 16px; padding: 14px 18px; display: flex; flex-direction: column; gap: 10px; }
	.uploads li { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(80px, 200px) 56px; align-items: center; gap: 12px; }
	.uname { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.usize, .pct { font-size: 13px; }
	.pct { text-align: right; font-variant-numeric: tabular-nums; }
	.track { height: 8px; background: var(--ground); border-radius: 99px; overflow: hidden; }
	.track span { display: block; height: 100%; background: var(--mint); transition: width 0.2s; }
	.uerr { color: var(--late-ink); font-size: 13px; }
	.btn.small { min-height: 36px; padding: 0 10px; font-size: 13px; }

	.folders { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; margin-bottom: 16px; }
	.folder { display: flex; align-items: center; gap: 12px; border: 0; cursor: pointer; padding: 14px 16px; text-align: left; min-height: 64px; }
	.folder:hover { box-shadow: 0 0 0 2px var(--mint); }
	.ficon { width: 40px; height: 40px; border-radius: 12px; background: var(--forest); color: var(--mint); display: flex; align-items: center; justify-content: center; flex: none; }
	.fname { font-weight: 700; flex: 1; min-width: 0; overflow-wrap: anywhere; }
	.fcount { font-size: 13px; }

	.files { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
	.file { padding: 0; overflow: hidden; text-decoration: none; color: inherit; display: flex; flex-direction: column; }
	.file:hover { box-shadow: 0 0 0 2px var(--mint); }
	.thumb { position: relative; aspect-ratio: 3 / 2; background: var(--forest-2); display: flex; align-items: center; justify-content: center; overflow: hidden; }
	.thumb img, .thumb video { width: 100%; height: 100%; object-fit: cover; display: block; }
	.play { position: absolute; width: 44px; height: 44px; border-radius: 50%; background: rgba(18, 36, 29, 0.7); color: #fff; display: flex; align-items: center; justify-content: center; }
	.ext { display: flex; flex-direction: column; align-items: center; gap: 6px; color: var(--mint); }
	.ext b { font-family: var(--display); color: #e6efea; font-size: 13px; letter-spacing: 1px; }
	.ccount { position: absolute; top: 10px; right: 10px; background: var(--sand); color: var(--forest); font-weight: 700; font-size: 12px; border-radius: 999px; padding: 3px 9px; display: inline-flex; gap: 4px; align-items: center; }
	.meta { padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 6px; }
	.name { font-weight: 700; overflow-wrap: anywhere; }
	.row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
	.small { font-size: 13px; display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
	.empty { grid-column: 1 / -1; text-align: center; padding: 48px 24px; }
	.empty p { margin: 4px 0; }
	.big { display: inline-flex; width: 64px; height: 64px; border-radius: 18px; background: var(--mint-soft); color: var(--green-ink); align-items: center; justify-content: center; margin-bottom: 10px; }

	.drop { position: fixed; inset: 12px; border: 3px dashed var(--mint); border-radius: 24px; background: rgba(18, 36, 29, 0.82); color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; font-family: var(--display); font-size: 22px; font-weight: 700; z-index: 50; pointer-events: none; }
</style>
