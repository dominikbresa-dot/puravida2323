/// <reference path="../pb_data/types.d.ts" />

// Persönlicher Abo-Link für den Handy-Kalender (nur für die angemeldete Person sichtbar)
routerAdd("GET", "/api/ical-link", (e) => {
  const user = e.auth;
  let token = user.get("ical_token");
  if (!token || e.request.url.query().get("neu") === "1") {
    token = $security.randomString(40);
    user.set("ical_token", token);
    e.app.save(user);
  }
  return e.json(200, { path: "/api/ical/" + token + "/synergrow.ics" });
}, $apis.requireAuth("users"));

// Der eigentliche Kalender-Feed: Termine und fällige Aufgaben der letzten 60 und nächsten 365 Tage
routerAdd("GET", "/api/ical/{token}/synergrow.ics", (e) => {
  const token = e.request.pathValue("token");
  if (!token || token.length < 30) return e.string(404, "Nicht gefunden");
  let user;
  try {
    user = e.app.findFirstRecordByData("users", "ical_token", token);
  } catch (_) {
    return e.string(404, "Nicht gefunden");
  }

  const esc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const pad = (n) => (n < 10 ? "0" : "") + n;
  const toDate = (v) => new Date(String(v).replace(" ", "T"));
  const stamp = (d) => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z";
  const day = (d) => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate());
  const nextDay = (d) => new Date(d.getTime() + 86400000);
  const fold = (line) => {
    const out = [];
    while (line.length > 74) { out.push(line.slice(0, 74)); line = " " + line.slice(74); }
    out.push(line);
    return out.join("\r\n");
  };

  const now = new Date();
  const from = new Date(now.getTime() - 60 * 86400000).toISOString().replace("T", " ");
  const to = new Date(now.getTime() + 365 * 86400000).toISOString().replace("T", " ");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SynerGrow//Organisationstool//DE",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:SynerGrow", "X-WR-TIMEZONE:Europe/Berlin",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
  ];

  const events = e.app.findRecordsByFilter("events", "start >= {:from} && start <= {:to}", "start", 2000, 0, { from, to });
  for (const ev of events) {
    const start = toDate(ev.get("start"));
    const endRaw = ev.get("end");
    const allDay = ev.get("all_day");
    lines.push("BEGIN:VEVENT", "UID:" + ev.id + "@synergrow", "DTSTAMP:" + stamp(now));
    if (allDay) {
      const end = endRaw ? toDate(endRaw) : start;
      lines.push("DTSTART;VALUE=DATE:" + day(start), "DTEND;VALUE=DATE:" + day(nextDay(end)));
    } else {
      const end = endRaw ? toDate(endRaw) : new Date(start.getTime() + 3600000);
      lines.push("DTSTART:" + stamp(start), "DTEND:" + stamp(end));
    }
    lines.push(fold("SUMMARY:" + esc(ev.get("title"))));
    if (ev.get("location")) lines.push(fold("LOCATION:" + esc(ev.get("location"))));
    if (ev.get("description")) lines.push(fold("DESCRIPTION:" + esc(ev.get("description"))));
    lines.push("END:VEVENT");
  }

  // Eigene offene Aufgaben mit Fälligkeit als ganztägiger Eintrag mit Erinnerung
  // am_tag: 8 Uhr am Fälligkeitstag, vortag: 9 Uhr am Tag davor, zwei_tage: 9 Uhr zwei Tage vorher
  const triggers = { am_tag: "PT8H", vortag: "-PT15H", zwei_tage: "-P1DT15H" };
  const tasks = e.app.findRecordsByFilter("tasks", "assignee = {:me} && status != 'erledigt' && due != ''", "due", 1000, 0, { me: user.id });
  for (const t of tasks) {
    const due = toDate(t.get("due"));
    const rem = t.get("reminder") || "am_tag";
    const alarm = rem === "keine" ? [] : ["BEGIN:VALARM", "ACTION:DISPLAY", fold("DESCRIPTION:" + esc(t.get("title"))), "TRIGGER:" + (triggers[rem] || "PT8H"), "END:VALARM"];
    lines.push(
      "BEGIN:VEVENT", "UID:task-" + t.id + "@synergrow", "DTSTAMP:" + stamp(now),
      "DTSTART;VALUE=DATE:" + day(due), "DTEND;VALUE=DATE:" + day(nextDay(due)),
      fold("SUMMARY:" + esc("Aufgabe: " + t.get("title"))),
      ...alarm,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  e.response.header().set("Content-Type", "text/calendar; charset=utf-8");
  e.response.header().set("Cache-Control", "no-store");
  return e.string(200, lines.join("\r\n") + "\r\n");
});
