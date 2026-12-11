/// <reference path="../pb_data/types.d.ts" />

// Etappe 4: Projekte (für den Zeitstrahl), Protokolle aus dem Wochencall, Erinnerungen an Aufgaben
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const team = "@request.auth.id != ''";
  const stamps = [
    { type: "autodate", name: "created", onCreate: true, onUpdate: false },
    { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
  ];

  const projects = new Collection({
    type: "base",
    name: "projects",
    listRule: team, viewRule: team, createRule: team, updateRule: team, deleteRule: team,
    fields: [
      { type: "text", name: "name", required: true, max: 200 },
      { type: "text", name: "description", max: 5000 },
      { type: "text", name: "color", max: 20 },
      { type: "date", name: "start" },
      { type: "date", name: "end" },
      { type: "select", name: "status", maxSelect: 1, values: ["geplant", "laufend", "pausiert", "fertig"] },
      { type: "relation", name: "lead", collectionId: users.id, maxSelect: 1 },
      { type: "relation", name: "created_by", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
  });
  app.save(projects);

  const protocols = new Collection({
    type: "base",
    name: "protocols",
    listRule: team, viewRule: team, createRule: team, updateRule: team, deleteRule: team,
    fields: [
      { type: "text", name: "title", required: true, max: 300 },
      { type: "date", name: "meeting_date" },
      { type: "text", name: "participants", max: 500 },
      { type: "file", name: "pdf", maxSelect: 1, maxSize: 52428800, protected: true, mimeTypes: ["application/pdf"] },
      { type: "text", name: "text", max: 300000 },
      { type: "text", name: "summary", max: 20000 },
      { type: "json", name: "items", maxSize: 2000000 },
      { type: "select", name: "status", maxSelect: 1, values: ["neu", "ausgewertet"] },
      { type: "relation", name: "project", collectionId: projects.id, maxSelect: 1 },
      { type: "number", name: "task_count", onlyInt: true },
      { type: "relation", name: "created_by", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
  });
  app.save(protocols);

  const tasks = app.findCollectionByNameOrId("tasks");
  tasks.fields.add(new RelationField({ name: "project", collectionId: projects.id, maxSelect: 1 }));
  tasks.fields.add(new SelectField({ name: "reminder", maxSelect: 1, values: ["keine", "am_tag", "vortag", "zwei_tage"] }));
  tasks.fields.add(new RelationField({ name: "protocol", collectionId: protocols.id, maxSelect: 1 }));
  app.save(tasks);

  const events = app.findCollectionByNameOrId("events");
  events.fields.add(new RelationField({ name: "project", collectionId: projects.id, maxSelect: 1 }));
  app.save(events);

  const activity = app.findCollectionByNameOrId("activity");
  const action = activity.fields.getByName("action");
  action.values = [...action.values, "protocol"];
  app.save(activity);
}, (app) => {
  for (const [col, f] of [["tasks", "project"], ["tasks", "reminder"], ["tasks", "protocol"], ["events", "project"]]) {
    const c = app.findCollectionByNameOrId(col);
    c.fields.removeByName(f);
    app.save(c);
  }
  app.delete(app.findCollectionByNameOrId("protocols"));
  app.delete(app.findCollectionByNameOrId("projects"));
});
