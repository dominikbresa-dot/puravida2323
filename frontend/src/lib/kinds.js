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
