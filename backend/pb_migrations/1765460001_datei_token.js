/// <reference path="../pb_data/types.d.ts" />
// Zugangs-Token für geschützte Dateien länger gültig machen (6 Stunden),
// damit lange Videos beim Spulen nicht abbrechen.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fileToken.duration = 21600;
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fileToken.duration = 180;
  app.save(users);
});
