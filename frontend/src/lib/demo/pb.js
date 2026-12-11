// Demo-Modus: ein kleiner Ersatz für PocketBase, der komplett im Browser läuft.
// Daten liegen im localStorage, hochgeladene Dateien nur bis zum Neuladen im Speicher.
// Die Regeln vom Server (Verlauf, Weitergabe, Versionen, Protokoll) sind hier nachgebaut.

import { seed } from './seed.js';

const KEY = 'synergrow-demo-v1';
const PEOPLE = {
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
const WITH_CREATOR = ['tasks', 'events', 'contacts', 'notes', 'folders', 'files', 'projects', 'protocols'];
const LOGGED = ['tasks', 'events', 'contacts', 'notes', 'folders', 'files', 'projects', 'protocols'];

const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
const now = () => new Date().toISOString().replace('T', ' ');
const blobs = new Map(); // Dateiname -> Object-URL

function load() {
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) return JSON.parse(raw);
	} catch {
		/* kaputte Daten: neu anlegen */
	}
	const db = seed();
	try {
		localStorage.setItem(KEY, JSON.stringify(db));
	} catch {
		/* ohne Speicher: Demo gilt nur bis zum Neuladen */
	}
	return db;
}

let db = load();
const save = () => {
	try {
		localStorage.setItem(KEY, JSON.stringify(db));
	} catch {
		/* Speicher voll: Demo läuft trotzdem weiter */
	}
};

export function resetDemo() {
	try {
		localStorage.removeItem(KEY);
	} catch {
		/* egal */
	}
	location.reload();
}

const subs = {}; // collection -> Set(callback)
function emit(name, action, record) {
	for (const cb of subs[name] ?? []) {
		try {
			cb({ action, record: decorate(name, structuredClone(record), { expand: name === 'files' ? 'latest' : '' }) });
		} catch (err) {
			console.error(err);
		}
	}
}

function decorate(name, rec, opts = {}) {
	if (name === 'files' && String(opts.expand ?? '').includes('latest') && rec.latest) {
		const v = db.file_versions.find((x) => x.id === rec.latest);
		rec.expand = { ...(rec.expand ?? {}), latest: v ? structuredClone(v) : undefined };
	}
	return rec;
}

// ---- sehr einfacher Filter: a = 'x' && b >= 'y' ----
function matches(rec, filter) {
	if (!filter) return true;
	return filter.split('&&').every((part) => {
		const m = /^\s*([\w.]+)\s*(!=|>=|<=|=|>|<)\s*(.+?)\s*$/.exec(part);
		if (!m) return true;
		const v = rec[m[1]] ?? '';
		let want = m[3];
		if (/^'.*'$|^".*"$/.test(want)) want = want.slice(1, -1);
		if (want === 'true') want = true;
		if (want === 'false') want = false;
		switch (m[2]) {
			case '=': return v === want;
			case '!=': return v !== want;
			case '>=': return String(v) >= String(want);
			case '<=': return String(v) <= String(want);
			case '>': return String(v) > String(want);
			case '<': return String(v) < String(want);
		}
		return true;
	});
}

function sortList(list, sort) {
	if (!sort) return list;
	const keys = sort.split(',').map((k) => (k.startsWith('-') ? [k.slice(1), -1] : [k, 1]));
	return [...list].sort((a, b) => {
		for (const [k, dir] of keys) {
			if (a[k] < b[k]) return -dir;
			if (a[k] > b[k]) return dir;
		}
		return 0;
	});
}

const user = () => db.auth;

function log(action, target, rec) {
	const a = { id: rid(), collectionId: 'activity', collectionName: 'activity', actor: user()?.id ?? '', action, target, record_id: rec.id, label: String(rec.title || rec.name || '').slice(0, 250), created: now(), updated: now() };
	db.activity.push(a);
	if (db.activity.length > 300) db.activity = db.activity.slice(-300);
	emit('activity', 'create', a);
}

function kindOf(mime) {
	if (mime.startsWith('image/')) return 'image';
	if (mime.startsWith('video/')) return 'video';
	if (mime.startsWith('audio/')) return 'audio';
	if (mime === 'application/pdf') return 'pdf';
	if (/word|excel|spreadsheet|presentation|powerpoint|officedocument|opendocument/.test(mime)) return 'office';
	return 'other';
}

function fromForm(data) {
	if (!(data instanceof FormData)) return { ...data };
	const out = {};
	for (const [k, v] of data.entries()) {
		if (v instanceof Blob) {
			const name = rid() + '_' + (v.name || 'datei').replace(/[^\w.\-]/g, '_');
			blobs.set(name, URL.createObjectURL(v));
			out[k] = name;
		} else if (k === 'items') {
			try {
				out[k] = JSON.parse(v);
			} catch {
				out[k] = v;
			}
		} else if (k === 'size' || k === 'number') out[k] = Number(v);
		else out[k] = v;
	}
	return out;
}

function recount(fileId) {
	const f = db.files.find((x) => x.id === fileId);
	if (!f) return;
	f.open_comments = db.comments.filter((c) => c.file === fileId && !c.resolved).length;
	f.updated = now();
	emit('files', 'update', f);
}

function createRaw(name, data) {
	const rec = { id: rid(), collectionId: name, collectionName: name, created: now(), updated: now(), ...data };
	db[name] = db[name] ?? [];
	db[name].push(rec);
	return rec;
}

// ---- Server-Regeln beim Anlegen ----
function beforeCreate(name, rec) {
	if (WITH_CREATOR.includes(name)) rec.created_by = user()?.id ?? '';
	if (name === 'tasks' && !rec.status) rec.status = 'offen';
	if (name === 'files' && !rec.status) rec.status = 'in_arbeit';
	if (name === 'protocols' && !rec.status) rec.status = 'neu';
	if (name === 'comments') rec.author = user()?.id ?? '';
	if (name === 'file_versions') {
		rec.uploaded_by = user()?.id ?? '';
		rec.number = db.file_versions.filter((v) => v.file === rec.file).length + 1;
	}
}

function afterCreate(name, rec) {
	if (LOGGED.includes(name)) log('create', name, rec);
	if (name === 'comments') {
		recount(rec.file);
		const f = db.files.find((x) => x.id === rec.file);
		if (f) log('comment', 'files', f);
	}
	if (name === 'file_versions') {
		const f = db.files.find((x) => x.id === rec.file);
		if (f) {
			Object.assign(f, { latest: rec.id, kind: kindOf(String(rec.mime || '')), size: rec.size, version_count: rec.number, updated: now() });
			emit('files', 'update', f);
			log('upload', 'files', f);
		}
	}
}

function afterUpdate(name, before, rec) {
	if (name === 'tasks') {
		if (rec.status === 'erledigt' && !rec.done_at) rec.done_at = now();
		if (rec.status !== 'erledigt') rec.done_at = '';
		const action = rec.status !== before.status && rec.status === 'erledigt' ? 'done' : rec.status !== before.status && before.status === 'erledigt' ? 'reopen' : 'update';
		log(action, name, rec);
	} else if (['events', 'contacts', 'notes', 'projects'].includes(name)) log('update', name, rec);
	if (name === 'comments') recount(rec.file);
	if (name === 'files') {
		if (rec.handoff_to && rec.handoff_to !== before.handoff_to) {
			const due = new Date(Date.now() + 86400000).toISOString().slice(0, 10) + ' 12:00:00.000Z';
			const t = createRaw('tasks', { title: 'Datei ansehen: ' + rec.name, description: (rec.handoff_note || '') + '\n\nZur Datei: /dateien/' + rec.id, status: 'offen', assignee: rec.handoff_to, created_by: user()?.id ?? '', due, reminder: 'am_tag', project: '' });
			emit('tasks', 'create', t);
			rec.handoff_task = t.id;
			log('handoff', 'files', rec);
		} else if (rec.status !== before.status) log('status', 'files', rec);
	}
}

function removeRaw(name, id) {
	const rec = db[name]?.find((r) => r.id === id);
	if (!rec) return null;
	db[name] = db[name].filter((r) => r.id !== id);
	emit(name, 'delete', rec);
	// Abhängige Daten mitlöschen wie auf dem Server
	if (name === 'files') {
		for (const v of db.file_versions.filter((v) => v.file === id)) removeRaw('file_versions', v.id);
		for (const c of db.comments.filter((c) => c.file === id)) removeRaw('comments', c.id);
	}
	if (name === 'folders') {
		for (const f of db.folders.filter((f) => f.parent === id)) removeRaw('folders', f.id);
		for (const f of db.files.filter((f) => f.folder === id)) removeRaw('files', f.id);
	}
	if (name === 'projects') {
		for (const col of ['tasks', 'events', 'protocols']) for (const r of db[col].filter((r) => r.project === id)) r.project = '';
	}
	return rec;
}

const delay = (v) => new Promise((r) => setTimeout(() => r(v), 30));

function collection(name) {
	return {
		async getFullList(opts = {}) {
			const list = (db[name] ?? []).filter((r) => matches(r, opts.filter));
			return delay(sortList(list, opts.sort).map((r) => decorate(name, structuredClone(r), opts)));
		},
		async getList(page = 1, per = 30, opts = {}) {
			const all = await this.getFullList(opts);
			return { page, perPage: per, totalItems: all.length, items: all.slice((page - 1) * per, page * per) };
		},
		async getOne(id, opts = {}) {
			const rec = (db[name] ?? []).find((r) => r.id === id);
			if (!rec) throw Object.assign(new Error('Nicht gefunden'), { status: 404 });
			return delay(decorate(name, structuredClone(rec), opts));
		},
		async create(data) {
			const fields = fromForm(data);
			const rec = { id: rid(), collectionId: name, collectionName: name, created: now(), updated: now(), ...fields };
			beforeCreate(name, rec);
			db[name] = db[name] ?? [];
			db[name].push(rec);
			emit(name, 'create', rec);
			afterCreate(name, rec);
			save();
			return delay(structuredClone(rec));
		},
		async update(id, data) {
			const rec = (db[name] ?? []).find((r) => r.id === id);
			if (!rec) throw Object.assign(new Error('Nicht gefunden'), { status: 404 });
			const before = structuredClone(rec);
			Object.assign(rec, fromForm(data), { updated: now() });
			afterUpdate(name, before, rec);
			emit(name, 'update', rec);
			save();
			return delay(decorate(name, structuredClone(rec), { expand: name === 'files' ? 'latest' : '' }));
		},
		async delete(id) {
			const rec = removeRaw(name, id);
			if (rec && LOGGED.includes(name)) log('delete', name, rec);
			save();
			return delay(true);
		},
		async subscribe(_topic, cb) {
			subs[name] = subs[name] ?? new Set();
			subs[name].add(cb);
			return () => subs[name].delete(cb);
		},
		async authWithPassword(email) {
			const u = db.users.find((x) => x.email === String(email).toLowerCase().trim()) ?? db.users[0];
			db.auth = u;
			save();
			authStore._fire();
			return { token: 'demo', record: u };
		}
	};
}

const listeners = new Set();
const authStore = {
	get record() {
		return db.auth ?? null;
	},
	get token() {
		return db.auth ? 'demo' : '';
	},
	get isValid() {
		return !!db.auth;
	},
	onChange(cb) {
		listeners.add(cb);
		return () => listeners.delete(cb);
	},
	clear() {
		db.auth = null;
		save();
		this._fire();
	},
	_fire() {
		for (const cb of listeners) cb(this.token, this.record);
	}
};

async function send(path, opts = {}) {
	await delay();
	if (path.startsWith('/api/ical-link')) return { path: '/api/ical/demo-nur-mit-server/synergrow.ics' };
	if (path === '/api/protokoll/ki') {
		if ((opts.method ?? 'GET') === 'GET') return { available: false };
		throw new Error('Die KI läuft erst auf dem Server.');
	}
	const m = /^\/api\/protokoll\/([^/]+)\/anlegen$/.exec(path);
	if (m) {
		const p = db.protocols.find((x) => x.id === m[1]);
		if (!p) throw new Error('Protokoll nicht gefunden');
		const { items = [], project = '' } = opts.body ?? {};
		const created = [];
		let events = 0;
		for (const it of items) {
			const title = String(it.title || '').trim();
			if (!title) continue;
			const day = it.due ? String(it.due).slice(0, 10) + ' 12:00:00.000Z' : '';
			if (it.type === 'event') {
				if (!day) continue;
				const ev = createRaw('events', { title, start: day, end: day, all_day: true, kind: 'call', description: 'Aus Protokoll: ' + p.title, created_by: user()?.id ?? '', attendees: [], project, location: '' });
				emit('events', 'create', ev);
				events++;
				continue;
			}
			const t = createRaw('tasks', { title, description: it.description || '', status: 'offen', created_by: user()?.id ?? '', protocol: p.id, assignee: it.assignee || '', due: day, reminder: it.reminder || 'am_tag', project });
			emit('tasks', 'create', t);
			created.push(t.id);
		}
		Object.assign(p, { status: 'ausgewertet', task_count: (p.task_count || 0) + created.length, project: project || p.project, updated: now() });
		emit('protocols', 'update', p);
		log('protocol', 'protocols', p);
		save();
		return { created, events };
	}
	throw new Error('Im Demo-Modus nicht verfügbar');
}

export const demoPb = {
	authStore,
	collection,
	send,
	filter(expr, params = {}) {
		return expr.replace(/\{:(\w+)\}/g, (_, k) => `'${String(params[k] ?? '').replace(/'/g, '')}'`);
	},
	files: {
		async getToken() {
			return 'demo';
		},
		getURL(record, filename) {
			if (!filename) return '';
			if (blobs.has(filename)) return blobs.get(filename);
			if (filename.startsWith('demo/')) return new URL(filename, document.baseURI).href;
			return '';
		}
	},
	buildURL: (p) => p,
	realtime: { unsubscribe() {} },
	autoCancellation() {}
};
