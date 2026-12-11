/// <reference path="../pb_data/types.d.ts" />

// Beim Anlegen: Ersteller automatisch setzen
onRecordCreateRequest((e) => {
  if (e.auth) {
    e.record.set("created_by", e.auth.id);
  }
  if (!e.record.get("status")) {
    e.record.set("status", "offen");
  }
  e.next();
}, "tasks");

// Erledigt-Zeitpunkt pflegen
onRecordUpdateRequest((e) => {
  const status = e.record.get("status");
  if (status === "erledigt" && !e.record.get("done_at")) {
    e.record.set("done_at", new Date().toISOString());
  }
  if (status !== "erledigt") {
    e.record.set("done_at", "");
  }
  e.next();
}, "tasks");
