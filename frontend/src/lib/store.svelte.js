import { pb } from '#lib/pb.js';

// Gemeinsamer Zustand der App: angemeldete Person, Team und alle Daten.
// Änderungen von anderen kommen live über PocketBase Realtime herein.

export const app = $state({
	user: pb.authStore.record,
	users: [],
	tasks: [],
	events: [],
	contacts: [],
	notes: [],
	activity: [],
	loaded: false,
	error: ''
});

pb.authStore.onChange(() => {
	app.user = pb.authStore.record;
});

const STATUS_ORDER = { in_arbeit: 0, offen: 1, erledigt: 2 };

// Sortierung je Sammlung
const sorters = {
	tasks: (a, b) => {
		if (STATUS_ORDER[a.status] !== STATUS_ORDER[b.status]) return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
		const da = a.due || '9999';
		const db = b.due || '9999';
		if (da !== db) return da < db ? -1 : 1;
		return a.created < b.created ? 1 : -1;
	},
	events: (a, b) => (a.start < b.start ? -1 : 1),
	contacts: (a, b) => a.name.localeCompare(b.name, 'de'),
	notes: (a, b) => (a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : a.updated < b.updated ? 1 : -1),
	activity: (a, b) => (a.created < b.created ? 1 : -1)
};

// Welche Felder auf Personen zeigen
const people = {
	tasks: ['assignee', 'created_by'],
	events: ['attendees', 'created_by'],
	contacts: ['owner', 'created_by'],
	notes: ['created_by'],
	activity: ['actor']
};

function withPeople(name, rec) {
	const find = (id) => app.users.find((u) => u.id === id);
	const expand = {};
	for (const f of people[name]) {
		const v = rec[f];
		expand[f] = Array.isArray(v) ? v.map(find).filter(Boolean) : find(v);
	}
	return { ...rec, expand };
}

function put(name, rec) {
	const full = withPeople(name, rec);
	const rest = app[name].filter((r) => r.id !== full.id);
	let list = [...rest, full].sort(sorters[name]);
	if (name === 'activity') list = list.slice(0, 100);
	app[name] = list;
	return full;
}

function drop(name, id) {
	app[name] = app[name].filter((r) => r.id !== id);
}

let subscribed = false;

export async function loadAll() {
	try {
		app.users = await pb.collection('users').getFullList({ sort: 'name' });
		const fromDate = new Date(Date.now() - 120 * 86400000).toISOString().replace('T', ' ');
		const [tasks, events, contacts, notes, activity] = await Promise.all([
			pb.collection('tasks').getFullList(),
			pb.collection('events').getFullList({ filter: pb.filter('start >= {:from}', { from: fromDate }) }),
			pb.collection('contacts').getFullList(),
			pb.collection('notes').getFullList(),
			pb.collection('activity').getList(1, 100, { sort: '-created' }).then((r) => r.items)
		]);
		const fill = (name, list) => (app[name] = list.map((r) => withPeople(name, r)).sort(sorters[name]));
		fill('tasks', tasks);
		fill('events', events);
		fill('contacts', contacts);
		fill('notes', notes);
		fill('activity', activity);
		app.loaded = true;
		app.error = '';
	} catch (err) {
		app.error = 'Daten konnten nicht geladen werden. Bitte Seite neu laden.';
		console.error(err);
	}
	if (!subscribed) {
		subscribed = true;
		for (const name of ['tasks', 'events', 'contacts', 'notes', 'activity']) {
			pb.collection(name).subscribe('*', (e) => {
				if (e.action === 'delete') drop(name, e.record.id);
				else put(name, e.record);
			});
		}
	}
}

// Allgemeines Speichern und Löschen für alle Sammlungen
export async function saveRecord(name, data, id) {
	const rec = id ? await pb.collection(name).update(id, data) : await pb.collection(name).create(data);
	return put(name, rec);
}

export async function deleteRecord(name, id) {
	await pb.collection(name).delete(id);
	drop(name, id);
}

// Aufgaben (bestehende Aufrufe bleiben gleich)
export const saveTask = (data, id) => saveRecord('tasks', data, id);
export const deleteTask = (id) => deleteRecord('tasks', id);

export async function setStatus(task, status) {
	const before = task.status;
	app.tasks = app.tasks.map((t) => (t.id === task.id ? { ...t, status } : t)).sort(sorters.tasks);
	try {
		await pb.collection('tasks').update(task.id, { status });
	} catch (err) {
		app.tasks = app.tasks.map((t) => (t.id === task.id ? { ...t, status: before } : t)).sort(sorters.tasks);
		throw err;
	}
}

export async function login(email, password) {
	await pb.collection('users').authWithPassword(email, password);
	app.user = pb.authStore.record;
}

export function logout() {
	pb.realtime.unsubscribe();
	subscribed = false;
	pb.authStore.clear();
	for (const k of ['tasks', 'events', 'contacts', 'notes', 'activity', 'users']) app[k] = [];
	app.loaded = false;
}
