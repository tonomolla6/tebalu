-- Which AI app each agent connects from, and which apps have really worked here. The guides show the second.
ALTER TABLE agents ADD COLUMN app_name TEXT NOT NULL DEFAULT '';
ALTER TABLE agents ADD COLUMN app_version TEXT NOT NULL DEFAULT '';
ALTER TABLE agents ADD COLUMN app_said TEXT NOT NULL DEFAULT '';
CREATE TABLE tested_apps (
  app TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL
);
