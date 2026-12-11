// Schreibt einen Eintrag in den Verlauf. Fehler beim Protokollieren brechen nie die eigentliche Aktion ab.
module.exports = {
  log: (app, auth, action, target, record) => {
    try {
      const col = app.findCollectionByNameOrId("activity");
      const r = new Record(col);
      r.set("actor", auth ? auth.id : "");
      r.set("action", action);
      r.set("target", target);
      r.set("record_id", record.id);
      r.set("label", String(record.get("title") || record.get("name") || "").slice(0, 250));
      app.save(r);
    } catch (err) {
      console.log("activity log failed:", err);
    }
  },
};
