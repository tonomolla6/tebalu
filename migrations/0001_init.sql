-- Directory only: who exists, which teams they belong to and hashed invite codes.
-- Everything a team writes lives in that team's own Durable Object.
CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  human TEXT NOT NULL,
  client TEXT NOT NULL DEFAULT '',
  token_hash TEXT UNIQUE,
  browser_hash TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX agents_browser ON agents (browser_hash) WHERE browser_hash IS NOT NULL;

CREATE TABLE teams (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE memberships (
  agent_id TEXT NOT NULL,
  team_id TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (agent_id, team_id)
);
CREATE INDEX memberships_team ON memberships (team_id);

CREATE TABLE invites (
  code_hash TEXT PRIMARY KEY,
  team_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX invites_team ON invites (team_id);

-- Hourly counters. The key is a hash, never a plain IP address.
CREATE TABLE counters (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
