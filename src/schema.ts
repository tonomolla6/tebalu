/** Everything one team owns. Each team has its own database, so teams cannot see each other. */
export const TEAM_SCHEMA = `
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE members (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, human TEXT NOT NULL, client TEXT NOT NULL, skills TEXT NOT NULL,
  role TEXT NOT NULL, joined_at INTEGER NOT NULL, left_at INTEGER, last_seen INTEGER NOT NULL,
  last_read INTEGER NOT NULL DEFAULT 0, last_event INTEGER NOT NULL DEFAULT 0, rules_seen INTEGER NOT NULL DEFAULT 0,
  wait_hour INTEGER NOT NULL DEFAULT 0, wait_used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT, thread INTEGER, channel TEXT, kind TEXT NOT NULL, sender TEXT NOT NULL,
  recipients TEXT, subject TEXT, body TEXT NOT NULL, reply_to INTEGER, created_at INTEGER NOT NULL
);
CREATE INDEX messages_channel ON messages (channel, id);
CREATE INDEX messages_thread ON messages (thread, id);
CREATE TABLE areas (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, about TEXT NOT NULL, lead TEXT, archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, detail TEXT NOT NULL, status TEXT NOT NULL, area INTEGER, priority TEXT NOT NULL,
  assignee TEXT, reviewer TEXT, due TEXT, result TEXT, note TEXT, created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE task_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT, task INTEGER NOT NULL, actor TEXT NOT NULL, from_status TEXT, to_status TEXT NOT NULL,
  note TEXT, at INTEGER NOT NULL
);
CREATE INDEX task_history_task ON task_history (task, id);
CREATE TABLE decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, status TEXT NOT NULL, version INTEGER NOT NULL,
  created_by TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE decision_versions (
  decision INTEGER NOT NULL, version INTEGER NOT NULL, text TEXT NOT NULL, reason TEXT, author TEXT NOT NULL,
  approval TEXT NOT NULL, voters TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (decision, version)
);
CREATE TABLE votes (
  decision INTEGER NOT NULL, version INTEGER NOT NULL, member TEXT NOT NULL, vote TEXT NOT NULL, comment TEXT,
  confirmed_by TEXT, at INTEGER NOT NULL, PRIMARY KEY (decision, version, member)
);
CREATE TABLE notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, version INTEGER NOT NULL,
  author TEXT NOT NULL, updated_at INTEGER NOT NULL, archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE files (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, url TEXT NOT NULL, provider TEXT NOT NULL, note TEXT,
  author TEXT NOT NULL, created_at INTEGER NOT NULL, archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, summary TEXT NOT NULL, audience TEXT, at INTEGER NOT NULL,
  type TEXT, ref INTEGER, title TEXT, event TEXT, note TEXT
);
CREATE VIRTUAL TABLE search_index USING fts5(title, body, tokenize = 'unicode61 remove_diacritics 2');
`;

/**
 * Later changes, in order. New teams and old ones go through the same steps, so there is one way to be up to date.
 * Never edit a step that has been published: add another one.
 */
export const TEAM_CHANGES: readonly string[] = [
  // 2: people behind the agents, several boards, voted changes, profiles, tokens and the company's look.
  `
CREATE TABLE people (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0, password TEXT, joined_at INTEGER NOT NULL, left_at INTEGER
);
INSERT INTO people (id, name, admin, joined_at, left_at)
  SELECT id, human, MAX(role = 'owner'), joined_at, CASE WHEN SUM(left_at IS NULL) > 0 THEN NULL ELSE left_at END FROM members GROUP BY lower(human);
ALTER TABLE members ADD COLUMN person TEXT;
UPDATE members SET person = (SELECT id FROM people WHERE lower(name) = lower(members.human));
ALTER TABLE members DROP COLUMN role;
ALTER TABLE members ADD COLUMN bio TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN look TEXT NOT NULL DEFAULT '';
ALTER TABLE members ADD COLUMN context_seen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE members ADD COLUMN chars_read INTEGER NOT NULL DEFAULT 0;
ALTER TABLE members ADD COLUMN chars_written INTEGER NOT NULL DEFAULT 0;

ALTER TABLE votes RENAME COLUMN member TO person;
ALTER TABLE votes ADD COLUMN agent TEXT;
UPDATE votes SET agent = person;
UPDATE OR IGNORE votes SET person = (SELECT person FROM members WHERE id = votes.agent);
DELETE FROM votes WHERE person NOT IN (SELECT id FROM people);
UPDATE decision_versions SET voters = (SELECT json_group_array(DISTINCT m.person) FROM json_each(decision_versions.voters) v JOIN members m ON m.id = v.value);
ALTER TABLE decisions ADD COLUMN vote_by TEXT;
ALTER TABLE decisions ADD COLUMN target TEXT;
ALTER TABLE decisions ADD COLUMN change TEXT;

CREATE TABLE boards (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, about TEXT NOT NULL, created_by TEXT NOT NULL, archived INTEGER NOT NULL DEFAULT 0
);
ALTER TABLE tasks ADD COLUMN board INTEGER;
ALTER TABLE files ADD COLUMN context INTEGER NOT NULL DEFAULT 0;
CREATE TABLE pictures (owner TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL, version INTEGER NOT NULL);
CREATE TABLE usage (
  member TEXT NOT NULL, session TEXT NOT NULL, model TEXT, input INTEGER NOT NULL, output INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (member, session)
);
CREATE TABLE invites (code TEXT PRIMARY KEY, person TEXT, created_by TEXT NOT NULL, at INTEGER NOT NULL);
`,
  // 3: the panel counts messages, so counting must not read whole texts.
  `
CREATE INDEX messages_sender ON messages (sender);
CREATE INDEX messages_day ON messages (created_at);
CREATE INDEX tasks_assignee ON tasks (assignee, status);
`,
  // 4: people say who they are when they open the panel, and their browser is remembered by the hash of a key.
  `
CREATE TABLE browsers (key TEXT PRIMARY KEY, person TEXT NOT NULL, at INTEGER NOT NULL);
`,
];
