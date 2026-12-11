/// <reference path="../pb_data/types.d.ts" />

// Dateiablage: Ordner, Dateien, Versionen und Kommentare
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const tasks = app.findCollectionByNameOrId("tasks");
  const team = "@request.auth.id != ''";
  const stamps = [
    { type: "autodate", name: "created", onCreate: true, onUpdate: false },
    { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
  ];

  const folders = new Collection({
    type: "base",
    name: "folders",
    listRule: team, viewRule: team, createRule: team, updateRule: team, deleteRule: team,
    fields: [
      { type: "text", name: "name", required: true, max: 120 },
      { type: "relation", name: "created_by", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
  });
  app.save(folders);
  // Unterordner: Verweis auf sich selbst (geht erst nach dem ersten Speichern)
  folders.fields.add(new RelationField({ name: "parent", collectionId: folders.id, maxSelect: 1, cascadeDelete: true }));
  app.save(folders);

  const files = new Collection({
    type: "base",
    name: "files",
    listRule: team, viewRule: team, createRule: team, updateRule: team, deleteRule: team,
    fields: [
      { type: "text", name: "name", required: true, max: 250 },
      { type: "relation", name: "folder", collectionId: folders.id, maxSelect: 1, cascadeDelete: true },
      { type: "select", name: "status", maxSelect: 1, values: ["in_arbeit", "zur_pruefung", "freigegeben"] },
      { type: "relation", name: "handoff_to", collectionId: users.id, maxSelect: 1 },
      { type: "text", name: "handoff_note", max: 2000 },
      { type: "relation", name: "handoff_task", collectionId: tasks.id, maxSelect: 1 },
      // vom Server gepflegt: neueste Version
      { type: "text", name: "kind", max: 20 },
      { type: "number", name: "size" },
      { type: "number", name: "version_count" },
      { type: "number", name: "open_comments" },
      { type: "relation", name: "created_by", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_files_folder ON files (folder)"],
  });
  app.save(files);

  app.save(new Collection({
    type: "base",
    name: "file_versions",
    listRule: team, viewRule: team, createRule: team, updateRule: null, deleteRule: null,
    fields: [
      { type: "relation", name: "file", required: true, collectionId: files.id, maxSelect: 1, cascadeDelete: true },
      // geschützt: nur mit kurzlebigem Zugriffsschlüssel abrufbar, nie öffentlich
      { type: "file", name: "blob", required: true, maxSelect: 1, maxSize: 4294967296, protected: true,
        thumbs: ["480x320", "1200x0"] },
      { type: "number", name: "number" },
      { type: "text", name: "note", max: 500 },
      { type: "text", name: "mime", max: 120 },
      { type: "number", name: "size" },
      { type: "relation", name: "uploaded_by", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_versions_file ON file_versions (file)"],
  }));
  const versions = app.findCollectionByNameOrId("file_versions");

  files.fields.add(new RelationField({ name: "latest", collectionId: versions.id, maxSelect: 1 }));
  app.save(files);

  app.save(new Collection({
    type: "base",
    name: "comments",
    listRule: team, viewRule: team, createRule: team,
    updateRule: team, deleteRule: "author = @request.auth.id",
    fields: [
      { type: "relation", name: "file", required: true, collectionId: files.id, maxSelect: 1, cascadeDelete: true },
      { type: "relation", name: "version", collectionId: versions.id, maxSelect: 1, cascadeDelete: true },
      { type: "text", name: "body", required: true, max: 4000 },
      // Markierung auf einem Bild in Prozent (0 bis 100)
      { type: "number", name: "x" },
      { type: "number", name: "y" },
      // Zeitstempel in einem Video, in Sekunden
      { type: "number", name: "time" },
      { type: "bool", name: "resolved" },
      { type: "relation", name: "author", collectionId: users.id, maxSelect: 1 },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_comments_file ON comments (file)"],
  }));

  // Verlauf kennt die neuen Bereiche
  const activity = app.findCollectionByNameOrId("activity");
  const action = activity.fields.getByName("action");
  action.values = ["create", "update", "done", "reopen", "delete", "upload", "comment", "handoff", "status"];
  app.save(activity);
}, (app) => {
  for (const name of ["comments", "file_versions", "files", "folders"]) {
    try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) {}
  }
});
