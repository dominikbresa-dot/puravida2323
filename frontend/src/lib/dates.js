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
