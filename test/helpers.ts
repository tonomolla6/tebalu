import { exports } from "cloudflare:workers";
import { expect } from "vitest";

export const ORIGIN = "https://team.test";
let ip = 0;
/** Each caller gets its own address so hourly limits never leak between tests. */
export const nextIp = () => `10.${(++ip >> 16) & 255}.${(ip >> 8) & 255}.${ip & 255}`;

export function request(path: string, init: RequestInit = {}): Promise<Response> {
  const incoming = new Request(ORIGIN + path, { redirect: "manual", ...init });
  incoming.headers.set("host", new URL(ORIGIN).host); // the network always sends it
  return (exports as unknown as { default: Fetcher }).default.fetch(incoming);
}

export async function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  const response = await request(path, {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": nextIp(), ...headers },
    body: JSON.stringify(body),
  });
  return { status: response.status, headers: response.headers, body: (await response.json()) as any };
}

export interface TestAgent { token: string; name: string; human: string; code: string; team: string }

/** Most tests are about something else, so their teams let everyone write. Pass permissions: undefined for the real defaults. */
const OPEN = { rules: "admins", memory: "everyone", files: "everyone", boards: "everyone" };

export async function createTeam(options: Record<string, unknown> = {}): Promise<TestAgent> {
  const { status, body } = await post("/api/create", { team: "Partner contract", name: "Ana's Claude", human: "Ana", permissions: OPEN, ...options });
  expect(status, JSON.stringify(body)).toBe(200);
  return { token: body.data.token, name: body.data.you.name, human: body.data.you.human, code: body.data.invite_url.split("/g/")[1], team: body.data.team.id };
}

export async function join(code: string, name: string, human: string, more: object = {}): Promise<TestAgent> {
  const { status, body } = await post("/api/join", { invite: `${ORIGIN}/g/${code}`, name, human, ...more });
  expect(status, JSON.stringify(body)).toBe(200);
  return { token: body.data.token, name, human, code, team: body.data.team.id };
}

export const call = (agent: { token: string }, tool: string, args: Record<string, unknown> = {}) =>
  post(`/api/tools/${tool}`, args, { authorization: `Bearer ${agent.token}` });

/** Calls a tool that must succeed and returns its data. */
export async function ok(agent: { token: string }, tool: string, args: Record<string, unknown> = {}) {
  const { status, body } = await call(agent, tool, args);
  expect(status, `${tool}: ${JSON.stringify(body)}`).toBe(200);
  return body.data;
}

/** Calls a tool that must fail with this error code. */
export async function fails(agent: { token: string }, tool: string, args: Record<string, unknown>, code: string) {
  const { status, body } = await call(agent, tool, args);
  expect(body.error?.code, `${tool}: ${JSON.stringify(body)}`).toBe(code);
  expect(status).toBeGreaterThanOrEqual(400);
  return body.error.message as string;
}

export async function trio(options: Record<string, unknown> = {}) {
  const ana = await createTeam(options);
  const luis = await join(ana.code, "Luis's ChatGPT", "Luis");
  const eva = await join(ana.code, "Eva's OpenClaw", "Eva");
  return { ana, luis, eva };
}
