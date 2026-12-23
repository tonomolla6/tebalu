import type { Env } from "./contract.ts";
import { identify } from "./guides/identify.ts";

/** Which apps work with Tebalu, learnt from the agents that really use it. Nobody has to keep a list. */

export interface AppInfo { name: string; version: string }
export type Tested = Record<string, { version: string; date: string }>;

const DAY = 86_400_000;
const short = (value: unknown, pattern: RegExp) => (typeof value === "string" && pattern.test(value) ? value : "");
const clean = (info: any): AppInfo | null => {
  const name = short(info?.name, /^[\w .,:/@()+-]{1,80}$/);
  return name ? { name, version: short(info?.version, /^\d[\w.+-]{0,29}$/) } : null;
};

/** Older clients say who they are once, when they connect. Current ones say it in every request. */
export async function appInfo(request: Request, limit: number): Promise<{ info: AppInfo | null; connecting: boolean }> {
  if (request.method !== "POST" || Number(request.headers.get("content-length") ?? 0) > limit) return { info: null, connecting: false };
  try {
    const body = (await request.clone().json()) as any;
    return { info: clean(body?.params?.clientInfo ?? body?.params?._meta?.["io.modelcontextprotocol/clientInfo"]), connecting: body?.method === "initialize" };
  } catch {
    return { info: null, connecting: false };
  }
}

/** Agents already counted by this instance, so that a busy team does not write on every call. */
const counted = new Map<string, string>();
export const forgetApp = (agentId: string) => counted.delete(agentId);

export async function rememberApp(env: Env, agentId: string, info: AppInfo): Promise<void> {
  await env.DB.prepare("UPDATE agents SET app_name = ?1, app_version = ?2 WHERE id = ?3 AND (app_name <> ?1 OR app_version <> ?2)").bind(info.name, info.version, agentId).run();
}
export async function sayApp(env: Env, agentId: string, app: string): Promise<void> {
  await env.DB.prepare("UPDATE agents SET app_said = ? WHERE id = ?").bind(app, agentId).run();
  forgetApp(agentId);
}

/** Called after a tool has worked over MCP: that is what "tested" means. */
export async function countApp(env: Env, agentId: string, info: AppInfo | null): Promise<void> {
  const now = info ? `${info.name} ${info.version}` : "";
  if (counted.has(agentId) && (!info || counted.get(agentId) === now)) return;
  if (info) await rememberApp(env, agentId, info);
  const agent = await env.DB.prepare("SELECT client, app_name, app_version, app_said, token_hash FROM agents WHERE id = ?").bind(agentId).first<{ client: string; app_name: string; app_version: string; app_said: string; token_hash: string | null }>();
  // An agent that signed in through a browser has the app's address in `client`; one with a token, whatever it said it was.
  const app = agent && identify({ client: agent.app_name, ...(agent.token_hash ? { said: agent.app_said || agent.client } : { host: agent.client, said: agent.app_said }) });
  if (!app) return;
  if (counted.size > 5000) counted.clear();
  counted.set(agentId, `${agent.app_name} ${agent.app_version}`);
  await env.DB.prepare("INSERT INTO tested_apps VALUES (?1, ?2, ?3, ?3) ON CONFLICT (app) DO UPDATE SET version = CASE WHEN excluded.version = '' THEN version ELSE excluded.version END, last_at = excluded.last_at WHERE excluded.last_at - last_at > ?4 OR (excluded.version <> '' AND excluded.version <> version)")
    .bind(app, agent.app_version, Date.now(), DAY).run();
  cached = null;
}

let cached: { at: number; apps: Tested } | null = null;
export async function testedApps(env: Env): Promise<Tested> {
  if (cached && Date.now() - cached.at < 60_000) return cached.apps;
  const { results } = await env.DB.prepare("SELECT app, version, last_at FROM tested_apps ORDER BY last_at DESC").all<{ app: string; version: string; last_at: number }>();
  const apps = Object.fromEntries(results.map((r) => [r.app, { version: r.version, date: new Date(r.last_at).toISOString().slice(0, 10) }]));
  cached = { at: Date.now(), apps };
  return apps;
}
