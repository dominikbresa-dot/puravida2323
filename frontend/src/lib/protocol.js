// Protokoll-PDF lesen und daraus Aufgaben, Entscheidungen und Zusammenfassung ziehen.
// Läuft komplett im Browser. Für Kontora-Protokolle gibt es eine feste Erkennung,
// für andere Protokolle eine einfache Suche und optional die KI auf dem Server.

// ---- PDF in Text umwandeln (mit Leerzeilen zwischen Absätzen) ----
export async function pdfToText(file) {
	const pdfjs = await import('pdfjs-dist');
	const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
	pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
	const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
	const pages = [];
	for (let n = 1; n <= doc.numPages; n++) {
		const page = await doc.getPage(n);
		const content = await page.getTextContent();
		const lines = [];
		let line = '';
		let lastY = null;
		let lastH = 10;
		for (const it of content.items) {
			if (!('str' in it)) continue;
			const y = it.transform[5];
			const h = Math.abs(it.transform[3]) || lastH;
			if (lastY !== null && Math.abs(y - lastY) > h * 0.5 && line) {
				lines.push(line.trimEnd());
				// großer Abstand = neuer Absatz
				if (Math.abs(lastY - y) > Math.max(h, lastH) * 1.9) lines.push('');
				line = '';
			}
			line += it.str;
			if (it.hasEOL) {
				// Zeilenende markiert, Abstand entscheidet die nächste Runde
			}
			lastY = y;
			lastH = h;
		}
		if (line.trim()) lines.push(line.trimEnd());
		pages.push(lines.join('\n'));
	}
	return pages.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---- Fristen aus deutschem Text in ein Datum (YYYY-MM-DD) umrechnen ----
const MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const WEEKDAYS = ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'];
const NUMBERS = { ein: 1, eine: 1, einer: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8 };

export function iso(d) {
	const p = (n) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(d, n) {
	const x = new Date(d);
	x.setDate(x.getDate() + n);
	return x;
}

function inMonth(year, month, text) {
	if (/ende/.test(text)) return new Date(year, month + 1, 0, 12);
	if (/mitte/.test(text)) return new Date(year, month, 15, 12);
	return new Date(year, month, 10, 12); // Anfang oder ohne Angabe
}

export function parseFrist(raw, baseDate = new Date()) {
	const text = String(raw ?? '').toLowerCase().trim();
	if (!text || /^(offen|keine|unklar|-)$/.test(text)) return '';
	const base = new Date(baseDate);
	base.setHours(12, 0, 0, 0);

	let m = /(\d{1,2})\.(\d{1,2})\.(\d{2,4})?/.exec(text);
	if (m) {
		let y = m[3] ? Number(m[3]) : base.getFullYear();
		if (y < 100) y += 2000;
		let d = new Date(y, Number(m[2]) - 1, Number(m[1]), 12);
		if (!m[3] && d < base) d = new Date(y + 1, Number(m[2]) - 1, Number(m[1]), 12);
		return iso(d);
	}
	if (/übermorgen/.test(text)) return iso(addDays(base, 2));
	if (/morgen/.test(text)) return iso(addDays(base, 1));
	if (/heute|sofort|asap/.test(text)) return iso(base);

	m = /in\s+(\d+|\p{L}+)\s+(tag|woche|monat)/u.exec(text);
	if (m) {
		const n = Number(m[1]) || NUMBERS[m[1]] || 1;
		if (m[2] === 'tag') return iso(addDays(base, n));
		if (m[2] === 'woche') return iso(addDays(base, n * 7));
		return iso(new Date(base.getFullYear(), base.getMonth() + n, base.getDate(), 12));
	}
	m = /kw\s*(\d{1,2})/.exec(text);
	if (m) {
		// Freitag der Kalenderwoche
		const week = Number(m[1]);
		let y = base.getFullYear();
		const jan4 = new Date(y, 0, 4, 12);
		const monday = addDays(jan4, -((jan4.getDay() + 6) % 7) + (week - 1) * 7);
		let fri = addDays(monday, 4);
		if (fri < base) {
			y += 1;
			const j = new Date(y, 0, 4, 12);
			fri = addDays(addDays(j, -((j.getDay() + 6) % 7) + (week - 1) * 7), 4);
		}
		return iso(fri);
	}
	for (let i = 0; i < 12; i++) {
		if (text.includes(MONTHS[i])) {
			let y = base.getFullYear();
			if (i < base.getMonth() || /nächst/.test(text)) y += i < base.getMonth() || i === base.getMonth() ? 1 : 0;
			return iso(inMonth(y, i, text));
		}
	}
	if (/jahr/.test(text)) {
		const y = base.getFullYear() + (/nächst|kommend|neue/.test(text) ? 1 : 0);
		if (/ende|jahresende/.test(text) && !/nächst/.test(text)) return iso(new Date(base.getFullYear(), 11, 20, 12));
		if (/mitte/.test(text)) return iso(new Date(y, 5, 30, 12));
		if (/ende/.test(text)) return iso(new Date(y, 11, 20, 12));
		return iso(new Date(y, 0, 15, 12));
	}
	if (/quartal/.test(text)) {
		const q = Math.floor(base.getMonth() / 3) + (/nächst/.test(text) ? 1 : 0);
		const start = new Date(base.getFullYear(), q * 3, 1, 12);
		return iso(/ende/.test(text) ? new Date(start.getFullYear(), start.getMonth() + 3, 0, 12) : addDays(start, 14));
	}
	if (/monat/.test(text)) {
		const off = /nächst|kommend/.test(text) ? 1 : 0;
		if (/ende/.test(text) || (!off && !/anfang|mitte/.test(text))) return iso(new Date(base.getFullYear(), base.getMonth() + off + 1, 0, 12));
		return iso(inMonth(base.getFullYear(), base.getMonth() + off, text));
	}
	if (/woche/.test(text)) {
		const toFriday = (5 - base.getDay() + 7) % 7;
		return iso(addDays(base, toFriday + (/nächst|kommend/.test(text) ? 7 : /übernächst/.test(text) ? 14 : 0)));
	}
	for (let i = 0; i < 7; i++) {
		if (text.includes(WEEKDAYS[i])) {
			let diff = (i - base.getDay() + 7) % 7 || 7;
			if (/nächst/.test(text) && diff < 7) diff += 7;
			return iso(addDays(base, diff));
		}
	}
	return '';
}

// ---- Personen im Text dem Team zuordnen ----
export function matchPerson(name, users) {
	const n = String(name ?? '').toLowerCase().trim();
	if (!n || /^(offen|niemand|alle|team|-)$/.test(n)) return '';
	const hit = users.find((u) => {
		const full = (u.name || '').toLowerCase();
		const first = full.split(/\s+/)[0];
		return first && (n === full || n === first || n.split(/[\s,/&]+/).includes(first));
	});
	return hit?.id ?? '';
}

// ---- Kontora-Protokoll in Abschnitte zerlegen ----
const FOOTER = /^((erstellt mit kontora|aus gesprächen werden ergebnisse)\b.*|\d{1,3})$/i;
const HEADINGS = {
	'AUF EINEN BLICK': 'summary',
	'ZUSAMMENFASSUNG': 'summary',
	'ACTION POINTS': 'actions',
	'AUFGABEN': 'actions',
	'TO-DOS': 'actions',
	'NÄCHSTE SCHRITTE': 'next',
	'NÄCHSTER TERMIN': 'meeting',
	'ENTSCHEIDUNGEN': 'decisions',
	'BESCHLÜSSE': 'decisions',
	'OFFENE PUNKTE': 'open',
	'OFFENE FRAGEN': 'open'
};

function blocksOf(lines) {
	const blocks = [];
	let cur = [];
	for (const l of lines) {
		if (!l.trim()) {
			if (cur.length) blocks.push(cur);
			cur = [];
		} else cur.push(l.trim());
	}
	if (cur.length) blocks.push(cur);
	return blocks;
}

// Seitenumbrüche: Block, der klein anfängt oder nur aus dem Zuständig/Klärung-Teil besteht, gehört zum vorigen
function mergeBroken(blocks, tailRe) {
	const out = [];
	for (const b of blocks) {
		const prev = out[out.length - 1];
		const startsLower = /^[a-zäöüß]/.test(b[0]);
		const onlyTail = tailRe && tailRe.test(b[0]);
		const prevOpen = prev && tailRe && !prev.some((l) => tailRe.test(l));
		if (prev && (startsLower || onlyTail || prevOpen)) prev.push(...b);
		else out.push([...b]);
	}
	return out;
}

function firstSentence(text, max = 140) {
	const s = text.replace(/\s+/g, ' ').trim();
	const m = /^(.{10,}?[.!?])\s/.exec(s + ' ');
	let t = m ? m[1] : s;
	if (t.length > max) t = t.slice(0, max - 1).replace(/\s+\S*$/, '') + ' …';
	return t.replace(/[.]$/, '');
}

function joinLines(lines) {
	// Silbentrennung am Zeilenende wieder zusammenführen
	return lines.reduce((acc, l) => (acc.endsWith('-') && /^[a-zäöü]/.test(l) ? acc.slice(0, -1) + l : acc ? acc + ' ' + l : l), '');
}

export function parseProtocol(text, users, today = new Date()) {
	const all = String(text ?? '').split('\n').map((l) => l.replace(/\s+$/, ''));
	const lines = all.filter((l) => !FOOTER.test(l.trim()));
	const meta = { title: '', date: '', participants: '', summary: '', next: '', decisions: [], items: [], format: 'allgemein' };
	meta.title = (lines.find((l) => l.trim()) ?? '').trim().slice(0, 300);

	const head = lines.slice(0, 6).join(' ');
	let m = /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(head);
	if (m) meta.date = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
	const pLine = lines.slice(0, 6).find((l) => /Teilnehm\w*:/i.test(l));
	if (pLine) meta.participants = pLine.replace(/^.*Teilnehm\w*:\s*/i, '').split('·')[0].trim();
	const base = meta.date ? new Date(meta.date + 'T12:00:00') : today;
	// Wenn das Meeting in der Vergangenheit liegt, dürfen Fristen nicht davor liegen
	const fallbackDue = iso(addDays(base < today ? today : base, 7));

	// Abschnitte sammeln
	const sections = {};
	let current = null;
	for (const l of lines) {
		const t = l.trim();
		const isHeading = t.length >= 3 && t.length <= 40 && t === t.toUpperCase() && /[A-ZÄÖÜ]{3}/.test(t);
		if (isHeading) {
			let key = HEADINGS[t.replace(/:$/, '')] ?? 'other';
			// Kontora wiederholt manche Abschnitte im ausführlichen Teil: nur der erste zählt
			if (key !== 'other' && sections[key]?.length) key = 'other';
			current = key;
			sections[key] = sections[key] ?? [];
			continue;
		}
		if (current) sections[current].push(l);
	}
	if (sections.actions || sections.open || sections.decisions) meta.format = 'kontora';

	if (sections.summary) meta.summary = blocksOf(sections.summary).map(joinLines).join('\n\n');
	if (sections.next?.length) meta.next = blocksOf(sections.next).map(joinLines).join('\n\n');

	const ownerRe = /^(zuständig|verantwortlich|klärung|wer)\b[^:]*:/i;
	const seen = new Set();
	const push = (item) => {
		const key = item.title.toLowerCase().replace(/[^a-zäöüß0-9]/g, '');
		if (!key || seen.has(key)) return;
		seen.add(key);
		const due = parseFrist(item.due_text, base);
		meta.items.push({
			type: item.type ?? 'task',
			include: true,
			title: item.title.slice(0, 200),
			description: item.description ?? '',
			person: item.person ?? '',
			assignee: matchPerson(item.person, users),
			due_text: item.due_text ?? '',
			due: due || fallbackDue,
			estimated: !due,
			reminder: 'vortag',
			source: item.source
		});
	};

	for (const b of mergeBroken(blocksOf(sections.actions ?? []), ownerRe)) {
		const idx = b.findIndex((l) => ownerRe.test(l));
		const body = idx >= 0 ? b.slice(0, idx) : b;
		const tail = idx >= 0 ? joinLines(b.slice(idx)) : '';
		const person = /:\s*([^·]+)/.exec(tail)?.[1]?.trim() ?? '';
		const frist = /frist:\s*(.+)$/i.exec(tail)?.[1]?.trim() ?? '';
		// Titel: erste Zeile, bei Umbruch mitten im Satz die nächste dazu
		let t = 1;
		while (t < body.length && /^[a-zäöüß]/.test(body[t]) && !/[.:!?]$/.test(body[t - 1])) t++;
		push({ title: joinLines(body.slice(0, t)), description: joinLines(body.slice(t)), person, due_text: frist, source: 'Action Point' });
	}

	for (const b of mergeBroken(blocksOf(sections.open ?? []), ownerRe)) {
		const idx = b.findIndex((l) => ownerRe.test(l));
		const body = joinLines(idx >= 0 ? b.slice(0, idx) : b);
		const tail = idx >= 0 ? joinLines(b.slice(idx)) : '';
		const person = /:\s*([^·]+)/.exec(tail)?.[1]?.trim() ?? '';
		const frist = /frist:\s*(.+)$/i.exec(tail)?.[1]?.trim() ?? '';
		const todo = /^zuständigkeit\/umsetzung klären:\s*(.+)$/i.exec(body);
		if (todo) push({ title: todo[1].trim(), description: '', person, due_text: frist, source: 'Umsetzung offen' });
		else push({ title: firstSentence(body), description: body, person, due_text: frist, source: 'Offener Punkt' });
	}

	// Nächster Termin wird als Termin-Vorschlag übernommen
	for (const b of blocksOf(sections.meeting ?? [])) {
		const line = joinLines(b);
		const [when, ...rest] = line.split(':');
		const title = rest.join(':').trim() || line;
		push({ type: 'event', title, description: '', person: '', due_text: rest.length ? when : '', source: 'Nächster Termin' });
	}

	for (const b of mergeBroken(blocksOf(sections.decisions ?? []), null)) {
		const all2 = joinLines(b);
		const [what, why] = all2.split(/\s*Begründung:\s*/i);
		if (what) meta.decisions.push({ text: what.trim(), reason: (why ?? '').trim() });
	}

	// Aufgaben ohne Person: im Fließtext nach einem Satz suchen, der die Person und die Aufgabe nennt
	const names = users.map((u) => ({ id: u.id, first: (u.name || '').split(/\s+/)[0] })).filter((u) => u.first.length > 1);
	const stems = (t) => new Set((t.toLowerCase().match(/[a-zäöüß]{5,}/g) ?? []).map((w) => w.slice(0, 5)));
	const prose = [...(sections.next ?? []), ...(sections.other ?? [])].filter(Boolean);
	const clauses = joinLines(prose).split(/[.;]\s+|,\s+(?:während|und|sowie)\s+/);
	for (const it of meta.items) {
		if (it.assignee || it.type !== 'task') continue;
		const want = stems(it.title);
		let best = null;
		for (const c of clauses) {
			const who = names.filter((n) => new RegExp(`\\b${n.first}\\b`, 'i').test(c));
			if (who.length !== 1) continue;
			const have = stems(c);
			const hits = [...want].filter((w) => have.has(w)).length;
			if (hits >= 2 && (!best || hits > best.hits)) best = { hits, id: who[0].id, first: who[0].first };
		}
		if (best) {
			it.assignee = best.id;
			it.person = best.first;
			it.guessed = true;
		}
	}

	// Fast gleiche Aufgaben erkennen und abwählen (Kontora nennt manches doppelt)
	for (let i = 0; i < meta.items.length; i++) {
		const a = stems(meta.items[i].title);
		for (let j = 0; j < i; j++) {
			const b = stems(meta.items[j].title);
			const common = [...a].filter((w) => b.has(w)).length;
			const small = Math.min(a.size, b.size);
			if (small >= 2 && common / small >= 0.66 && meta.items[j].include) {
				meta.items[i].include = false;
				meta.items[i].duplicateOf = meta.items[j].title;
				if (!meta.items[j].assignee && meta.items[i].assignee) meta.items[j].assignee = meta.items[i].assignee;
				break;
			}
		}
	}

	// Kein bekanntes Format: Zeilen suchen, die nach Aufgabe aussehen
	if (meta.format === 'allgemein') {
		const taskRe = /^\s*(?:[-•*▪︎–]\s*)?(?:\[\s?\]\s*)?(?:todo|to-do|aufgabe|ap|action)\s*[:\-]\s*(.+)$/i;
		const bulletRe = /^\s*(?:[-•*▪︎–]|\[\s?\])\s+(.+)$/;
		let inTasks = false;
		for (const l of lines) {
			const plain = l.trim();
			if (/^(aufgaben|to-?dos?|nächste schritte|action items?|maßnahmen)\b/i.test(plain)) {
				inTasks = true;
				continue;
			}
			if (inTasks && !plain) continue;
			if (inTasks && plain === plain.toUpperCase() && plain.length > 3 && /[A-ZÄÖÜ]/.test(plain)) inTasks = false;
			const hit = taskRe.exec(plain) ?? (inTasks ? bulletRe.exec(plain) ?? (plain ? [null, plain] : null) : null);
			if (!hit) continue;
			const textPart = hit[1];
			const person = users.map((u) => (u.name || '').split(/\s+/)[0]).find((n) => n && new RegExp(`\\b${n}\\b`, 'i').test(textPart)) ?? '';
			const frist = /(?:bis|frist|deadline|fällig)[:\s]+([^,;()]+)/i.exec(textPart)?.[1] ?? '';
			push({ title: textPart.replace(/\s*\((?:bis|frist)[^)]*\)/i, '').trim(), description: '', person, due_text: frist, source: 'Gefunden' });
		}
	}
	return meta;
}
