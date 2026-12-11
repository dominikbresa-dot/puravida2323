<script>
	import { app } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { daysFromToday, todayLong, parseDue, timeLabel, relativeTime, allDayDate } from '#lib/dates.js';
	import { kind } from '#lib/kinds.js';
	import { fileStatus, KIND_ICON } from '#lib/filetypes.js';
	import TaskRow from '#lib/TaskRow.svelte';
	import Timeline from '#lib/Timeline.svelte';
	import { goto } from '$app/navigation';
	import TaskDialog from '#lib/TaskDialog.svelte';
	import EventDialog from '#lib/EventDialog.svelte';
	import Icon from '#lib/Icon.svelte';

	let editingTask = $state(undefined);
	let editingEvent = $state(undefined);

	// ---- Zahlen ----
	const open = $derived(app.tasks.filter((t) => t.status !== 'erledigt'));
	const mine = $derived(open.filter((t) => t.assignee === app.user?.id));
	const dueNow = $derived(open.filter((t) => daysFromToday(t.due) !== null && daysFromToday(t.due) <= 0));
	const unassigned = $derived(open.filter((t) => !t.assignee));
	const doneWeek = $derived(app.tasks.filter((t) => t.status === 'erledigt' && t.done_at && daysFromToday(t.done_at) >= -7));

	// ---- Wochenblick: heute + 6 Tage ----
	function dayKey(d) {
		const p = (n) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
	}
	function eventDays(ev) {
		// alle Tage, die ein Termin berührt (lokal)
		if (ev.all_day) {
			const out = [];
			const s = new Date(allDayDate(ev.start) + 'T12:00:00');
			const e = new Date(allDayDate(ev.end || ev.start) + 'T12:00:00');
			for (let d = new Date(s); d <= e && out.length < 31; d.setDate(d.getDate() + 1)) out.push(dayKey(d));
			return out;
		}
		return [dayKey(parseDue(ev.start))];
	}
	const week = $derived.by(() => {
		const days = [];
		const base = new Date();
		base.setHours(12, 0, 0, 0);
		for (let i = 0; i < 7; i++) {
			const d = new Date(base);
			d.setDate(base.getDate() + i);
			days.push({
				key: dayKey(d),
				wd: d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', ''),
				num: d.getDate(),
				today: i === 0,
				events: [],
				tasks: []
			});
		}
		const byKey = Object.fromEntries(days.map((d) => [d.key, d]));
		for (const ev of app.events) for (const k of eventDays(ev)) byKey[k]?.events.push(ev);
		for (const t of open) {
			if (!t.due) continue;
			const k = allDayDate(t.due);
			if (byKey[k]) byKey[k].tasks.push(t);
		}
		for (const d of days) d.events.sort((a, b) => (a.all_day === b.all_day ? (a.start < b.start ? -1 : 1) : a.all_day ? -1 : 1));
		return days;
	});
	const weekEvents = $derived(week.reduce((n, d) => n + d.events.length, 0));

	const upcoming = $derived(
		app.events.filter((e) => {
			const end = parseDue(e.end || e.start);
			return end && end >= new Date(new Date().setHours(0, 0, 0, 0));
		}).slice(0, 5)
	);
	const nextEvent = $derived(upcoming.find((e) => parseDue(e.start) >= new Date()) ?? upcoming[0]);

	const greeting = $derived.by(() => {
		const h = new Date().getHours();
		const first = displayName(app.user).split(' ')[0];
		if (h < 11) return `Guten Morgen, ${first}`;
		if (h < 18) return `Guten Tag, ${first}`;
		return `Guten Abend, ${first}`;
	});

	function whenLabel(ev) {
		const d = parseDue(ev.start);
		const day = daysFromToday(ev.start);
		const dayTxt = day === 0 ? 'heute' : day === 1 ? 'morgen' : d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
		return ev.all_day ? `${dayTxt}, ganztägig` : `${dayTxt}, ${timeLabel(ev.start)}`;
	}

	const kpis = $derived([
		{ label: 'Offene Aufgaben', value: open.length, sub: dueNow.length ? `${dueNow.length} heute fällig oder überfällig` : 'nichts überfällig', tone: 'dark', href: '/aufgaben' },
		{ label: 'Termine diese Woche', value: weekEvents, sub: nextEvent ? `nächster: ${whenLabel(nextEvent)}` : 'keine Termine', tone: 'mint', href: '/kalender' },
		{ label: 'Ohne Zuständigkeit', value: unassigned.length, sub: unassigned.length ? 'bitte verteilen' : 'alles verteilt', tone: 'white', href: '/aufgaben' },
		{ label: 'Erledigt in 7 Tagen', value: doneWeek.length, sub: `${app.contacts.length} Kontakte · ${app.notes.length} Notizen`, tone: 'sand', href: '/aufgaben' }
	]);

	const verbs = {
		create: 'hat angelegt', update: 'hat geändert', done: 'hat erledigt', reopen: 'hat wieder geöffnet', delete: 'hat gelöscht',
		upload: 'hat hochgeladen', comment: 'hat kommentiert', handoff: 'hat weitergegeben', status: 'hat den Status geändert',
		protocol: 'hat Aufgaben angelegt aus'
	};
	const targets = { tasks: 'Aufgabe', events: 'Termin', contacts: 'Kontakt', notes: 'Notiz', files: 'Datei', folders: 'Ordner', projects: 'Projekt', protocols: 'Protokoll' };

	// ---- Dateien in Arbeit: erst die, die bei mir liegen ----
	const workFiles = $derived(
		app.files
			.filter((f) => f.status !== 'freigegeben' && f.version_count > 0)
			.toSorted((a, b) => (a.handoff_to === app.user?.id) === (b.handoff_to === app.user?.id) ? (a.updated < b.updated ? 1 : -1) : a.handoff_to === app.user?.id ? -1 : 1)
	);
	const recent = $derived(app.activity.slice(0, 8));
</script>

<svelte:head><title>Start · SynerGrow</title></svelte:head>

<header class="top">
	<div>
		<p class="muted date">{todayLong()}</p>
		<h1>{greeting}</h1>
	</div>
	<div class="actions">
		<button class="btn ghost" onclick={() => (editingEvent = {})}><Icon name="calendar" size={18} /> Termin</button>
		<button class="btn" onclick={() => (editingTask = null)}><Icon name="plus" size={18} /> Neue Aufgabe</button>
	</div>
</header>

<section class="kpis" aria-label="Überblick">
	{#each kpis as k (k.label)}
		<a class="kpi {k.tone}" href={k.href}>
			<span class="l">{k.label}</span>
			<span class="v">{app.loaded ? k.value : '–'}</span>
			<span class="s">{k.sub}</span>
		</a>
	{/each}
</section>

<section class="card weekcard" aria-labelledby="wb">
	<div class="head">
		<h2 id="wb">Die nächsten 7 Tage</h2>
		<a href="/kalender">Zum Kalender</a>
	</div>
	<div class="week">
		{#each week as d (d.key)}
			<div class="day" class:today={d.today}>
				<div class="dh">
					<span class="wd">{d.wd}</span>
					<span class="num">{d.num}</span>
				</div>
				<div class="items">
					{#each d.events as ev (ev.id)}
						{@const k = kind(ev.kind)}
						<button class="ev" style="background:{k.bg};color:{k.ink}" onclick={() => (editingEvent = ev)}>
							{#if !ev.all_day}<span class="tm">{timeLabel(ev.start)}</span>{/if}
							<span class="et">{ev.title}</span>
						</button>
					{/each}
					{#each d.tasks as t (t.id)}
						<button class="tk" onclick={() => (editingTask = t)}>
							<span class="et">{t.title}</span>
							<span class="who">{t.expand?.assignee ? displayName(t.expand.assignee) : 'offen'}</span>
						</button>
					{/each}
					{#if !d.events.length && !d.tasks.length}<span class="free">frei</span>{/if}
				</div>
			</div>
		{/each}
	</div>
	<div class="legend muted">
		<span><i style="background:#3DD68C"></i>Termin</span>
		<span><i style="background:#7FB3F5"></i>Call</span>
		<span><i style="background:#F4A77A"></i>Extern</span>
		<span><i style="background:#F2C46D"></i>Abwesend</span>
		<span><i class="dash"></i>Aufgabe fällig</span>
	</div>
</section>

{#if app.projects.some((p) => p.status !== 'fertig')}
	<section class="card tlcard" aria-labelledby="tlh">
		<div class="head">
			<h2 id="tlh">Projekte im Zeitstrahl</h2>
			<a href="/projekte">Alle Projekte</a>
		</div>
		<Timeline projects={app.projects.filter((p) => p.status !== 'fertig')} months={3} showLoose={false} compact onproject={(p) => goto(`/projekte/${p.id}`)} ontask={(t) => (editingTask = t)} />
	</section>
{/if}

<div class="grid">
	<section class="card" aria-labelledby="mine">
		<div class="head">
			<h2 id="mine">Deine Aufgaben</h2>
			<span class="muted small">{mine.length} offen</span>
		</div>
		{#each mine.slice(0, 6) as t (t.id)}
			<TaskRow task={t} compact onopen={(x) => (editingTask = x)} />
		{:else}
			<p class="muted">Nichts offen bei dir.</p>
		{/each}
		{#if mine.length > 6}<a class="more" href="/aufgaben">Alle {mine.length} ansehen</a>{/if}
		{#if unassigned.length}
			<div class="sub">
				<h3>Ohne Zuständigkeit</h3>
				{#each unassigned.slice(0, 3) as t (t.id)}
					<TaskRow task={t} compact onopen={(x) => (editingTask = x)} />
				{/each}
			</div>
		{/if}
	</section>

	<section class="card" aria-labelledby="up">
		<div class="head">
			<h2 id="up">Nächste Termine</h2>
		</div>
		{#each upcoming as ev (ev.id)}
			{@const k = kind(ev.kind)}
			{@const d = parseDue(ev.start)}
			<button class="evrow" onclick={() => (editingEvent = ev)}>
				<span class="badge" style="background:{daysFromToday(ev.start) <= 0 ? 'var(--forest)' : k.bg};color:{daysFromToday(ev.start) <= 0 ? '#fff' : k.ink}">
					<span class="bwd">{d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')}</span>
					<span class="bnum">{d.getDate()}</span>
				</span>
				<span class="evinfo">
					<span class="evt">{ev.title}</span>
					<span class="muted small">{ev.all_day ? 'ganztägig' : `${timeLabel(ev.start)} bis ${timeLabel(ev.end)}`}{ev.location ? `, ${ev.location}` : ''}</span>
				</span>
			</button>
		{:else}
			<p class="muted">Keine Termine geplant.</p>
		{/each}
	</section>

	<section class="card" aria-labelledby="fw">
		<div class="head">
			<h2 id="fw">Dateien in Arbeit</h2>
			<a href="/dateien">Alle Dateien</a>
		</div>
		{#each workFiles.slice(0, 5) as f (f.id)}
			{@const st = fileStatus(f.status)}
			<a class="filerow" href="/dateien/{f.id}">
				<span class="ficon" style="background:{st.bg};color:{st.ink}"><Icon name={KIND_ICON[f.kind] ?? 'file'} size={20} /></span>
				<span class="evinfo">
					<span class="evt">{f.name}</span>
					<span class="muted small">
						{st.label}{f.handoff_to ? ` · bei ${f.handoff_to === app.user?.id ? 'dir' : displayName(f.expand?.handoff_to)}` : ''}{f.open_comments ? ` · ${f.open_comments} offene Kommentare` : ''}
					</span>
				</span>
				{#if f.handoff_to === app.user?.id}<span class="pill today">für dich</span>{/if}
			</a>
		{:else}
			<p class="muted">Gerade liegt nichts in Arbeit.</p>
		{/each}
	</section>

	<section class="card" aria-labelledby="act">
		<div class="head">
			<h2 id="act">Was zuletzt passiert ist</h2>
		</div>
		<ul class="feed">
			{#each recent as a (a.id)}
				<li>
					<span class="dot {a.action}" aria-hidden="true"></span>
					<span>
						<strong>{a.expand?.actor ? displayName(a.expand.actor) : 'Jemand'}</strong>
						{verbs[a.action]}: {targets[a.target] ?? ''} „{a.label}“
						<span class="muted small"> · {relativeTime(a.created)}</span>
					</span>
				</li>
			{:else}
				<li class="muted">Noch nichts passiert.</li>
			{/each}
		</ul>
	</section>
</div>

{#if editingTask !== undefined}
	<TaskDialog task={editingTask} onclose={() => (editingTask = undefined)} />
{/if}
{#if editingEvent !== undefined}
	<EventDialog event={editingEvent} onclose={() => (editingEvent = undefined)} />
{/if}

<style>
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 24px; }
	.date { margin: 0 0 6px; font-size: 14px; }
	h1 { font-size: 36px; letter-spacing: -0.8px; }
	.actions { display: flex; gap: 10px; flex-wrap: wrap; }
	.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 16px; margin-bottom: 24px; }
	.kpi { border-radius: var(--radius); padding: 20px 22px; display: flex; flex-direction: column; gap: 10px; min-height: 140px; text-decoration: none; color: inherit; transition: transform 0.12s; }
	.kpi:hover { transform: translateY(-2px); }
	.kpi .l { font-size: 14px; font-weight: 500; }
	.kpi .v { font-family: var(--display); font-size: 44px; font-weight: 700; line-height: 1; letter-spacing: -1px; }
	.kpi .s { font-size: 13px; opacity: 0.85; }
	.dark { background: var(--forest); color: #fff; }
	.mint { background: var(--mint); color: #0e2018; }
	.white { background: #fff; color: var(--ink); }
	.sand { background: var(--sand); color: #2a1e05; }

	.head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 14px; gap: 10px; }
	h2 { font-size: 20px; }
	.head a, .more { font-size: 14px; font-weight: 600; }
	.small { font-size: 13px; }

	.weekcard { margin-bottom: 20px; }
	.week { display: grid; grid-template-columns: repeat(7, minmax(120px, 1fr)); gap: 8px; overflow-x: auto; padding-bottom: 4px; }
	.day { background: #f6f7f4; border-radius: 14px; padding: 10px; min-height: 170px; display: flex; flex-direction: column; gap: 8px; }
	.day.today { background: #eaf7ef; box-shadow: inset 0 0 0 2px var(--mint); }
	.dh { display: flex; align-items: baseline; gap: 6px; }
	.wd { font-size: 12px; font-weight: 700; text-transform: uppercase; color: var(--muted); }
	.num { font-family: var(--display); font-size: 22px; font-weight: 700; }
	.today .num { color: var(--green-ink); }
	.items { display: flex; flex-direction: column; gap: 6px; }
	.ev, .tk { text-align: left; border: 0; border-radius: 8px; padding: 6px 8px; font-size: 12.5px; cursor: pointer; display: flex; flex-direction: column; gap: 1px; min-height: 36px; }
	.ev .tm { font-weight: 700; font-size: 11.5px; }
	.et { font-weight: 600; line-height: 1.25; overflow-wrap: break-word; hyphens: auto; }
	.tk { background: #fff; border: 1.5px dashed var(--forest); color: var(--forest); }
	.tk .who { font-size: 11px; color: var(--muted); }
	.free { font-size: 12px; color: #9aa39a; }
	.legend { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; margin-top: 12px; }
	.legend span { display: inline-flex; align-items: center; gap: 6px; }
	.legend i { width: 12px; height: 12px; border-radius: 4px; display: inline-block; }
	.legend i.dash { border: 1.5px dashed var(--forest); background: #fff; }

	.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; align-items: start; }
	.sub { border-top: 1px solid var(--line); margin-top: 12px; padding-top: 12px; }
	.sub h3 { font-size: 15px; margin-bottom: 4px; }

	.evrow { display: flex; gap: 14px; align-items: center; width: 100%; border: 0; background: transparent; text-align: left; padding: 6px 4px; border-radius: 12px; cursor: pointer; }
	.evrow:hover { background: #f6f7f4; }
	.badge { flex: none; width: 54px; height: 58px; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
	.bwd { font-size: 11px; font-weight: 700; text-transform: uppercase; }
	.bnum { font-family: var(--display); font-size: 22px; font-weight: 700; line-height: 1; }
	.evinfo { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
	.evt { font-weight: 600; }

	.feed { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
	.feed li { display: flex; gap: 10px; font-size: 14px; line-height: 1.4; }
	.dot { flex: none; width: 10px; height: 10px; border-radius: 50%; margin-top: 5px; background: #9aa39a; }
	.dot.create { background: var(--mint); }
	.dot.done { background: var(--green-ink); }
	.dot.delete { background: #e0662f; }
	.dot.update, .dot.reopen, .dot.status { background: #7fb3f5; }
	.dot.upload { background: var(--mint); }
	.dot.comment, .dot.handoff { background: var(--sand); }
	.tlcard { margin-bottom: 24px; padding-bottom: 14px; }
	.filerow { display: flex; gap: 14px; align-items: center; padding: 8px 4px; border-radius: 12px; text-decoration: none; color: inherit; min-height: 52px; }
	.filerow:hover { background: #f6f7f4; }
	.ficon { flex: none; width: 42px; height: 42px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
</style>
