/// <reference path="../pb_data/types.d.ts" />

// Verlauf: wer hat was wann angelegt, geändert, erledigt oder gelöscht

onRecordCreateRequest((e) => {
  e.next();
  require(`${__hooks}/activity.js`).log(e.app, e.auth, "create", e.record.collection().name, e.record);
}, "tasks", "events", "contacts", "notes", "folders", "files", "projects", "protocols");

onRecordUpdateRequest((e) => {
  const before = e.record.original().get("status");
  e.next();
  let action = "update";
  if (e.record.collection().name === "tasks") {
    const now = e.record.get("status");
    if (now !== before && now === "erledigt") action = "done";
    else if (now !== before && before === "erledigt") action = "reopen";
  }
  require(`${__hooks}/activity.js`).log(e.app, e.auth, action, e.record.collection().name, e.record);
}, "tasks", "events", "contacts", "notes", "projects");

onRecordDeleteRequest((e) => {
  e.next();
  require(`${__hooks}/activity.js`).log(e.app, e.auth, "delete", e.record.collection().name, e.record);
}, "tasks", "events", "contacts", "notes", "folders", "files", "projects", "protocols");

// Ersteller automatisch setzen
onRecordCreateRequest((e) => {
  if (e.auth) e.record.set("created_by", e.auth.id);
  e.next();
}, "events", "contacts", "notes", "projects", "protocols");
