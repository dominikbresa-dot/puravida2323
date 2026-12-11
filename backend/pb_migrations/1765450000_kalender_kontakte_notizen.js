/// <reference path="../pb_data/types.d.ts" />

// Etappe 2: Termine, Kontakte, Notizen, Verlauf und der private Kalender-Abo-Schlüssel
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const team = "@request.auth.id != ''";
  const stamps = [
    { type: "autodate", name: "created", onCreate: true, onUpdate: false },
    { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
  ];

  // Geheimer Schlüssel für das Kalender-Abo, für andere unsichtbar
  users.fields.add(new TextField({ name: "ical_token", hidden: true, max: 100 }));
  app.save(users);

  app.save(new Collection({
    type: "base",
    name: "events",
    listRule: team, viewRule: team, createRule: team, updateRule: team, deleteRule: team,
    fields: [
      { type: "text", name: "title", required: true, max: 200 },
      { type: "date", name: "start", required: true },
      { type: "date", name: "end" },
      { type: "bool", name: "all_day" },
      { type: "select", name: "kind", maxSelect: 1, values: ["termin", "call", "extern", "abwesend"] },
      { type: "text", name: "location", max: 300 },
      { type: "text", name: "description", max: 5000 },
      { type: "relation", name: "attendees", collectionId: users.id, maxSelect: 20 },
      { type: "relation", name: "created_by", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_events_start ON events (start)"],
  }));

  app.save(new Collection({
    type: "base",
    name: "contacts",
    listRule: team, viewRule: team, createRule: team, updateRule: team, deleteRule: team,
    fields: [
      { type: "text", name: "name", required: true, max: 200 },
      { type: "text", name: "company", max: 200 },
      { type: "text", name: "role", max: 200 },
      { type: "email", name: "email" },
      { type: "text", name: "phone", max: 60 },
      { type: "url", name: "website" },
      { type: "select", name: "tags", maxSelect: 4, values: ["kunde", "interessent", "partner", "dienstleister"] },
      { type: "relation", name: "owner", collectionId: users.id, maxSelect: 1 },
      { type: "text", name: "notes", max: 10000 },
      { type: "relation", name: "created_by", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_contacts_name ON contacts (name)"],
  }));

  app.save(new Collection({
    type: "base",
    name: "notes",
    listRule: team, viewRule: team, createRule: team, updateRule: team, deleteRule: team,
    fields: [
      { type: "text", name: "title", required: true, max: 200 },
      { type: "text", name: "body", max: 20000 },
      { type: "bool", name: "pinned" },
      { type: "relation", name: "created_by", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
  }));

  // Verlauf: nur lesbar, geschrieben wird er ausschließlich vom Server
  app.save(new Collection({
    type: "base",
    name: "activity",
    listRule: team, viewRule: team, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { type: "relation", name: "actor", collectionId: users.id, maxSelect: 1 },
      { type: "select", name: "action", maxSelect: 1, values: ["create", "update", "done", "reopen", "delete"] },
      { type: "text", name: "target", max: 50 },
      { type: "text", name: "record_id", max: 50 },
      { type: "text", name: "label", max: 250 },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_activity_created ON activity (created)"],
  }));
}, (app) => {
  for (const name of ["activity", "notes", "contacts", "events"]) {
    app.delete(app.findCollectionByNameOrId(name));
  }
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("ical_token");
  app.save(users);
});
