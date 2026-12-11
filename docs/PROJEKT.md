# SynerGrow Organisationstool: Projektbeschreibung

Stand: 11.12.2026 · Für: Sebastian · Von: Dominik

Unser eigenes Tool für Aufgaben, Kalender, Projekte, Dateien und Wochenprotokolle. Selbst gebaut, selbst gehostet auf einem eigenen Server in Deutschland (Hetzner), DSGVO konform. Kein fertiges Produkt wie Nextcloud oder Odoo.

**Klickbare Demo mit Beispieldaten:** https://claude.ai/artifact/RSsjeaWEWFyBwH9MVr1Qqc
**Code:** privates GitHub Repo `dominikbresa-dot/puravida2323` (aktueller Stand auf Branch `etappe-4`, Etappe 1 bis 3 auf `main`)

---

## 1. Ziel und Anforderungen

- Ein gemeinsames Werkzeug für Dominik und Sebastian, später auch Matze.
- Sehr einfach und selbsterklärend. Referenz für die Bedienbarkeit: Teamleader.
- **Keine Rechnungen**, keine Buchhaltung.
- Daten einpflegen, gemeinsamer Kalender, Aufgaben mit Erinnerungen.
- Starke Dateiablage: Fotos und Videos hochladen, besprechen, kommentieren, Änderungen markieren, an den Nächsten übergeben.
- Wöchentliches Call Protokoll (fertige PDF aus Kontora) hochladen. Daraus entstehen Aufgaben mit Person, Frist und Erinnerung.
- Zeitstrahl (Gantt artig) für Projekte, Aufgaben und Termine.
- Grafisch starkes Dashboard als Startseite.
- Daten bleiben in der EU, nur Teammitglieder haben Zugriff, keine freie Registrierung.

## 2. Funktionen je Bereich

| Bereich | Was es kann |
| --- | --- |
| **Start (Dashboard)** | Kennzahlen, meine Aufgaben, nächste Termine, Projekte im Zeitstrahl (kompakt), Dateien in Arbeit, Verlauf des Teams |
| **Aufgaben** | Anlegen, zuweisen, Fälligkeit, Status (offen, in Arbeit, erledigt), Projekt, Erinnerung. Listen und Board Ansicht, Filter |
| **Kalender** | Monat, Woche, Liste. Terminarten (Termin, Call, Extern, Abwesend), Teilnehmer, Projekt. Abo fürs Handy per iCal Link, inkl. Aufgaben mit Erinnerung |
| **Projekte** | Name, Farbe, Zeitraum, Status, Verantwortlicher. Zeitstrahl mit Projektbalken (Fortschritt), Aufgaben als Rauten, Termine, Heute Linie. Projektseite mit eigenen Aufgaben und Terminen |
| **Protokolle** | PDF hochladen, Text wird im Browser gelesen, Kontora Abschnitte erkannt (Action Points, Offene Punkte, Entscheidungen, Nächste Schritte, Nächster Termin). Prüfliste: Person, Datum, Erinnerung, Projekt je Punkt anpassen, dann mit einem Klick Aufgaben und Termin anlegen. Zusammenfassung als Notiz speichern |
| **Dateien** | Ordner, Upload mit Fortschritt (getestet bis 62 MB, Limit 4 GB), Vorschau für Foto, Video, Audio, PDF. Versionen (V1, V2 …), Kommentare mit Markierung im Foto und Zeitstempel im Video, Status (In Arbeit, Zur Prüfung, Freigegeben), Weitergabe an Person erzeugt automatisch eine Aufgabe |
| **Kontakte** | Name, Firma, Rolle, E-Mail, Telefon, Website, Tags (Kunde, Interessent, Partner, Dienstleister), Notizen |
| **Notizen** | Freie Notizen, anpinnbar |
| **Verlauf** | Wer hat wann was angelegt, geändert, erledigt (automatisch vom Server geschrieben) |

Alle Änderungen erscheinen live auf allen Geräten (Realtime), ohne Neuladen.

## 3. Technik (Stack)

| Teil | Werkzeug | Warum |
| --- | --- | --- |
| Backend | **PocketBase 0.40** (eine einzige Programmdatei) | Datenbank (SQLite), Logins, Rechte, Dateien, Realtime, API in einem. Wenig Wartung |
| Frontend | **SvelteKit 3 / Svelte 5** als Single Page App | Schnell, schlank. Wird zu statischen Dateien gebaut, die PocketBase direkt ausliefert |
| Kalender | FullCalendar 6 | Bewährte Kalenderansicht |
| PDF lesen | pdf.js | Protokoll Text wird im Browser gelesen, nichts geht an Dritte |
| KI (optional) | Mistral API (EU) | Nur für Protokolle, die nicht von Kontora kommen. Aktiv, sobald `MISTRAL_API_KEY` gesetzt ist |
| Zeitstrahl | selbst gebaut | Passt optisch, keine zusätzliche Bibliothek |
| Schriften | Inter + Space Grotesk, lokal eingebunden | Keine Anfragen an Google |
| Server (geplant) | Hetzner Cloud CX33 (8 GB), Docker + Caddy (HTTPS) | ca. 18 €/Monat inkl. Office Bearbeitung |

Design: Dunkelgrün `#12241D`, Mint `#3DD68C`. Alle Texte auf Deutsch, Touch Ziele mindestens 44 px.

**Wichtig:** Auf dem Server läuft nur **ein** Programm (PocketBase). Es liefert Oberfläche und Daten zusammen aus.

## 4. Datenmodell

Alle Tabellen (in PocketBase „Collections“) werden per Migration im Code angelegt, nie von Hand im Admin Bereich. Jede Tabelle hat zusätzlich `id`, `created`, `updated`. Lesen und Schreiben dürfen nur angemeldete Teammitglieder.

**users** (Teamkonten, legt nur der Admin an)
`email`, `name`, `avatar`, `ical_token` (geheim, für das Kalender Abo)

**tasks** (Aufgaben)
`title`, `description`, `status` (offen / in_arbeit / erledigt), `assignee` → users, `due`, `done_at`, `project` → projects, `reminder` (keine / am_tag / vortag / zwei_tage), `protocol` → protocols, `created_by` → users

**events** (Termine)
`title`, `start`, `end`, `all_day`, `kind` (termin / call / extern / abwesend), `location`, `description`, `attendees` → users (mehrere), `project` → projects, `created_by`

**projects** (Projekte)
`name`, `description`, `color`, `start`, `end`, `status` (geplant / laufend / pausiert / fertig), `lead` → users, `created_by`

**protocols** (Wochenprotokolle)
`title`, `meeting_date`, `participants`, `pdf` (geschützte Datei, max. 50 MB), `text` (ausgelesener Text), `summary`, `items` (erkannte Punkte als JSON), `status` (neu / ausgewertet), `project` → projects, `task_count`, `created_by`

**folders** (Ordner)
`name`, `parent` → folders (Unterordner), `created_by`

**files** (Dateien, die „Karteikarte“ einer Datei)
`name`, `folder` → folders, `status` (in_arbeit / zur_pruefung / freigegeben), `kind` (bild, video, pdf …), `size`, `latest` → file_versions, `version_count`, `open_comments`, `handoff_to` → users, `handoff_note`, `handoff_task` → tasks, `created_by`

**file_versions** (die eigentlichen Dateien, jede Version einzeln)
`file` → files, `blob` (geschützte Datei, max. 4 GB), `number`, `note`, `mime`, `size`, `uploaded_by` → users. Versionen werden nie überschrieben oder gelöscht.

**comments** (Kommentare zu Dateien)
`file` → files, `version` → file_versions, `body`, `x` / `y` (Markierung im Foto in Prozent), `time` (Zeitstempel im Video in Sekunden), `resolved`, `author` → users. Löschen darf nur der Verfasser.

**contacts** (Kontakte)
`name`, `company`, `role`, `email`, `phone`, `website`, `tags`, `owner` → users, `notes`, `created_by`

**notes** (Notizen)
`title`, `body`, `pinned`, `created_by`

**activity** (Verlauf, schreibt nur der Server)
`actor` → users, `action` (create / update / done / reopen / delete / protocol …), `target` (Bereich), `record_id`, `label`

## 5. Serverregeln (Hooks)

Kleine Regeln, die automatisch auf dem Server laufen:

- **Aufgaben:** `created_by` und Status werden gesetzt, `done_at` beim Abhaken.
- **Dateien:** Versionsnummer zählt hoch, neueste Version wird verknüpft, Kommentarzähler wird gepflegt. Weitergabe an eine Person erzeugt die Aufgabe „Datei ansehen: …“.
- **Protokolle:** `POST /api/protokoll/{id}/anlegen` legt alle bestätigten Punkte in einem Rutsch als Aufgaben (und Termine) an. `GET/POST /api/protokoll/ki` für die optionale Mistral Auswertung.
- **Kalender Abo:** `GET /api/ical-link` gibt den persönlichen Link, `GET /api/ical/{token}/synergrow.ics` liefert Termine und Aufgaben inkl. Erinnerungen (am Tag 8 Uhr, Vortag 9 Uhr, zwei Tage vorher 9 Uhr).
- **Verlauf:** jede Änderung wird protokolliert.

## 6. Ordnerstruktur im Repo

```
backend/
  pb_migrations/   Tabellen anlegen und ändern (eine Datei pro Etappe)
  pb_hooks/        Serverregeln (activity, tasks, files, protocols, ical)
  pb_public/       gebaute Oberfläche (wird erzeugt, nicht bearbeiten)
  pb_data/         alle Daten, gehört NIE ins Repo
frontend/
  src/app.css      Farben, Schriften, Grundlayout
  src/lib/         Bausteine: Dialoge, Zeitstrahl, Icons, Store (gemeinsamer Zustand + Realtime),
                   protocol.js (PDF lesen, Kontora erkennen), demo/ (Demo ohne Server)
  src/routes/      Seiten: Start, aufgaben, kalender, projekte, protokolle, dateien, kontakte, notizen, login
scripts/
  build-demo.sh    baut die klickbare Demo mit Beispieldaten
CLAUDE.md          Hinweise für die Arbeit mit Claude
README.md          Kurzanleitung zum lokalen Starten
```

## 7. Stand je Etappe

| Etappe | Inhalt | Stand |
| --- | --- | --- |
| 1 | Login, Aufgaben (Liste, Board), Startseite, Live Aktualisierung | fertig |
| 2 | Kalender + Handy Abo, Kontakte, Notizen, Verlauf, Dashboard | fertig |
| 3 | Dateiablage mit Versionen, Foto Markierung, Video Zeitstempel, Status, Weitergabe | fertig |
| 4 | Projekte mit Zeitstrahl, Protokoll PDF zu Aufgaben, Erinnerungen pro Aufgabe | fertig (Branch `etappe-4`) |
| Demo | Klickbare Version ohne Server mit Beispieldaten | online |
| 5 | Server online gehen | offen |
| 6 | Gemeinsames Bearbeiten von Office Dateien (ONLYOFFICE) | offen |

Alles bisher lokal getestet, inkl. echtem Kontora Protokoll (22 Punkte erkannt, 17 Aufgaben + 1 Termin angelegt).

## 8. Offene Server Themen

- **Hetzner Server** bestellen (CX33, ca. 18 €/Monat). Sebastian prüft die Kosten.
- **Object Storage** bei Hetzner für große Videos (ab ca. 6 €/Monat inkl. 1 TB).
- **Backups:** tägliche Sicherung von `pb_data` + Server Snapshots.
- **E-Mail Erinnerungen:** Absender Postfach (SMTP) festlegen.
- **ONLYOFFICE Docs** für gemeinsames Bearbeiten von Word, Excel, PowerPoint.
- **Mistral API Schlüssel** (optional, nur für Nicht Kontora Protokolle, unter 1 €/Monat).
- **Domain** festlegen (Domainwechsel mit Antares klären).

## 9. Offene Entscheidungen

- Name des Tools
- Domain / Adresse
- Wer bestellt und bezahlt den Server
- Absender Adresse für Erinnerungen
- Ab wann bekommt Matze Zugriff

## 10. Nächste Schritte

1. Sebastian schaut sich Demo und dieses Dokument an und gibt Feedback zur Struktur.
2. Entscheidung Domain, Name, Zahlung.
3. Server bestellen, dann Etappe 5 (Tool online, Backups, Mails).
4. Danach Etappe 6 (Office Dokumente gemeinsam bearbeiten).

## 11. Lokal starten (für Entwickler)

```bash
cd frontend && npm install && npm run build   # baut nach backend/pb_public
cd ../backend
./pocketbase superuser upsert admin@example.com EinLangesPasswort
./pocketbase serve                             # dann http://127.0.0.1:8090
```

Teamkonten legt der Admin unter http://127.0.0.1:8090/_/ in `users` an. Voraussetzung: Node.js 22.17+, PocketBase 0.40.
