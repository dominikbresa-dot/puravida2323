<script>
	import { onMount } from 'svelte';
	import { Calendar } from '@fullcalendar/core';
	import deLocale from '@fullcalendar/core/locales/de';
	import dayGridPlugin from '@fullcalendar/daygrid';
	import timeGridPlugin from '@fullcalendar/timegrid';
	import listPlugin from '@fullcalendar/list';
	import interactionPlugin from '@fullcalendar/interaction';
	import { app, saveRecord } from '#lib/store.svelte.js';
	import { kind } from '#lib/kinds.js';
	import { allDayDate, toPb, fromInputDate } from '#lib/dates.js';
	import EventDialog from '#lib/EventDialog.svelte';
	import TaskDialog from '#lib/TaskDialog.svelte';
	import AboDialog from '#lib/AboDialog.svelte';
	import Icon from '#lib/Icon.svelte';

	let el;
	let calendar;
	let editingEvent = $state(undefined);
	let editingTask = $state(undefined);
	let showAbo = $state(false);
	let showTasks = $state(localStorage.getItem('kalender-aufgaben') !== 'nein');
	let title = $state('');
	let view = $state(localStorage.getItem('kalender-ansicht') ?? (window.innerWidth < 700 ? 'listWeek' : 'dayGridMonth'));

	const views = [
		{ id: 'dayGridMonth', label: 'Monat' },
		{ id: 'timeGridWeek', label: 'Woche' },
		{ id: 'listWeek', label: 'Liste' }
	];

	function nextDayStr(dateStr) {
		const d = new Date(dateStr + 'T12:00:00Z');
		d.setUTCDate(d.getUTCDate() + 1);
		return d.toISOString().slice(0, 10);
	}

	function toFc() {
		const items = app.events.map((ev) => {
			const k = kind(ev.kind);
			const base = { id: 'e:' + ev.id, title: ev.title, backgroundColor: k.bg, borderColor: k.bg, textColor: k.ink };
			if (ev.all_day) {
				return { ...base, allDay: true, start: allDayDate(ev.start), end: nextDayStr(allDayDate(ev.end || ev.start)) };
			}
			return { ...base, start: ev.start.replace(' ', 'T'), end: ev.end ? ev.end.replace(' ', 'T') : undefined };
		});
		if (showTasks) {
			for (const t of app.tasks) {
				if (!t.due || t.status === 'erledigt') continue;
				items.push({
					id: 't:' + t.id,
					title: '☐ ' + t.title,
					allDay: true,
					start: allDayDate(t.due),
					backgroundColor: '#FFFFFF',
					borderColor: '#12241D',
					textColor: '#12241D',
					classNames: ['task']
				});
			}
		}
		return items;
	}

	async function moved(info) {
		const [type, id] = info.event.id.split(':');
		try {
			if (type === 't') {
				await saveRecord('tasks', { due: fromInputDate(info.event.startStr.slice(0, 10)) }, id);
			} else if (info.event.allDay) {
				const endStr = info.event.end ? new Date(info.event.end.getTime() - 86400000) : info.event.start;
				await saveRecord('events', {
					all_day: true,
					start: fromInputDate(info.event.startStr.slice(0, 10)),
					end: fromInputDate(toPb(endStr).slice(0, 10))
				}, id);
			} else {
				const end = info.event.end ?? new Date(info.event.start.getTime() + 3600000);
				await saveRecord('events', { all_day: false, start: toPb(info.event.start), end: toPb(end) }, id);
			}
		} catch {
			info.revert();
			alert('Verschieben hat nicht geklappt.');
		}
	}

	onMount(() => {
		calendar = new Calendar(el, {
			plugins: [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin],
			locale: deLocale,
			initialView: view,
			headerToolbar: false,
			height: 'auto',
			firstDay: 1,
			nowIndicator: true,
			editable: true,
			selectable: true,
			dayMaxEvents: 4,
			eventDisplay: 'block',
			slotMinTime: '07:00:00',
			slotMaxTime: '21:00:00',
			eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
			noEventsContent: 'Keine Termine in diesem Zeitraum',
			datesSet: (info) => (title = info.view.title),
			select: (info) => {
				calendar.unselect();
				if (info.allDay) {
					const end = new Date(info.end.getTime() - 86400000);
					editingEvent = { all_day: info.end - info.start > 86400000, start: fromInputDate(info.startStr.slice(0, 10)), end: fromInputDate(toPb(end).slice(0, 10)) };
					// Ein einzelner Tag: Termin mit Uhrzeit um 10 Uhr vorschlagen
					if (!editingEvent.all_day) {
						const s = new Date(info.startStr + 'T10:00:00');
						editingEvent = { start: toPb(s), end: toPb(new Date(s.getTime() + 3600000)) };
					}
				} else {
					editingEvent = { start: toPb(info.start), end: toPb(info.end) };
				}
			},
			eventClick: (info) => {
				const [type, id] = info.event.id.split(':');
				if (type === 't') editingTask = app.tasks.find((t) => t.id === id);
				else editingEvent = app.events.find((e) => e.id === id);
			},
			eventDrop: moved,
			eventResize: moved
		});
		calendar.render();
		return () => calendar.destroy();
	});

	$effect(() => {
		const items = toFc();
		if (!calendar) return;
		calendar.removeAllEvents();
		calendar.addEventSource(items);
	});

	$effect(() => {
		localStorage.setItem('kalender-ansicht', view);
		calendar?.changeView(view);
	});

	$effect(() => localStorage.setItem('kalender-aufgaben', showTasks ? 'ja' : 'nein'));
</script>

<svelte:head><title>Kalender · SynerGrow</title></svelte:head>

<header class="top">
	<div>
		<h1>Kalender</h1>
		<p class="muted">Klick auf einen Tag legt einen Termin an. Termine lassen sich mit der Maus verschieben.</p>
	</div>
	<div class="actions">
		<button class="btn ghost" onclick={() => (showAbo = true)}>Aufs Handy</button>
		<button class="btn" onclick={() => (editingEvent = {})}><Icon name="plus" size={18} /> Neuer Termin</button>
	</div>
</header>

<div class="bar">
	<div class="nav">
		<button class="sq" onclick={() => calendar.prev()} aria-label="Zurück">‹</button>
		<button class="today" onclick={() => calendar.today()}>Heute</button>
		<button class="sq" onclick={() => calendar.next()} aria-label="Weiter">›</button>
		<h2>{title}</h2>
	</div>
	<div class="right">
		<label class="check"><input type="checkbox" bind:checked={showTasks} /> Aufgaben zeigen</label>
		<div class="seg" role="group" aria-label="Ansicht">
			{#each views as v (v.id)}
				<button class:on={view === v.id} aria-pressed={view === v.id} onclick={() => (view = v.id)}>{v.label}</button>
			{/each}
		</div>
	</div>
</div>

<div class="card cal" bind:this={el}></div>

{#if editingEvent !== undefined}
	<EventDialog event={editingEvent} onclose={() => (editingEvent = undefined)} />
{/if}
{#if editingTask !== undefined}
	<TaskDialog task={editingTask} onclose={() => (editingTask = undefined)} />
{/if}
{#if showAbo}
	<AboDialog onclose={() => (showAbo = false)} />
{/if}

<style>
	.top { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; margin-bottom: 20px; }
	h1 { font-size: 34px; }
	.top p { margin: 4px 0 0; }
	.actions { display: flex; gap: 10px; flex-wrap: wrap; }
	.bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
	.nav { display: flex; align-items: center; gap: 6px; }
	.nav h2 { font-size: 22px; margin-left: 10px; }
	.sq, .today { min-height: 44px; min-width: 44px; border: 0; border-radius: 10px; background: #fff; font-weight: 700; font-size: 18px; cursor: pointer; }
	.today { font-size: 14px; padding: 0 14px; }
	.right { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
	.check { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 14px; min-height: 44px; }
	.check input { width: 18px; height: 18px; accent-color: var(--green-ink); }
	.seg { display: flex; background: #fff; border-radius: 12px; padding: 4px; gap: 4px; }
	.seg button { min-height: 38px; padding: 0 14px; border: 0; border-radius: 9px; background: transparent; font-weight: 600; font-size: 14px; cursor: pointer; color: var(--muted); }
	.seg button.on { background: var(--forest); color: #fff; }
	.cal { padding: 16px; overflow-x: auto; }

	/* FullCalendar an unser Design anpassen */
	.cal :global {
		--fc-border-color: #e3e6df;
		--fc-today-bg-color: #f1faf5;
		--fc-neutral-bg-color: #f6f7f4;
		--fc-page-bg-color: #fff;
		--fc-event-border-color: transparent;
		--fc-now-indicator-color: #e0662f;
		--fc-list-event-hover-bg-color: #f6f7f4;
		font-size: 14px;
	}
	.cal :global(.fc-col-header-cell-cushion) { font-weight: 600; color: var(--muted); text-decoration: none; padding: 8px 4px; }
	.cal :global(.fc-daygrid-day-number) { color: var(--ink); text-decoration: none; font-weight: 600; padding: 6px 8px; }
	.cal :global(.fc-day-today .fc-daygrid-day-number) { background: var(--forest); color: #fff; border-radius: 8px; }
	.cal :global(.fc-event) { border-radius: 6px; font-weight: 600; padding: 1px 4px; cursor: pointer; }
	.cal :global(.fc-event.task) { border-width: 1.5px; border-style: dashed; }
	.cal :global(.fc-daygrid-event-dot) { border-color: currentColor; }
	.cal :global(.fc-list-day-cushion) { background: var(--ground); }
	.cal :global(.fc-scrollgrid) { border-radius: 10px; overflow: hidden; }
	.cal :global(.fc-highlight) { background: rgba(61, 214, 140, 0.18); }
	.cal :global(a) { color: inherit; }
</style>
