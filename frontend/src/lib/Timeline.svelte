<script>
	// Zeitstrahl: Projekte als Balken, Aufgaben als Punkte, Termine in einer eigenen Zeile
	import { app } from '#lib/store.svelte.js';
	import { displayName } from '#lib/pb.js';
	import { parseDue, allDayDate } from '#lib/dates.js';
	import { kind, projectStatus } from '#lib/kinds.js';
	import Icon from '#lib/Icon.svelte';

	let {
		projects = app.projects,
		events = null,
		months = 6,
		offset = 0,
		showEvents = true,
		showLoose = true,
		compact = false,
		onproject,
		ontask
	} = $props();

	const DAY = 86400000;
	const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

	// Zeitraum: beginnt einen Monat vor dem aktuellen (plus Verschiebung)
	const range = $derived.by(() => {
		const now = new Date();
		const from = new Date(now.getFullYear(), now.getMonth() - (months >= 6 ? 1 : 0) + offset, 1, 0, 0, 0);
		const to = new Date(from.getFullYear(), from.getMonth() + months, 1, 0, 0, 0);
		return { from, to, days: Math.round((to - from) / DAY) };
	});

	const dayOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
	// Ganztägige Daten (12:00 UTC) immer als Kalendertag lesen
	const toDay = (value) => {
		const s = allDayDate(value);
		if (!s) return null;
		const [y, m, d] = s.split('-').map(Number);
		return new Date(y, m - 1, d);
	};
	const pct = (d) => ((dayOf(d) - range.from) / DAY / range.days) * 100;
	const clamp = (v) => Math.max(0, Math.min(100, v));

	const monthMarks = $derived.by(() => {
		const out = [];
		for (let i = 0; i < months; i++) {
			const d = new Date(range.from.getFullYear(), range.from.getMonth() + i, 1);
			const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
			out.push({
				key: i,
				left: pct(d),
				width: pct(next) - pct(d),
				label: MONTHS[d.getMonth()] + (d.getMonth() === 0 || i === 0 ? ` ${d.getFullYear()}` : '')
			});
		}
		return out;
	});

	const weekMarks = $derived.by(() => {
		if (months > 3) return [];
		const out = [];
		const d = new Date(range.from);
		d.setDate(d.getDate() + ((8 - d.getDay()) % 7)); // nächster Montag
		while (d < range.to) {
			const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
			t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
			const kw = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
			out.push({ left: pct(d), kw });
			d.setDate(d.getDate() + 7);
		}
		return out;
	});

	const todayLeft = $derived(pct(new Date()));
	const todayVisible = $derived(todayLeft >= 0 && todayLeft <= 100);

	function taskTone(t) {
		if (t.status === 'erledigt') return 'done';
		const d = toDay(t.due);
		if (d && d < dayOf(new Date())) return 'late';
		return t.status === 'in_arbeit' ? 'progress' : 'open';
	}

	function markers(list) {
		return list
			.filter((t) => t.due)
			.map((t) => ({ t, left: pct(toDay(t.due)) }))
			.filter((m) => m.left >= 0 && m.left <= 100);
	}

	const rows = $derived(
		projects.map((p) => {
			const start = toDay(p.start) ?? toDay(p.created) ?? new Date();
			const endRaw = toDay(p.end) ?? new Date(start.getTime() + 30 * DAY);
			const end = new Date(endRaw.getTime() + DAY); // Ende inklusive
			const tasks = app.tasks.filter((t) => t.project === p.id);
			const done = tasks.filter((t) => t.status === 'erledigt').length;
			const l = pct(start);
			const r = pct(end);
			return {
				p,
				left: clamp(l),
				width: Math.max(0.8, clamp(r) - clamp(l)),
				cutLeft: l < 0,
				cutRight: r > 100,
				hidden: r < 0 || l > 100,
				progress: tasks.length ? Math.round((done / tasks.length) * 100) : null,
				count: tasks.length,
				open: tasks.length - done,
				marks: markers(tasks)
			};
		})
	);

	const loose = $derived(markers(app.tasks.filter((t) => !t.project && t.status !== 'erledigt')));

	const eventMarks = $derived(
		(events ?? app.events)
			.map((ev) => {
				const s = ev.all_day ? toDay(ev.start) : dayOf(parseDue(ev.start));
				const e = ev.all_day ? toDay(ev.end || ev.start) : dayOf(parseDue(ev.end || ev.start));
				if (!s) return null;
				const l = pct(s);
				const r = pct(new Date((e ?? s).getTime() + DAY));
				return { ev, left: clamp(l), width: Math.max(0.35, clamp(r) - clamp(l)), hidden: r < 0 || l > 100, k: kind(ev.kind) };
			})
			.filter((m) => m && !m.hidden)
	);

	function fmt(value) {
		const d = toDay(value);
		return d ? d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
	}
</script>

<div class="tl" class:compact style="--min:{months * (compact ? 90 : 130)}px">
	<div class="body">
		<!-- Monatskopf -->
		<div class="row head">
			<div class="name"></div>
			<div class="lane">
				{#each monthMarks as m (m.key)}
					<span class="month" style="left:{m.left}%;width:{m.width}%">{m.label}</span>
				{/each}
				{#each weekMarks as w (w.left)}
					<span class="kw" style="left:{w.left}%">KW {w.kw}</span>
				{/each}
			</div>
		</div>

		<!-- Hilfslinien und Heute-Linie liegen über allen Zeilen -->
		<div class="overlay" aria-hidden="true">
			{#each monthMarks as m (m.key)}<span class="vline" style="left:{m.left}%"></span>{/each}
			{#each weekMarks as w (w.left)}<span class="vline week" style="left:{w.left}%"></span>{/each}
			{#if todayVisible}
				<span class="today" style="left:{todayLeft}%"><b>Heute</b></span>
			{/if}
		</div>

		{#if showEvents}
			<div class="row events">
				<div class="name"><span class="rowlabel"><Icon name="calendar" size={15} /> Termine</span></div>
				<div class="lane">
					{#each eventMarks as m (m.ev.id)}
						<span class="ev" style="left:{m.left}%;width:{m.width}%;background:{m.k.bg}" title="{m.ev.title}"></span>
					{/each}
				</div>
			</div>
		{/if}

		{#each rows as r (r.p.id)}
			{@const st = projectStatus(r.p.status)}
			<div class="row proj">
				<div class="name">
					<button class="pname" onclick={() => onproject?.(r.p)}>
						<span class="sw" style="background:{r.p.color || '#3DD68C'}"></span>
						<span class="ptxt">
							<span class="pn">{r.p.name}</span>
							{#if !compact}<span class="muted ps">{st.label}{r.p.lead ? ` · ${displayName(r.p.expand?.lead)}` : ''}</span>{/if}
						</span>
					</button>
				</div>
				<div class="lane">
					{#if !r.hidden}
						<button
							class="bar {r.p.status}"
							class:cutl={r.cutLeft}
							class:cutr={r.cutRight}
							style="left:{r.left}%;width:{r.width}%;--c:{r.p.color || '#3DD68C'}"
							onclick={() => onproject?.(r.p)}
							title="{r.p.name}: {fmt(r.p.start)} bis {fmt(r.p.end)}"
						>
							{#if r.progress !== null}<span class="fill" style="width:{r.progress}%"></span>{/if}
							<span class="blabel">
								{#if r.p.status === 'fertig'}<Icon name="tick" size={13} />{/if}
								{r.p.name}{#if r.progress !== null}<em>{r.progress} %</em>{/if}
							</span>
						</button>
					{/if}
					{#each r.marks as m (m.t.id)}
						<button
							class="dot {taskTone(m.t)}"
							style="left:{m.left}%"
							onclick={() => ontask?.(m.t)}
							title="{m.t.title}{m.t.expand?.assignee ? ` (${displayName(m.t.expand.assignee)})` : ''}"
							aria-label="Aufgabe {m.t.title}"
						></button>
					{/each}
				</div>
			</div>
		{/each}

		{#if showLoose && loose.length}
			<div class="row loose">
				<div class="name"><span class="rowlabel muted">Aufgaben ohne Projekt</span></div>
				<div class="lane">
					{#each loose as m (m.t.id)}
						<button class="dot {taskTone(m.t)}" style="left:{m.left}%" onclick={() => ontask?.(m.t)} title={m.t.title} aria-label="Aufgabe {m.t.title}"></button>
					{/each}
				</div>
			</div>
		{/if}
	</div>
</div>

<style>
	.tl { overflow-x: auto; --nw: 210px; }
	.tl.compact { --nw: 150px; }
	.body { position: relative; min-width: calc(var(--min) + var(--nw)); }
	.row { display: flex; min-height: 64px; border-bottom: 1px solid var(--line); }
	.compact .row { min-height: 48px; }
	.row:last-child { border-bottom: 0; }
	.name { position: sticky; left: 0; z-index: 3; width: var(--nw); flex: none; background: #fff; display: flex; align-items: center; padding-right: 10px; }
	.lane { position: relative; flex: 1; }
	.head { min-height: 40px; }
	.compact .head { min-height: 34px; }
	.month { position: absolute; top: 8px; padding-left: 8px; font-family: var(--display); font-weight: 700; font-size: 14px; white-space: nowrap; overflow: hidden; }
	.kw { position: absolute; top: 26px; padding-left: 4px; font-size: 10px; color: var(--muted); white-space: nowrap; }
	.overlay { position: absolute; left: var(--nw); right: 0; top: 0; bottom: 0; pointer-events: none; z-index: 1; }
	.vline { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); }
	.vline.week { border-left: 1px dashed #eef0eb; top: 40px; }
	.today { position: absolute; top: 0; bottom: 0; border-left: 2px solid var(--forest); z-index: 2; }
	.today b { position: absolute; bottom: 2px; left: -2px; transform: translateX(-50%); background: var(--forest); color: var(--mint); font-size: 11px; padding: 1px 7px; border-radius: 6px; font-family: var(--display); }
	.compact .today b { bottom: 0; }

	.rowlabel { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: var(--muted); }
	.events { min-height: 40px; }
	.ev { position: absolute; top: 50%; height: 12px; margin-top: -6px; border-radius: 4px; min-width: 6px; z-index: 2; opacity: 0.9; }

	.pname { display: flex; align-items: center; gap: 10px; border: 0; background: transparent; text-align: left; cursor: pointer; padding: 6px 0; min-height: 44px; width: 100%; }
	.sw { width: 12px; height: 12px; border-radius: 4px; flex: none; }
	.ptxt { display: flex; flex-direction: column; min-width: 0; }
	.pn { font-weight: 700; font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.ps { font-size: 12px; }
	.pname:hover .pn { color: var(--green-ink); }

	.bar { position: absolute; top: 12px; height: 30px; border: 0; padding: 0; border-radius: 9px; background: var(--c); cursor: pointer; overflow: hidden; z-index: 2; color: var(--forest); text-align: left; }
	.compact .bar { top: 9px; height: 24px; }
	.bar:hover { filter: brightness(1.05); box-shadow: 0 0 0 2px var(--forest); }
	.bar.cutl { border-top-left-radius: 0; border-bottom-left-radius: 0; }
	.bar.cutr { border-top-right-radius: 0; border-bottom-right-radius: 0; }
	.bar.pausiert { background: repeating-linear-gradient(-45deg, var(--c), var(--c) 6px, #ffffff99 6px, #ffffff99 10px); }
	.bar.fertig { opacity: 0.55; }
	.bar.geplant { background: #fff; box-shadow: inset 0 0 0 2px var(--c); }
	.fill { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(18, 36, 29, 0.16); }
	.blabel { position: relative; display: flex; align-items: center; gap: 6px; height: 100%; padding: 0 10px; font-weight: 700; font-size: 13px; white-space: nowrap; }
	.blabel em { font-style: normal; font-weight: 600; opacity: 0.75; font-size: 12px; }

	.dot { position: absolute; bottom: 5px; width: 12px; height: 12px; margin-left: -6px; transform: rotate(45deg); border-radius: 2px; border: 2px solid var(--forest); background: #fff; padding: 0; cursor: pointer; z-index: 2; }
	.compact .dot { bottom: 3px; width: 10px; height: 10px; margin-left: -5px; }
	.dot::before { content: ''; position: absolute; inset: -12px; }
	.dot.done { background: var(--mint); border-color: var(--green-ink); }
	.dot.late { background: #f4a77a; border-color: var(--late-ink); }
	.dot.progress { background: #7fb3f5; border-color: var(--blue-ink); }
	.dot:hover { transform: rotate(45deg) scale(1.3); }
	.loose { min-height: 36px; }
	.loose .dot { bottom: 12px; }
</style>
