/// <reference path="../pb_data/types.d.ts" />

// Legt die Sammlung "tasks" (Aufgaben) an und schließt die freie Registrierung.
// Nur angemeldete Teammitglieder sehen und bearbeiten Aufgaben.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");

  // Konten legt nur der Admin an, keine offene Registrierung
  users.createRule = null;
  // Teammitglieder dürfen sich gegenseitig sehen (für "Zuständig")
  users.listRule = "@request.auth.id != ''";
  users.viewRule = "@request.auth.id != ''";
  app.save(users);

  const team = "@request.auth.id != ''";
  const tasks = new Collection({
    type: "base",
    name: "tasks",
    listRule: team,
    viewRule: team,
    createRule: team,
    updateRule: team,
    deleteRule: team,
    fields: [
      { type: "text", name: "title", required: true, max: 200 },
      { type: "text", name: "description", max: 5000 },
      { type: "select", name: "status", required: true, maxSelect: 1, values: ["offen", "in_arbeit", "erledigt"] },
      { type: "relation", name: "assignee", collectionId: users.id, maxSelect: 1, cascadeDelete: false },
      { type: "relation", name: "created_by", collectionId: users.id, maxSelect: 1, cascadeDelete: false },
      { type: "date", name: "due" },
      { type: "date", name: "done_at" },
      { type: "autodate", name: "created", onCreate: true, onUpdate: false },
      { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE INDEX idx_tasks_status ON tasks (status)",
      "CREATE INDEX idx_tasks_due ON tasks (due)",
    ],
  });
  app.save(tasks);
}, (app) => {
  const tasks = app.findCollectionByNameOrId("tasks");
  app.delete(tasks);
});
