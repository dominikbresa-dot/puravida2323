#!/bin/bash
# Baut die klickbare Demo (ohne Server) nach demo-build/.
# Beispielmedien liegen in scripts/demo-media/ und werden nach demo-build/demo/ kopiert.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
cp -r "$ROOT/frontend/." "$TMP/"
rm -rf "$TMP/node_modules" "$TMP/.svelte-kit"
ln -s "$ROOT/frontend/node_modules" "$TMP/node_modules"
# Im Hash-Modus sind Seitenoptionen nicht erlaubt
rm -f "$TMP/src/routes/+layout.js"
rm -rf "$ROOT/demo-build"
(cd "$TMP" && VITE_DEMO=1 DEMO_OUT="$ROOT/demo-build" npx vite build >/dev/null)
# Fallback-Seite nutzt absolute Pfade, für die Demo relativ machen
sed -i 's#"/app/#"./app/#g; s#href="/favicon#href="./favicon#' "$ROOT/demo-build/index.html"
sed -i 's#<title>SynerGrow</title>#<title>SynerGrow Demo</title><meta name="claude:search" content="Klickbare Demo eines selbst gebauten Organisationstools mit Aufgaben, Kalender, Kontakten, Notizen, Dateiablage mit Kommentaren, Projekt-Zeitstrahl und Protokoll-Auswertung. Dunkelgrüne Seitenleiste, helle Karten, mintgrüne Akzente. Ähnlich wie Teamleader oder Asana.">#' "$ROOT/demo-build/index.html"
mkdir -p "$ROOT/demo-build/demo"
cp "$ROOT/scripts/demo-media/"* "$ROOT/demo-build/demo/" 2>/dev/null || true
rm -rf "$TMP"
echo "Demo gebaut: $ROOT/demo-build"
