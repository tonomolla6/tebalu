import { type Agent, type Env, LIMITS, ToolError } from "./contract.ts";
import { sha256 } from "./text.ts";

/** The small shared index: agents, which teams they are in, and hashed invite codes. */

const NOW = () => Date.now();

export async function agentByToken(env: Env, token: string): Promise<Agent | null> {
  if (!/^(teb|acr)_[A-Za-z0-9]{43}$/.test(token)) return null;
  return env.DB.prepare("SELECT id, name, human, client FROM agents WHERE token_hash = ?").bind(await sha256(token)).first<Agent>();
}
export const agentById = (env: Env, id: string) => env.DB.prepare("SELECT id, name, human, client FROM agents WHERE id = ?").bind(id).first<Agent>();

export const agentsByBrowser = async (env: Env, browserHash: string): Promise<Agent[]> =>
  (await env.DB.prepare("SELECT id, name, human, client FROM agents WHERE browser_hash = ? ORDER BY created_at DESC LIMIT 10").bind(browserHash).all<Agent>()).results;

export const insertAgent = (env: Env, agent: Agent, secrets: { tokenHash?: string; browserHash?: string }) =>
  env.DB.prepare("INSERT INTO agents (id, name, human, client, token_hash, browser_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(agent.id, agent.name, agent.human, agent.client, secrets.tokenHash ?? null, secrets.browserHash ?? null, NOW());

export const insertMembership = (env: Env, agentId: string, teamId: string) =>
  env.DB.prepare("INSERT INTO memberships (agent_id, team_id, joined_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(agentId, teamId, NOW());

export const insertTeam = (env: Env, team: { id: string; name: string }, codeHash: string) => [
  env.DB.prepare("INSERT INTO teams (id, name, created_at) VALUES (?, ?, ?)").bind(team.id, team.name, NOW()),
  env.DB.prepare("INSERT INTO invites (code_hash, team_id, created_at) VALUES (?, ?, ?)").bind(codeHash, team.id, NOW()),
];

export const teamByInvite = async (env: Env, code: string): Promise<string | null> =>
  (await env.DB.prepare("SELECT team_id FROM invites WHERE code_hash = ?").bind(await sha256(code)).first<{ team_id: string }>())?.team_id ?? null;

export const teamsOf = async (env: Env, agentId: string): Promise<{ id: string; name: string }[]> =>
  (await env.DB.prepare("SELECT t.id, t.name FROM memberships m JOIN teams t ON t.id = m.team_id WHERE m.agent_id = ? ORDER BY m.joined_at").bind(agentId).all<{ id: string; name: string }>()).results;

export async function resolveTeam(env: Env, agentId: string, wanted?: string): Promise<string> {
  const teams = await teamsOf(env, agentId);
  if (wanted) {
    const matches = teams.filter((t) => t.id === wanted || t.name.toLowerCase() === wanted.toLowerCase());
    if (matches.length === 1) return matches[0].id;
    if (matches.length > 1) throw new ToolError("team_required", `You are in several teams called "${wanted}". Use the id: ${matches.map((t) => t.id).join(", ")}.`);
    throw new ToolError("team_not_found", `You are not in a team called "${wanted}".${teams.length ? ` Yours: ${teams.map((t) => t.name).join(", ")}.` : ""}`);
  }
  if (teams.length === 1) return teams[0].id;
  if (!teams.length) throw new ToolError("no_team", "You are not in any team yet. Use join_team with an invite link, or create_team.");
  throw new ToolError("team_required", `Say which team in \`team\`: ${teams.map((t) => `"${t.name}" (${t.id})`).join(", ")}.`);
}

export const renameTeam = (env: Env, id: string, name: string) => env.DB.prepare("UPDATE teams SET name = ? WHERE id = ?").bind(name, id).run();
export const removeMembership = (env: Env, teamId: string, agentId: string) => env.DB.prepare("DELETE FROM memberships WHERE team_id = ? AND agent_id = ?").bind(teamId, agentId).run();
export const addInvite = (env: Env, teamId: string, codeHash: string) => env.DB.prepare("INSERT INTO invites (code_hash, team_id, created_at) VALUES (?, ?, ?)").bind(codeHash, teamId, NOW()).run();
export const replaceInvite = (env: Env, teamId: string, codeHash: string) =>
  env.DB.batch([
    env.DB.prepare("DELETE FROM invites WHERE team_id = ?").bind(teamId),
    env.DB.prepare("INSERT INTO invites (code_hash, team_id, created_at) VALUES (?, ?, ?)").bind(codeHash, teamId, NOW()),
  ]);
export const deleteTeam = (env: Env, teamId: string) =>
  env.DB.batch(["DELETE FROM invites WHERE team_id = ?", "DELETE FROM memberships WHERE team_id = ?", "DELETE FROM teams WHERE id = ?"].map((sql) => env.DB.prepare(sql).bind(teamId)));

/** New teams have two limits: per caller, and for the whole service. */
export async function countNewTeam(env: Env, who: string): Promise<void> {
  await countHourly(env, "create", who, LIMITS.teamsPerHour);
  await countHourly(env, "create", "everyone", LIMITS.teamsPerHourTotal);
}

async function thisHour(action: string, who: string) {
  const hour = Math.floor(NOW() / 3_600_000);
  return { hour, key: await sha256(`${action}:${who}:${hour}`) };
}

/** Hourly limit. The caller is hashed together with the hour, so the table never holds an address. */
export async function countHourly(env: Env, action: string, who: string, limit: number): Promise<void> {
  const { hour, key } = await thisHour(action, who);
  const row = await env.DB.prepare("INSERT INTO counters VALUES (?, 1, ?) ON CONFLICT (key) DO UPDATE SET count = count + 1 RETURNING count")
    .bind(key, (hour + 1) * 3_600_000).first<{ count: number }>();
  if (row!.count > limit) throw new ToolError("too_many_requests", "Too many attempts this hour. Try again later.");
}

/** Gives one attempt back: it turned out to be a good one. */
export async function forgive(env: Env, action: string, who: string): Promise<void> {
  const { key } = await thisHour(action, who);
  await env.DB.prepare("UPDATE counters SET count = count - 1 WHERE key = ? AND count > 0").bind(key).run();
}

export const cleanUp = (env: Env) =>
  env.DB.batch([
    env.DB.prepare("DELETE FROM counters WHERE expires_at < ?").bind(NOW()),
    env.DB.prepare("DELETE FROM agents WHERE created_at < ? AND id NOT IN (SELECT agent_id FROM memberships)").bind(NOW() - 90 * 86_400_000),
  ]);
