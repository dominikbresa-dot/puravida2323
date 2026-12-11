import PocketBase from 'pocketbase';
import { demoPb } from '#lib/demo/pb.js';

// Demo-Modus (Build mit VITE_DEMO=1): alles läuft im Browser, ohne Server
export const DEMO = import.meta.env.VITE_DEMO === '1';

// Eine gemeinsame Verbindung zu PocketBase für die ganze App.
// Im Browser liegt die API immer auf derselben Adresse wie die Oberfläche.
export const pb = DEMO ? demoPb : new PocketBase(typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:8090');
pb.autoCancellation(false);

export const STATUS = [
	{ id: 'offen', label: 'Offen' },
	{ id: 'in_arbeit', label: 'In Arbeit' },
	{ id: 'erledigt', label: 'Erledigt' }
];

export function statusLabel(id) {
	return STATUS.find((s) => s.id === id)?.label ?? id;
}

export function displayName(user) {
	if (!user) return 'Niemand';
	return user.name || user.email?.split('@')[0] || 'Unbekannt';
}

export function initials(user) {
	const n = displayName(user);
	return n
		.split(/\s+/)
		.map((p) => p[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();
}
