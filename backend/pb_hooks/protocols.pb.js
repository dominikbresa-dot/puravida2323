/// <reference path="../pb_data/types.d.ts" />

// Neue Protokolle starten als "neu"
onRecordCreateRequest((e) => {
  if (!e.record.get("status")) e.record.set("status", "neu");
  e.next();
}, "protocols");

// Geprüfte Aufgaben aus einem Protokoll in einem Schritt anlegen.
// Erwartet: { items: [{ title, description, assignee, due, reminder }], project }
routerAdd("POST", "/api/protokoll/{id}/anlegen", (e) => {
  const id = e.request.pathValue("id");
  let protocol;
  try {
    protocol = e.app.findRecordById("protocols", id);
  } catch (_) {
    return e.json(404, { message: "Protokoll nicht gefunden" });
  }
  const body = new DynamicModel({ items: [], project: "" });
  e.bindBody(body);
  const items = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
  if (!items.length) return e.json(400, { message: "Keine Aufgaben ausgewählt" });

  const reminders = ["keine", "am_tag", "vortag", "zwei_tage"];
  const created = [];
  let events = 0;
  e.app.runInTransaction((txApp) => {
    const col = txApp.findCollectionByNameOrId("tasks");
    const evCol = txApp.findCollectionByNameOrId("events");
    for (const it of items) {
      const title = String(it.title || "").trim().slice(0, 200);
      if (!title) continue;
      // Termin-Vorschlag: ganztägiger Termin im Kalender
      if (it.type === "event") {
        if (!it.due) continue;
        const ev = new Record(evCol);
        const day = String(it.due).slice(0, 10) + " 12:00:00.000Z";
        ev.set("title", title);
        ev.set("start", day);
        ev.set("end", day);
        ev.set("all_day", true);
        ev.set("kind", "call");
        ev.set("description", String(it.description || "Aus Protokoll: " + protocol.get("title")).slice(0, 5000));
        ev.set("created_by", e.auth.id);
        if (body.project) ev.set("project", String(body.project));
        txApp.save(ev);
        events++;
        continue;
      }
      const t = new Record(col);
      t.set("title", title);
      t.set("description", String(it.description || "").slice(0, 5000));
      t.set("status", "offen");
      t.set("created_by", e.auth.id);
      t.set("protocol", protocol.id);
      if (it.assignee) t.set("assignee", String(it.assignee));
      if (it.due) t.set("due", String(it.due).slice(0, 10) + " 12:00:00.000Z");
      t.set("reminder", reminders.indexOf(it.reminder) >= 0 ? it.reminder : "am_tag");
      if (body.project) t.set("project", String(body.project));
      txApp.save(t);
      created.push(t.id);
    }
    protocol.set("status", "ausgewertet");
    protocol.set("task_count", (protocol.get("task_count") || 0) + created.length);
    if (body.project) protocol.set("project", String(body.project));
    txApp.save(protocol);
  });
  require(`${__hooks}/activity.js`).log(e.app, e.auth, "protocol", "protocols", protocol);
  return e.json(200, { created: created, events: events });
}, $apis.requireAuth("users"));

// KI-Auswertung (Mistral, EU). Nur aktiv, wenn auf dem Server MISTRAL_API_KEY gesetzt ist.
routerAdd("GET", "/api/protokoll/ki", (e) => {
  return e.json(200, { available: !!$os.getenv("MISTRAL_API_KEY") });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/protokoll/ki", (e) => {
  const key = $os.getenv("MISTRAL_API_KEY");
  if (!key) return e.json(501, { message: "KI ist noch nicht eingerichtet" });
  const body = new DynamicModel({ text: "", today: "", people: [] });
  e.bindBody(body);
  const text = String(body.text || "").slice(0, 60000);
  if (!text.trim()) return e.json(400, { message: "Kein Text" });

  const system =
    "Du liest Besprechungsprotokolle und ziehst daraus konkrete Aufgaben. Antworte nur mit JSON im Format " +
    '{"summary":"2 bis 4 Sätze","decisions":["..."],"tasks":[{"title":"kurz, mit Verb","description":"Kontext","person":"Vorname oder leer","due":"YYYY-MM-DD oder leer","due_text":"Frist wie im Text"}]}. ' +
    "Nur echte Aufgaben, keine Feststellungen. Personen nur aus dieser Liste: " + (body.people || []).join(", ") +
    ". Heute ist " + body.today + ". Relative Fristen in ein Datum umrechnen.";
  const res = $http.send({
    url: "https://api.mistral.ai/v1/chat/completions",
    method: "POST",
    timeout: 90,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({
      model: $os.getenv("MISTRAL_MODEL") || "mistral-small-latest",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: text }],
    }),
  });
  if (res.statusCode !== 200) return e.json(502, { message: "KI hat nicht geantwortet (" + res.statusCode + ")" });
  try {
    const content = res.json.choices[0].message.content;
    return e.json(200, JSON.parse(content));
  } catch (err) {
    return e.json(502, { message: "KI-Antwort war nicht lesbar" });
  }
}, $apis.requireAuth("users"));
