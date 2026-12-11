import { pb } from '#lib/pb.js';

// Gemeinsamer Zustand der App: angemeldete Person, Team, Aufgaben.
// Änderungen von anderen kommen live über PocketBase Realtime herein.

export const app = $state({
	user: pb.authStore.record,
	users: [],
	tasks: [],
	loaded: false,
	error: ''
});

pb.authStore.onChange(() => {
	app.user = pb.authStore.record;
});

let subscribed = false;

function sortTasks(list) {
	const order = { in_arbeit: 0, offen: 1, erledigt: 2 };
	return [...list].sort((a, b) => {
		if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
		const da = a.due || '9999';
		const db = b.due || '9999';
		if (da !== db) return da < db ? -1 : 1;
		return a.created < b.created ? 1 : -1;
	});
}

export async function loadAll() {
	try {
		const [users, tasks] = await Promise.all([
			pb.collection('users').getFullList({ sort: 'name' }),
			pb.collection('tasks').getFullList({ sort: '-created', expand: 'assignee,created_by' })
		]);
		app.users = users;
		app.tasks = sortTasks(tasks);
		app.loaded = true;
		app.error = '';
	} catch (err) {
		app.error = 'Daten konnten nicht geladen werden. Bitte Seite neu laden.';
		console.error(err);
	}
	if (!subscribed) {
		subscribed = true;
		pb.collection('tasks').subscribe('*', (e) => {
			if (e.action === 'delete') {
				app.tasks = app.tasks.filter((t) => t.id !== e.record.id);
				return;
			}
			const rec = withExpand(e.record);
			const rest = app.tasks.filter((t) => t.id !== rec.id);
			app.tasks = sortTasks([...rest, rec]);
		});
	}
}

// Realtime liefert kein "expand": Personen aus der Teamliste ergänzen
function withExpand(rec) {
	const find = (id) => app.users.find((u) => u.id === id);
	return { ...rec, expand: { assignee: find(rec.assignee), created_by: find(rec.created_by) } };
}

export async function saveTask(data, id) {
	const payload = { ...data };
	const rec = id
		? await pb.collection('tasks').update(id, payload)
		: await pb.collection('tasks').create(payload);
	const full = withExpand(rec);
	const rest = app.tasks.filter((t) => t.id !== full.id);
	app.tasks = sortTasks([...rest, full]);
	return full;
}

export async function setStatus(task, status) {
	// sofort anzeigen, dann speichern
	const before = task.status;
	app.tasks = sortTasks(app.tasks.map((t) => (t.id === task.id ? { ...t, status } : t)));
	try {
		await pb.collection('tasks').update(task.id, { status });
	} catch (err) {
		app.tasks = sortTasks(app.tasks.map((t) => (t.id === task.id ? { ...t, status: before } : t)));
		throw err;
	}
}

export async function deleteTask(id) {
	await pb.collection('tasks').delete(id);
	app.tasks = app.tasks.filter((t) => t.id !== id);
}

export async function login(email, password) {
	await pb.collection('users').authWithPassword(email, password);
	app.user = pb.authStore.record;
}

export function logout() {
	pb.collection('tasks').unsubscribe();
	subscribed = false;
	pb.authStore.clear();
	app.tasks = [];
	app.users = [];
	app.loaded = false;
}
