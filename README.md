# SynerGrow Organisationstool

Unser eigenes Tool für Aufgaben, Kalender, Projekte, Dateien und Wochenprotokolle.
Läuft auf einem eigenen Server in Deutschland (Hetzner), Daten bleiben in der EU.

## Stand

**Etappe 1 (fertig):** Anmeldung, Aufgaben (anlegen, zuweisen, Fälligkeit, Status, abhaken),
Listen- und Board-Ansicht, Startseite mit Kennzahlen, Live-Aktualisierung zwischen allen Geräten.

Nächste Etappen: Kalender mit Handy-Abo, Kontakte, Notizen, Dashboard ausbauen, Server online,
E-Mail-Erinnerungen, Dateiablage, Wochenprotokoll zu Aufgaben, Zeitstrahl.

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
