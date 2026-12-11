// Hilfsfunktionen für Datumsangaben auf Deutsch

function startOfDay(d) {
	const x = new Date(d);
	x.setHours(0, 0, 0, 0);
	return x;
}

export function parseDue(value) {
	if (!value) return null;
	// PocketBase speichert "2026-12-14 00:00:00.000Z"
	const d = new Date(value.replace(' ', 'T'));
	return isNaN(d) ? null : d;
}

export function daysFromToday(value) {
	const d = parseDue(value);
	if (!d) return null;
	return Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

export function dueLabel(value) {
	const diff = daysFromToday(value);
	if (diff === null) return '';
	if (diff === 0) return 'Heute';
	if (diff === 1) return 'Morgen';
	if (diff === -1) return 'Gestern';
	const d = parseDue(value);
	const dm = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;
	if (diff < 0) return `überfällig, ${dm}`;
	if (diff < 7) return `${WD[d.getDay()]} ${dm}`;
	return dm;
}

export function dueTone(value, done) {
	if (done) return 'done';
	const diff = daysFromToday(value);
	if (diff === null) return 'none';
	if (diff < 0) return 'late';
	if (diff === 0) return 'today';
	return 'later';
}

// Wert für <input type="date">
export function toInputDate(value) {
	const d = parseDue(value);
	if (!d) return '';
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Wert aus <input type="date"> für PocketBase (Mittag UTC, damit kein Tag verrutscht)
export function fromInputDate(value) {
	return value ? `${value} 12:00:00.000Z` : '';
}

export function todayLong() {
	return new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

// ---- Termine ----

// PocketBase-Wert -> Date
export function toDate(value) {
	return parseDue(value);
}

// Date -> PocketBase-Wert (UTC)
export function toPb(date) {
	return date.toISOString().replace('T', ' ');
}

// PocketBase-Wert -> Wert für <input type="datetime-local"> (lokale Zeit)
export function toInputDateTime(value) {
	const d = parseDue(value);
	if (!d) return '';
	const p = (n) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

// Wert aus <input type="datetime-local"> -> PocketBase-Wert
export function fromInputDateTime(value) {
	return value ? toPb(new Date(value)) : '';
}

// Ganztägig: nur das Datum zählt, gespeichert wird 12:00 UTC
export function allDayDate(value) {
	const d = parseDue(value);
	if (!d) return '';
	return d.toISOString().slice(0, 10);
}

export function timeLabel(value) {
	const d = parseDue(value);
	return d ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
}

export function shortDay(value) {
	const d = parseDue(value);
	return d ? { day: WD[d.getDay()], num: d.getDate() } : { day: '', num: '' };
}

export function relativeTime(value) {
	const d = parseDue(value);
	if (!d) return '';
	const min = Math.round((Date.now() - d.getTime()) / 60000);
	if (min < 1) return 'gerade eben';
	if (min < 60) return `vor ${min} Min.`;
	const h = Math.round(min / 60);
	if (h < 24) return `vor ${h} Std.`;
	const days = Math.round(h / 24);
	if (days === 1) return 'gestern';
	if (days < 7) return `vor ${days} Tagen`;
	return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
}
