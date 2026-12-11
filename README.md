# SynerGrow Organisationstool

Unser eigenes Tool für Aufgaben, Kalender, Projekte, Dateien und Wochenprotokolle.
Läuft auf einem eigenen Server in Deutschland (Hetzner), Daten bleiben in der EU.

## Stand

**Etappe 1 (fertig):** Anmeldung, Aufgaben (anlegen, zuweisen, Fälligkeit, Status, abhaken),
Listen- und Board-Ansicht, Startseite mit Kennzahlen, Live-Aktualisierung zwischen allen Geräten.

**Etappe 2 (fertig):** Kalender mit Handy-Abo (iCal), Kontakte, Notizen, Verlauf, Dashboard.

**Etappe 3 (fertig):** Dateiablage mit Ordnern, Upload mit Fortschritt, Vorschau für Fotos, Videos,
Audio und PDF, Versionen, Kommentare mit Markierung im Foto und Zeitstempel im Video,
Status (In Arbeit, Zur Prüfung, Freigegeben) und Weitergabe mit automatischer Aufgabe.
Dateien sind geschützt und nur angemeldet mit Token abrufbar.

**Etappe 4 (fertig):** Projekte mit Zeitstrahl (Projekte, Aufgaben, Termine auf einer Achse),
Protokoll-PDF hochladen, Aufgaben mit Person, Frist und Erinnerung erkennen, prüfen, anlegen.
Kontora-Protokolle werden fest erkannt (ohne KI, läuft im Browser). Für andere Formate gibt es eine
optionale KI-Auswertung über Mistral (EU), aktiv sobald auf dem Server `MISTRAL_API_KEY` gesetzt ist.
Erinnerungen pro Aufgabe (am Tag, Vortag, zwei Tage vorher) kommen über das Kalender-Abo aufs Handy.

Nächste Etappen: Server online (Hetzner, Object Storage, Backups, E-Mail-Erinnerungen),
gemeinsames Bearbeiten von Office-Dateien.

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `backend/` | PocketBase: Datenbank, Logins, Rechte. `pb_migrations/` legt die Tabellen an, `pb_hooks/` enthält kleine Regeln. |
| `frontend/` | Die Oberfläche (SvelteKit). Wird zu statischen Dateien gebaut, die PocketBase ausliefert. |

Es läuft also nur **ein** Programm auf dem Server: PocketBase liefert Oberfläche und Daten zusammen aus.

## Lokal ausprobieren (für Entwickler)

Voraussetzungen: Node.js 22.17 oder neuer, PocketBase 0.40 ([Download](https://pocketbase.io/docs/)).

```bash
# 1. Oberfläche bauen
cd frontend
npm install
npm run build          # schreibt nach backend/pb_public

# 2. PocketBase starten (Datei "pocketbase" liegt in backend/)
cd ../backend
./pocketbase superuser upsert admin@example.com EinLangesPasswort
./pocketbase serve
```

Dann http://127.0.0.1:8090 öffnen. Teamkonten legt der Admin unter http://127.0.0.1:8090/_/ in der Sammlung
`users` an (E-Mail, Passwort, Name). Eine freie Registrierung gibt es bewusst nicht.

Während der Entwicklung an der Oberfläche: PocketBase laufen lassen und in `frontend/` `npm run dev` starten.
Vite leitet die API automatisch an PocketBase weiter.

## Sicherheit

- Nur angemeldete Teammitglieder sehen Daten. Konten legt nur der Admin an.
- Schriften liegen im Projekt, es werden keine Google-Server angefragt.
- `backend/pb_data/` enthält alle Daten und gehört nie ins Repository.
