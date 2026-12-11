import { pb, DEMO } from '#lib/pb.js';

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
	folders: [],
	files: [],
	projects: [],
	protocols: [],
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
	activity: (a, b) => (a.created < b.created ? 1 : -1),
	folders: (a, b) => a.name.localeCompare(b.name, 'de'),
	files: (a, b) => (a.updated < b.updated ? 1 : -1),
	projects: (a, b) => ((a.start || '9') < (b.start || '9') ? -1 : (a.start || '9') > (b.start || '9') ? 1 : a.name.localeCompare(b.name, 'de')),
	protocols: (a, b) => ((a.meeting_date || a.created) < (b.meeting_date || b.created) ? 1 : -1)
};

// Welche Felder auf Personen zeigen
const people = {
	tasks: ['assignee', 'created_by'],
	events: ['attendees', 'created_by'],
	contacts: ['owner', 'created_by'],
	notes: ['created_by'],
	activity: ['actor'],
	folders: ['created_by'],
	files: ['created_by', 'handoff_to'],
	projects: ['lead', 'created_by'],
	protocols: ['created_by']
};

function withPeople(name, rec) {
	const find = (id) => app.users.find((u) => u.id === id);
	const expand = { ...(rec.expand ?? {}) };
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

// Protokolle ohne den langen Volltext laden
const PROTOCOL_FIELDS = 'id,collectionId,title,meeting_date,participants,status,task_count,project,created_by,created,updated,pdf';

export async function loadAll() {
	try {
		app.users = await pb.collection('users').getFullList({ sort: 'name' });
		const fromDate = new Date(Date.now() - 120 * 86400000).toISOString().replace('T', ' ');
		const [tasks, events, contacts, notes, activity, folders, files, projects, protocols] = await Promise.all([
			pb.collection('tasks').getFullList(),
			pb.collection('events').getFullList({ filter: pb.filter('start >= {:from}', { from: fromDate }) }),
			pb.collection('contacts').getFullList(),
			pb.collection('notes').getFullList(),
			pb.collection('activity').getList(1, 100, { sort: '-created' }).then((r) => r.items),
			pb.collection('folders').getFullList(),
			pb.collection('files').getFullList({ expand: 'latest' }),
			pb.collection('projects').getFullList(),
			pb.collection('protocols').getFullList({ fields: PROTOCOL_FIELDS })
		]);
		const fill = (name, list) => (app[name] = list.map((r) => withPeople(name, r)).sort(sorters[name]));
		fill('tasks', tasks);
		fill('events', events);
		fill('contacts', contacts);
		fill('notes', notes);
		fill('activity', activity);
		fill('folders', folders);
		fill('files', files);
		fill('projects', projects);
		fill('protocols', protocols);
		app.loaded = true;
		app.error = '';
	} catch (err) {
		app.error = 'Daten konnten nicht geladen werden. Bitte Seite neu laden.';
		console.error(err);
	}
	if (!subscribed) {
		subscribed = true;
		for (const name of ['tasks', 'events', 'contacts', 'notes', 'activity', 'folders', 'files', 'projects', 'protocols']) {
			const opts = name === 'files' ? { expand: 'latest' } : name === 'protocols' ? { fields: PROTOCOL_FIELDS } : {};
			pb.collection(name).subscribe('*', (e) => {
				if (e.action === 'delete') drop(name, e.record.id);
				else put(name, e.record);
			}, opts);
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
	for (const k of ['tasks', 'events', 'contacts', 'notes', 'activity', 'folders', 'files', 'projects', 'protocols', 'users']) app[k] = [];
	app.loaded = false;
}

// ---- Dateien ----

// Geschützte Dateien brauchen ein kurzlebiges Zugangs-Token in der Adresse.
let fileToken = $state('');
let tokenAt = 0;
export const files = {
	get token() {
		return fileToken;
	}
};
export async function refreshFileToken() {
	if (fileToken && Date.now() - tokenAt < 4 * 3600 * 1000) return fileToken;
	fileToken = await pb.files.getToken();
	tokenAt = Date.now();
	return fileToken;
}

export function versionUrl(version, thumb) {
	if (!version?.blob) return '';
	const q = { token: fileToken };
	if (thumb) q.thumb = thumb;
	return pb.files.getURL(version, version.blob, q);
}

export function downloadUrl(version) {
	if (!version?.blob) return '';
	return pb.files.getURL(version, version.blob, { token: fileToken, download: 1 });
}

// Hochladen mit Fortschritt (fetch kennt keinen Upload-Fortschritt, daher XMLHttpRequest)
function sendWithProgress(form, onprogress) {
	if (DEMO) {
		// Demo: Fortschritt nur vorspielen
		return new Promise((resolve, reject) => {
			let p = 0;
			const tick = setInterval(() => {
				p = Math.min(1, p + 0.2);
				onprogress?.(p);
				if (p >= 1) {
					clearInterval(tick);
					pb.collection('file_versions').create(form).then(resolve, reject);
				}
			}, 120);
		});
	}
	return new Promise((resolve, reject) => {
		const xhr = new XMLHttpRequest();
		xhr.open('POST', pb.buildURL('/api/collections/file_versions/records') + '?expand=file');
		xhr.setRequestHeader('Authorization', pb.authStore.token);
		xhr.upload.onprogress = (e) => e.lengthComputable && onprogress?.(e.loaded / e.total);
		xhr.onload = () => {
			let body = {};
			try {
				body = JSON.parse(xhr.responseText);
			} catch {
				/* leer */
			}
			if (xhr.status >= 200 && xhr.status < 300) resolve(body);
			else reject(new Error(body.message || 'Upload fehlgeschlagen'));
		};
		xhr.onerror = () => reject(new Error('Keine Verbindung zum Server'));
		xhr.send(form);
	});
}

export async function uploadVersion(fileId, blob, note, onprogress) {
	const form = new FormData();
	form.append('file', fileId);
	form.append('mime', blob.type || 'application/octet-stream');
	form.append('size', String(blob.size));
	form.append('note', note ?? '');
	form.append('blob', blob);
	return sendWithProgress(form, onprogress);
}

// Neue Datei: erst den Eintrag anlegen, dann die erste Version hochladen
export async function uploadNewFile(blob, folderId, onprogress) {
	const rec = await pb.collection('files').create({ name: blob.name, folder: folderId || '' });
	put('files', rec);
	try {
		await uploadVersion(rec.id, blob, '', onprogress);
	} catch (err) {
		await pb.collection('files').delete(rec.id).catch(() => {});
		drop('files', rec.id);
		throw err;
	}
	return rec;
}
