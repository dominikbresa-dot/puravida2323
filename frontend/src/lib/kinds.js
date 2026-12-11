// Terminarten mit Farben (passend zum Dashboard-Entwurf)
export const KINDS = [
	{ id: 'termin', label: 'Termin', bg: '#3DD68C', ink: '#0E2018' },
	{ id: 'call', label: 'Call', bg: '#7FB3F5', ink: '#0B2548' },
	{ id: 'extern', label: 'Extern', bg: '#F4A77A', ink: '#4A1A05' },
	{ id: 'abwesend', label: 'Abwesend', bg: '#F2C46D', ink: '#2A1E05' }
];

export function kind(id) {
	return KINDS.find((k) => k.id === id) ?? KINDS[0];
}

export const TAGS = [
	{ id: 'kunde', label: 'Kunde', bg: '#E3EFE8', ink: '#1F6B52' },
	{ id: 'interessent', label: 'Interessent', bg: '#E6EEFB', ink: '#0B2548' },
	{ id: 'partner', label: 'Partner', bg: '#EFEDFF', ink: '#2F1F7A' },
	{ id: 'dienstleister', label: 'Dienstleister', bg: '#F9EEDA', ink: '#5C3D00' }
];

export function tag(id) {
	return TAGS.find((t) => t.id === id);
}

// Erinnerungen an Aufgaben (kommen übers Kalender-Abo aufs Handy, später auch per E-Mail)
export const REMINDERS = [
	{ id: 'am_tag', label: 'Am Tag, 8 Uhr' },
	{ id: 'vortag', label: 'Am Vortag, 9 Uhr' },
	{ id: 'zwei_tage', label: 'Zwei Tage vorher' },
	{ id: 'keine', label: 'Keine' }
];

// Projekte: Farben und Status
export const PROJECT_COLORS = ['#3DD68C', '#7FB3F5', '#F2C46D', '#F4A77A', '#B7A6F0', '#E9A3C9', '#5FC4C0'];
export const PROJECT_STATUS = [
	{ id: 'geplant', label: 'Geplant' },
	{ id: 'laufend', label: 'Läuft' },
	{ id: 'pausiert', label: 'Pausiert' },
	{ id: 'fertig', label: 'Fertig' }
];
export const projectStatus = (id) => PROJECT_STATUS.find((s) => s.id === id) ?? PROJECT_STATUS[0];
