/// <reference path="../pb_data/types.d.ts" />

// ---- Ordner, Dateien, Kommentare: Ersteller setzen ----
onRecordCreateRequest((e) => {
  if (e.auth) e.record.set("created_by", e.auth.id);
  if (e.record.collection().name === "files" && !e.record.get("status")) e.record.set("status", "in_arbeit");
  e.next();
}, "folders", "files");

onRecordCreateRequest((e) => {
  if (e.auth) e.record.set("author", e.auth.id);
  e.next();
  try {
    const file = e.app.findRecordById("files", e.record.get("file"));
    const open = e.app.countRecords("comments", $dbx.hashExp({ file: file.id, resolved: false }));
    file.set("open_comments", open);
    e.app.save(file);
    require(`${__hooks}/activity.js`).log(e.app, e.auth, "comment", "files", file);
  } catch (err) { console.log("comment hook:", err); }
}, "comments");

onRecordUpdateRequest((e) => {
  e.next();
  try {
    const file = e.app.findRecordById("files", e.record.get("file"));
    file.set("open_comments", e.app.countRecords("comments", $dbx.hashExp({ file: file.id, resolved: false })));
    e.app.save(file);
  } catch (err) { console.log("comment update hook:", err); }
}, "comments");

// ---- Neue Version: Nummer, Typ, Größe setzen und Datei aktualisieren ----
onRecordCreateRequest((e) => {
  if (e.auth) e.record.set("uploaded_by", e.auth.id);
  const fileId = e.record.get("file");
  const count = e.app.countRecords("file_versions", $dbx.hashExp({ file: fileId }));
  e.record.set("number", count + 1);
  e.next();
  try {
    const file = e.app.findRecordById("files", fileId);
    const mime = String(e.record.get("mime") || "");
    let kind = "other";
    if (mime.indexOf("image/") === 0) kind = "image";
    else if (mime.indexOf("video/") === 0) kind = "video";
    else if (mime.indexOf("audio/") === 0) kind = "audio";
    else if (mime === "application/pdf") kind = "pdf";
    else if (/word|excel|spreadsheet|presentation|powerpoint|officedocument|opendocument/.test(mime)) kind = "office";
    file.set("latest", e.record.id);
    file.set("kind", kind);
    file.set("size", e.record.get("size"));
    file.set("version_count", count + 1);
    e.app.save(file);
    require(`${__hooks}/activity.js`).log(e.app, e.auth, "upload", "files", file);
  } catch (err) { console.log("version hook:", err); }
}, "file_versions");

// ---- Status und Weitergabe: bei Weitergabe eine Aufgabe für die Person anlegen ----
onRecordUpdateRequest((e) => {
  const before = e.record.original();
  const prevTo = before.get("handoff_to");
  const prevStatus = before.get("status");
  e.next();
  const lib = require(`${__hooks}/activity.js`);
  try {
    const to = e.record.get("handoff_to");
    if (to && to !== prevTo) {
      const tasks = e.app.findCollectionByNameOrId("tasks");
      const t = new Record(tasks);
      const due = new Date(Date.now() + 86400000).toISOString().slice(0, 10) + " 12:00:00.000Z";
      t.set("title", "Datei ansehen: " + e.record.get("name"));
      t.set("description", (e.record.get("handoff_note") || "") + "\n\nZur Datei: /dateien/" + e.record.id);
      t.set("status", "offen");
      t.set("assignee", to);
      t.set("created_by", e.auth ? e.auth.id : "");
      t.set("due", due);
      e.app.save(t);
      e.record.set("handoff_task", t.id);
      e.app.save(e.record);
      lib.log(e.app, e.auth, "handoff", "files", e.record);
    } else if (e.record.get("status") !== prevStatus) {
      lib.log(e.app, e.auth, "status", "files", e.record);
    }
  } catch (err) { console.log("handoff hook:", err); }
}, "files");
