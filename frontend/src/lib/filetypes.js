// Hilfen für die Dateiablage: Status, Dateityp, Größe, Zeitangaben

export const FILE_STATUS = [
	{ id: 'in_arbeit', label: 'In Arbeit', bg: '#E6EEFB', ink: '#0B2548', dot: '#7FB3F5' },
	{ id: 'zur_pruefung', label: 'Zur Prüfung', bg: '#FBF0D9', ink: '#6B4A0B', dot: '#F2C46D' },
	{ id: 'freigegeben', label: 'Freigegeben', bg: '#E3EFE8', ink: '#1F6B52', dot: '#3DD68C' }
];
export const fileStatus = (id) => FILE_STATUS.find((s) => s.id === id) ?? FILE_STATUS[0];

export const KIND_ICON = { image: 'image', video: 'video', audio: 'play', pdf: 'doc', office: 'doc', other: 'file' };
export const KIND_LABEL = { image: 'Foto', video: 'Video', audio: 'Audio', pdf: 'PDF', office: 'Dokument', other: 'Datei' };

export function fileSize(bytes) {
	const b = Number(bytes) || 0;
	if (b < 1024) return `${b} B`;
	if (b < 1024 ** 2) return `${Math.round(b / 1024)} KB`;
	if (b < 1024 ** 3) return `${(b / 1024 ** 2).toFixed(1).replace('.', ',')} MB`;
	return `${(b / 1024 ** 3).toFixed(2).replace('.', ',')} GB`;
}

export function extension(name) {
	const m = /\.([a-z0-9]{1,5})$/i.exec(name ?? '');
	return m ? m[1].toUpperCase() : '';
}

// Sekunden als 1:05 oder 1:02:03
export function timecode(sec) {
	const s = Math.max(0, Math.floor(Number(sec) || 0));
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const r = String(s % 60).padStart(2, '0');
	return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}
