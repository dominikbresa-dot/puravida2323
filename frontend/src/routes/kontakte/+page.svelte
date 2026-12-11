<script>
	import { app } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { TAGS, tag } from '#lib/kinds.js';
	import ContactDialog from '#lib/ContactDialog.svelte';
	import Icon from '#lib/Icon.svelte';

	let q = $state('');
	let filter = $state('');
	let editing = $state(undefined);

	const list = $derived(
		app.contacts.filter((c) => {
			if (filter && !(c.tags ?? []).includes(filter)) return false;
			if (!q.trim()) return true;
			const hay = [c.name, c.company, c.role, c.email, c.notes].join(' ').toLowerCase();
			return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
		})
	);

	function initials(name) {
		return name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
	}
	const palette = ['#3DD68C', '#7FB3F5', '#F2C46D', '#E9A3C9', '#B7A6F0', '#F4A77A'];
	function color(name) {
		let h = 0;
		for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
		return palette[h % palette.length];
	}
</script>

<svelte:head><title>Kontakte · SynerGrow</title></svelte:head>

<header class="top">
	<div>
		<h1>Kontakte</h1>
		<p class="muted">{app.contacts.length} Personen und Firmen</p>
	</div>
	<button class="btn" onclick={() => (editing = null)}><Icon name="plus" size={18} /> Neuer Kontakt</button>
</header>

<div class="bar">
	<label class="search">
		<span class="sr-only">Suchen</span>
		<input type="search" bind:value={q} placeholder="Name, Firma, Notiz suchen" />
	</label>
	<div class="seg" role="group" aria-label="Filter">
		<button class:on={filter === ''} aria-pressed={filter === ''} onclick={() => (filter = '')}>Alle</button>
		{#each TAGS as t (t.id)}
			<button class:on={filter === t.id} aria-pressed={filter === t.id} onclick={() => (filter = t.id)}>{t.label}</button>
		{/each}
	</div>
</div>

<div class="grid">
	{#each list as c (c.id)}
		<button class="card contact" onclick={() => (editing = c)}>
			<span class="av" style="background:{color(c.name)}" aria-hidden="true">{initials(c.name)}</span>
			<span class="info">
				<span class="name">{c.name}</span>
				{#if c.company || c.role}<span class="muted sub">{[c.role, c.company].filter(Boolean).join(', ')}</span>{/if}
				<span class="tags">
					{#each c.tags ?? [] as id (id)}
						{@const t = tag(id)}
						{#if t}<span class="pill" style="background:{t.bg};color:{t.ink}">{t.label}</span>{/if}
					{/each}
					{#if c.expand?.owner}<span class="muted owner">bei {displayName(c.expand.owner)}</span>{/if}
				</span>
				{#if c.email || c.phone}<span class="muted contactline">{[c.email, c.phone].filter(Boolean).join(' · ')}</span>{/if}
			</span>
		</button>
	{:else}
		<div class="card empty">
			{#if app.contacts.length}
				<p>Nichts gefunden.</p>
			{:else}
				<p><strong>Noch keine Kontakte.</strong></p>
				<p class="muted">Lege Kunden, Interessenten und Partner an, zum Beispiel Steffen oder Matze.</p>
			{/if}
		</div>
	{/each}
</div>

{#if editing !== undefined}
	<ContactDialog contact={editing} onclose={() => (editing = undefined)} />
{/if}

<style>
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
	h1 { font-size: 34px; }
	.top p { margin: 4px 0 0; }
	.bar { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
	.search { flex: 1 1 260px; max-width: 420px; }
	.search input { width: 100%; min-height: 46px; padding: 0 14px; border-radius: 12px; border: 1px solid #d7dbd3; background: #fff; font-size: 15px; }
	.search input:focus { outline: 2px solid var(--mint); border-color: transparent; }
	.seg { display: flex; background: #fff; border-radius: 12px; padding: 4px; gap: 4px; flex-wrap: wrap; }
	.seg button { min-height: 38px; padding: 0 14px; border: 0; border-radius: 9px; background: transparent; font-weight: 600; font-size: 14px; cursor: pointer; color: var(--muted); }
	.seg button.on { background: var(--forest); color: #fff; }
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
	.contact { display: flex; gap: 14px; align-items: flex-start; text-align: left; border: 0; cursor: pointer; padding: 20px; }
	.contact:hover { box-shadow: 0 0 0 2px var(--mint); }
	.av { flex: none; width: 48px; height: 48px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-weight: 700; color: #14171c; font-family: var(--display); }
	.info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
	.name { font-weight: 700; font-size: 16px; }
	.sub, .contactline { font-size: 13px; overflow-wrap: anywhere; }
	.tags { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-top: 2px; }
	.owner { font-size: 12px; }
	.empty { grid-column: 1 / -1; text-align: center; }
	.empty p { margin: 4px 0; }
</style>
