// Beispieldaten für die Demo. Alle Daten sind relativ zu heute, damit die Demo immer aktuell aussieht.

export function seed() {
	const base = new Date();
	const stamp = (d) => d.toISOString().replace('T', ' ');
	const day = (n) => {
		const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + n, 12);
		const p = (x) => String(x).padStart(2, '0');
		return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} 12:00:00.000Z`;
	};
	const at = (n, h) => stamp(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n, h, 0, 0));
	const ago = (min) => stamp(new Date(Date.now() - min * 60000));
	let i = 0;
	const id = (p) => `${p}${String(++i).padStart(6, '0')}demo`;

	const D = { id: 'udominik000demo', collectionId: 'users', collectionName: 'users', name: 'Dominik', email: 'dominik@demo.de', verified: true, created: ago(9000), updated: ago(9000) };
	const S = { id: 'usebastian00demo', collectionId: 'users', collectionName: 'users', name: 'Sebastian', email: 'sebastian@demo.de', verified: true, created: ago(9000), updated: ago(9000) };
	const M = { id: 'umatze000000demo', collectionId: 'users', collectionName: 'users', name: 'Matze', email: 'matze@demo.de', verified: true, created: ago(9000), updated: ago(9000) };
	const rec = (col, data, created = ago(600)) => ({ id: id(col.slice(0, 2)), collectionId: col, collectionName: col, created, updated: created, ...data });

	const projects = [
		rec('projects', { name: 'Webseite Relaunch', color: '#3DD68C', start: day(-20), end: day(45), status: 'laufend', lead: D.id, created_by: D.id, description: 'Branchenübergreifend neu ausrichten, Bau bleibt als Beispiel. Fokus: Daten verlassen das Unternehmen nicht.' }),
		rec('projects', { name: 'Schulungsvideos', color: '#F2C46D', start: day(-5), end: day(80), status: 'laufend', lead: D.id, created_by: D.id, description: 'Themenblöcke à 10 Minuten, Avatare, Stimmen mit ElevenLabs.' }),
		rec('projects', { name: 'KI-Wissensdatenbank', color: '#7FB3F5', start: day(15), end: day(120), status: 'geplant', lead: S.id, created_by: S.id, description: 'Erste kundenspezifische Lösung mit Abfragefenster, lokal betrieben.' }),
		rec('projects', { name: 'Organisationstool', color: '#B7A6F0', start: day(-2), end: day(40), status: 'laufend', lead: D.id, created_by: D.id, description: 'Unser eigenes Tool auf dem Hetzner-Server.' })
	];
	const [PW, PS, PK, PO] = projects.map((p) => p.id);

	const task = (title, assignee, due, status, project = '', description = '') =>
		rec('tasks', { title, assignee, due: due === null ? '' : day(due), status, project, description, created_by: D.id, reminder: 'am_tag', done_at: status === 'erledigt' ? ago(1500) : '', protocol: '' });
	const tasks = [
		task('Hetzner-Kosten und Ausstattung prüfen', S.id, 0, 'offen', PO),
		task('Call LBN Datenschutzprüfung vorbereiten', D.id, 0, 'in_arbeit'),
		task('Webseitentexte lokale KI und DSGVO', '', 3, 'offen', PW),
		task('Ideen für Zusammenarbeitssystem sammeln', D.id, -1, 'erledigt', PO),
		task('Steffen für Austausch-Call kontaktieren', S.id, 30, 'offen', PW),
		task('Avatar-Proberunde Schulungsvideo', D.id, 5, 'offen', PS),
		task('Angebots-Handout entwerfen', S.id, 6, 'offen', PW),
		task('Startseite Texte final', D.id, 20, 'offen', PW),
		task('Bildsprache festlegen', D.id, -8, 'erledigt', PW),
		task('Skript Block 1: Was ist lokale KI?', D.id, 12, 'offen', PS),
		task('Stimme mit ElevenLabs testen', S.id, 25, 'offen', PS),
		task('Block 2: DSGVO in 10 Minuten', D.id, 50, 'offen', PS),
		task('Anforderungen sammeln', S.id, 30, 'offen', PK),
		task('Dateiablage testen', D.id, -1, 'erledigt', PO),
		task('Matze Zugang einrichten', D.id, 9, 'offen', PO)
	];

	const ev = (title, kind, n, h, allDay = false, location = '', project = '') =>
		rec('events', allDay
			? { title, kind, start: day(n), end: day(n + 1), all_day: true, location, attendees: [D.id, S.id], created_by: D.id, project, description: '' }
			: { title, kind, start: at(n, h), end: at(n, h + 1), all_day: false, location, attendees: [D.id, S.id], created_by: D.id, project, description: '' });
	const events = [
		ev('Wochencall', 'call', 1, 10, false, 'Video-Call'),
		ev('Wochencall', 'call', 8, 10, false, 'Video-Call'),
		ev('LBN: Datenschutz- und IT-Sicherheitsprüfung', 'extern', 5, 14, false, 'LBN, vor Ort'),
		ev('Strategie-Session Webseite', 'termin', 2, 15, false, '', PW),
		ev('Sebastian unterwegs', 'abwesend', 3, 0, true),
		ev('Dreh Avatar-Proberunde', 'termin', 14, 9, false, 'Studio', PS)
	];

	const contacts = [
		rec('contacts', { name: 'Steffen Beispiel', company: 'Steffen GmbH', role: 'Geschäftsführer', tags: ['interessent'], owner: S.id, email: 'kontakt@example.com', phone: '', website: '', notes: '', created_by: S.id }),
		rec('contacts', { name: 'Matze', company: 'Agentur Matze', role: 'Partner Vertrieb', tags: ['partner'], owner: D.id, email: 'kontakt@example.com', phone: '', website: '', notes: '', created_by: D.id }),
		rec('contacts', { name: 'LBN Kontakt', company: 'LBN', role: 'IT-Sicherheit', tags: ['dienstleister'], owner: '', email: 'kontakt@example.com', phone: '', website: '', notes: '', created_by: S.id })
	];

	const notes = [
		rec('notes', { title: 'Ideen Schulungsvideos', body: 'Themenblöcke à 10 Minuten\n1. Was ist lokale KI?\n2. DSGVO in 10 Minuten\n3. Wissensdatenbank im Alltag', pinned: true, created_by: D.id }),
		rec('notes', { title: 'Webseite: neue Positionierung', body: 'Branchenübergreifend, Bau als Beispiel. Fokus: Daten verlassen das Unternehmen nicht.', pinned: false, created_by: S.id })
	];

	// Dateien mit Beispielmedien
	const fVideos = rec('folders', { name: 'Kurs Videos', parent: '', created_by: D.id });
	const fFotos = rec('folders', { name: 'Fotos', parent: '', created_by: D.id });
	const files = [];
	const versions = [];
	const comments = [];
	const addFile = (name, folder, mime, size, blob, extra = {}, versionNotes = ['']) => {
		const f = rec('files', { name, folder, status: 'in_arbeit', handoff_to: '', handoff_note: '', handoff_task: '', kind: '', size, version_count: 0, open_comments: 0, created_by: D.id, latest: '', ...extra });
		versionNotes.forEach((note, n) => {
			const v = rec('file_versions', { file: f.id, blob: Array.isArray(blob) ? blob[n] : blob, mime, size, note, number: n + 1, uploaded_by: n ? S.id : D.id }, ago(500 - n * 100));
			versions.push(v);
			f.latest = v.id;
			f.version_count = n + 1;
		});
		f.kind = mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : mime === 'application/pdf' ? 'pdf' : 'other';
		files.push(f);
		return f;
	};
	const img = addFile('Titelbild_Kurs.jpg', fFotos.id, 'image/jpeg', 52000, ['demo/Titelbild_Kurs.jpg', 'demo/Titelbild_Kurs_v2.jpg'], { status: 'zur_pruefung', handoff_to: D.id, handoff_note: 'Farben angepasst, Logo größer. Passt es so?' }, ['Erste Fassung', 'Farben angepasst, Logo größer']);
	const vid = addFile('Trailer_Rohschnitt.mp4', fVideos.id, 'video/mp4', 410000, 'demo/Trailer_Rohschnitt.mp4');
	addFile('Konzept_Organisationstool.pdf', '', 'application/pdf', 380000, 'demo/Konzept.pdf', { status: 'freigegeben' });
	const com = (file, version, author, body, extra = {}, resolved = false) => comments.push(rec('comments', { file: file.id, version, author, body, x: 0, y: 0, time: 0, resolved, ...extra }, ago(300)));
	com(img, versions[0].id, D.id, 'Logo bitte etwas größer und mehr Abstand zum Rand.', { x: 20, y: 17 }, true);
	com(img, versions[0].id, D.id, 'Sonne wirkt zu gelb, eher ins Orange ziehen.', { x: 75, y: 27 }, true);
	com(img, versions[1].id, S.id, 'Farben angepasst, schau mal ob es so passt.');
	com(vid, versions[2].id, D.id, 'Hier den Schnitt etwas früher setzen.', { time: 2.4 });
	com(vid, versions[2].id, S.id, 'Musik am Ende leiser ausblenden.', { time: 5.1 });
	img.open_comments = 1;
	vid.open_comments = 2;

	const activity = [];
	const act = (actor, action, target, label, min) => activity.push({ id: id('ac'), collectionId: 'activity', collectionName: 'activity', actor, action, target, record_id: '', label, created: ago(min), updated: ago(min) });
	act(D.id, 'create', 'projects', 'Organisationstool', 900);
	act(D.id, 'upload', 'files', 'Titelbild_Kurs.jpg', 500);
	act(D.id, 'comment', 'files', 'Trailer_Rohschnitt.mp4', 320);
	act(S.id, 'upload', 'files', 'Titelbild_Kurs.jpg', 300);
	act(S.id, 'handoff', 'files', 'Titelbild_Kurs.jpg', 290);
	act(D.id, 'done', 'tasks', 'Dateiablage testen', 120);
	act(S.id, 'create', 'contacts', 'Steffen Beispiel', 60);

	return {
		auth: D,
		users: [D, S, M],
		tasks,
		events,
		contacts,
		notes,
		activity,
		folders: [fVideos, fFotos],
		files,
		file_versions: versions,
		comments,
		projects,
		protocols: []
	};
}
