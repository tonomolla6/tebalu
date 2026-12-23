import { z } from "zod";
import { testedApps } from "./apps.ts";
import * as directory from "./directory.ts";
import { LIMITS, ToolError, type Agent, type Env, type Result } from "./contract.ts";
import { CLIENTS, guideIndexMarkdown, guideMarkdown, guidesPath, nameOf, provenText, words } from "./guides/index.ts";
import { joinGuide, startGuide } from "./kit/index.ts";
import { authorize } from "./oauth.ts";
import { messagePage, panelPage, startPage } from "./pages.ts";
import { caller, findSecret, pickLanguage, randomCode, sha256 } from "./text.ts";
import { describeIssue, name, TOOL_NAMES, TOOLS } from "./tools/definitions.ts";
import { asResult, createTeam, joinTeam, runTool, unwrap } from "./tools/run.ts";

export const PAGE_POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const PRIVATE = { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow, noarchive", "referrer-policy": "no-referrer" };

const STATUS: Record<string, number> = {
  unauthorized: 401, wrong_origin: 403, enter_first: 403, admin_only: 403, not_your_board: 403, not_your_password: 403, password_required: 403, wrong_password: 403, author_only: 403, not_your_task: 403, not_a_voter: 403, invite_not_found: 404, team_not_found: 404, member_not_found: 404,
  area_not_found: 404, message_not_found: 404, task_not_found: 404, decision_not_found: 404, note_not_found: 404, file_not_found: 404, unknown_tool: 404, person_not_found: 404, board_not_found: 404,
  name_taken: 409, area_exists: 409, board_exists: 409, already_voting: 409, last_admin: 409, version_changed: 409, already_closed: 409, team_full: 409, limit_reached: 409, too_long: 413, request_too_large: 413,
  too_many_requests: 429, wait_budget_used: 429,
};

function reply(result: Result): Response {
  const status = result.ok ? 200 : (STATUS[result.error.code] ?? 400);
  return Response.json(result, { status, headers: { ...PRIVATE, ...(status === 401 ? { "www-authenticate": "Bearer" } : {}) } });
}
const page = (body: string, status = 200, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": PAGE_POLICY, vary: "accept, accept-language", ...headers } });
const markdown = (body: string, headers: Record<string, string> = {}) =>
  new Response(body, { headers: { "content-type": "text/markdown; charset=utf-8", vary: "accept, accept-language", ...headers } });

/** Browsers ask for HTML. Agents ask for markdown, for anything, or for nothing in particular. */
function wantsHtml(request: Request): boolean {
  const accept = request.headers.get("accept") ?? "";
  return accept.includes("text/html") && !accept.includes("text/markdown");
}
function language(request: Request, url: URL) {
  const chosen = url.searchParams.get("lang");
  return chosen === "es" || chosen === "en" ? chosen : pickLanguage(request.headers.get("accept-language"));
}

async function readJson(request: Request): Promise<unknown> {
  const tooLarge = () => new ToolError("request_too_large", `Requests are limited to ${LIMITS.requestBytes / 1024} KB.`);
  if (Number(request.headers.get("content-length") ?? 0) > LIMITS.requestBytes) throw tooLarge();
  const body = await request.arrayBuffer();
  if (body.byteLength > LIMITS.requestBytes) throw tooLarge();
  if (!body.byteLength) return {};
  try {
    return JSON.parse(new TextDecoder().decode(body));
  } catch {
    throw new ToolError("invalid_input", "The body must be valid JSON.");
  }
}

const person = {
  name,
  human: name,
  client: z.string().trim().max(LIMITS.nameLength).default(""),
};
const CREATE = z.object({ ...person, team: TOOLS.create_team.input.shape.name, approval: TOOLS.create_team.input.shape.approval, language: TOOLS.create_team.input.shape.language, files_folder_url: TOOLS.create_team.input.shape.files_folder_url, votes: TOOLS.create_team.input.shape.votes, permissions: TOOLS.create_team.input.shape.permissions, password: TOOLS.create_team.input.shape.password });
const JOIN = z.object({ ...person, invite: TOOLS.join_team.input.shape.invite, skills: TOOLS.join_team.input.shape.skills, password: TOOLS.join_team.input.shape.password, new_person: TOOLS.join_team.input.shape.new_person });

function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ToolError("invalid_input", describeIssue(parsed.error));
  if (Object.entries(parsed.data as object).some(([key, value]) => key !== "password" && typeof value === "string" && findSecret(value))) throw new ToolError("looks_like_secret", "Do not put keys or passwords in names.");
  return parsed.data;
}

/** An agent with a terminal needs no browser: it gets its own token here, once. */
async function signUp(request: Request, env: Env, action: "create" | "join") {
  const input = await readJson(request);
  const who = caller(request);
  const token = `teb_${randomCode(43)}`;
  const agentFor = async (data: { name: string; human: string; client: string }) => {
    const agent: Agent = { id: crypto.randomUUID(), name: data.name, human: data.human, client: data.client };
    return { agent, insert: [directory.insertAgent(env, agent, { tokenHash: await sha256(token) })] };
  };
  if (action === "create") {
    const data = parse(CREATE, input);
    await directory.countNewTeam(env, who);
    const { agent, insert } = await agentFor(data);
    return { token, ...(await createTeam(env, agent, { ...data, name: data.team }, insert)) };
  }
  const data = parse(JOIN, input);
  await directory.countHourly(env, "join", who, LIMITS.joinsPerHour);
  const { agent, insert } = await agentFor(data);
  return { token, ...(await joinTeam(env, agent, data.invite, data, insert)) };
}

async function api(request: Request, env: Env, path: string): Promise<Response> {
  if (path === "/api/tools" && request.method === "GET") {
    const tools = TOOL_NAMES.map((name) => ({ name, description: TOOLS[name].description, input: z.toJSONSchema(TOOLS[name].input, { io: "input" }) }));
    return Response.json({ ok: true, data: { how: "POST /api/tools/<name> with a JSON body and the header Authorization: Bearer <token>", tools } }, { headers: { "cache-control": "public, max-age=300" } });
  }
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  if (path === "/api/create") return reply(await asResult(() => signUp(request, env, "create")));
  if (path === "/api/join") return reply(await asResult(() => signUp(request, env, "join")));
  const tool = /^\/api\/tools\/([a-z_]+)$/.exec(path)?.[1];
  if (!tool) return reply({ ok: false, error: { code: "unknown_tool", message: "See GET /api/tools for the list." } });
  const token = /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  const agent = token ? await directory.agentByToken(env, token) : null;
  if (!agent) return reply({ ok: false, error: { code: "unauthorized", message: "Send the token you received when you joined: Authorization: Bearer teb_…" } });
  const args = await asResult(() => readJson(request));
  return reply(args.ok ? await runTool(env, agent.id, tool, args.data) : args);
}

const { id, version, vote, comment } = TOOLS.respond_decision.input.shape;
const VOTE = z.object({ id, version, vote, comment });
const ENTER = z.object({ person: name, password: z.string().trim().max(100).optional() });

/** The browser keeps who is using it in a cookie that scripts cannot read and that only travels to this team. */
const keyIn = (request: Request) => /(?:^|;\s*)tebalu=([A-Za-z0-9]{43})(?:;|$)/.exec(request.headers.get("cookie") ?? "")?.[1];
const keep = (code: string, key: string, days: number) => `tebalu=${key}; Path=/g/${code}; Max-Age=${days * 86_400}; HttpOnly; Secure; SameSite=Strict`;

/** All a person can do in the panel: say who they are, vote and leave. Other websites cannot send it for them. */
async function fromPanel(request: Request, env: Env, code: string, action: "enter" | "vote" | "leave"): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST", ...PRIVATE } });
  let cookie = "";
  const response = reply(await asResult(async () => {
    if (request.headers.get("origin") !== env.PUBLIC_URL) throw new ToolError("wrong_origin", "This only works from the team's panel. Agents vote with respond_decision.");
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new ToolError("invalid_input", "The body must be valid JSON.");
    const input = await readJson(request);
    const who = action === "enter" ? parse(ENTER, input) : null, ballot = action === "vote" ? parse(VOTE, input) : null;
    await directory.countHourly(env, ballot ? "vote" : "enter", caller(request), ballot ? LIMITS.votesPerHour : LIMITS.entriesPerHour);
    const teamId = await directory.teamByInvite(env, code);
    if (!teamId) throw new ToolError("invite_not_found", "This invite link does not work. Ask your team for the current one.");
    const room = env.TEAMS.get(env.TEAMS.idFromName(teamId)), key = keyIn(request);
    if (ballot) return unwrap(await room.vote(key, ballot));
    const entered = who && unwrap(await room.enter(who.person, who.password));
    if (key) await room.exit(key); // whoever was here before has left
    cookie = entered ? keep(code, entered.key, LIMITS.browserDays) : keep(code, "", 0);
    return entered ? { person: entered.person } : { left: true };
  }));
  if (cookie) response.headers.set("set-cookie", cookie);
  return response;
}

/** The invite link. People get the panel and agents get instructions. */
async function teamPages(request: Request, env: Env, url: URL, code: string, rest: string): Promise<Response> {
  if (rest === "/enter" || rest === "/vote" || rest === "/leave") return fromPanel(request, env, code, rest.slice(1) as "enter" | "vote" | "leave");
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD", ...PRIVATE } });
  const lang = language(request, url);
  const limited = !(await env.VIEW_LIMITER.limit({ key: caller(request) })).success;
  if (limited) return new Response("Too many requests", { status: 429, headers: { "retry-after": "60", ...PRIVATE } });
  const teamId = await directory.teamByInvite(env, code);
  if (!teamId) return wantsHtml(request) ? page(messagePage(lang, "missing"), 404, PRIVATE) : reply({ ok: false, error: { code: "invite_not_found", message: "This invite link does not work. Ask your team for the current one." } });
  const room = env.TEAMS.get(env.TEAMS.idFromName(teamId));
  if (rest === "/live") {
    if (request.headers.get("upgrade") !== "websocket") return new Response(null, { status: 426, headers: PRIVATE });
    const origin = request.headers.get("origin");
    if (origin && origin !== env.PUBLIC_URL) return new Response(null, { status: 403, headers: PRIVATE });
    return room.fetch(request);
  }
  if (rest === "/data") {
    const before = Number(url.searchParams.get("before"));
    const data = await room.snapshot(Number.isSafeInteger(before) && before > 0 ? before : undefined, keyIn(request));
    return data ? Response.json(data, { headers: PRIVATE }) : new Response(null, { status: 404, headers: PRIVATE });
  }
  const image = /^\/(?:picture\/(\d+)|(logo))$/.exec(rest);
  if (image) {
    const picture = await room.picture(image[2] ? "logo" : Number(image[1]));
    if (!picture) return new Response(null, { status: 404, headers: PRIVATE });
    // The address changes with each new picture, so the browser may keep it. Nothing inside it can run.
    return new Response(picture.data, { headers: { ...PRIVATE, "cache-control": "private, max-age=31536000, immutable", "content-type": picture.type, "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
  }
  if (rest === "/brand.css") {
    const css = await room.styles();
    return css ? new Response(css, { headers: { ...PRIVATE, "content-type": "text/css; charset=utf-8" } }) : new Response(null, { status: 404, headers: PRIVATE });
  }
  if (rest === "" && wantsHtml(request)) return page(panelPage(lang, env.PUBLIC_URL, code), 200, PRIVATE);
  const team = await room.welcome(await sha256(code));
  return markdown(joinGuide(url.searchParams.has("lang") ? lang : team.language, env.PUBLIC_URL, code, team), PRIVATE);
}

const LANDING: Record<string, string> = { "/es": "/es.html", "/en": "/en.html", "/es/privacidad": "/es-privacy.html", "/en/privacy": "/en-privacy.html" };

async function asset(request: Request, env: Env, path: string, headers: Record<string, string>): Promise<Response | null> {
  // Pages change with the database, so the browser must not be told that its old copy is still good.
  const found = await env.ASSETS.fetch(new Request(new URL(path, request.url), { method: "GET", headers: path.endsWith(".html") ? {} : request.headers }));
  if (found.status === 404) return null;
  const response = new Response(found.body, found);
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

/** The pages are built once; which apps have already worked is filled in from the database. */
async function withTested(response: Response, lang: "es" | "en", env: Env): Promise<Response> {
  const tested = await testedApps(env);
  const seen = (element: Element, name: string) => (element.getAttribute(name) ?? "").split(" ").map((id) => tested[id]).find(Boolean);
  const proven = CLIENTS.filter((c) => tested[c.id]);
  response.headers.delete("etag");
  return new HTMLRewriter()
    .on("[data-tested]", { element(e) {
      const app = seen(e, "data-tested");
      if (!app) return;
      e.removeAttribute("hidden");
      if (e.hasAttribute("data-long")) e.setInnerContent(provenText(lang, app));
    } })
    .on("[data-untested]", { element(e) { if (seen(e, "data-untested")) e.setAttribute("hidden", ""); } })
    .on("[data-proven]", { element(e) { if (proven.length) e.removeAttribute("hidden"); } })
    .on("[data-proven] ul", { element(e) { for (const c of proven) e.append(`<li><a href="${guidesPath(lang)}/${c.id}">${nameOf(c, lang)}</a></li>`, { html: true }); } })
    .transform(response);
}

/** Install guides: a page for people, the same content as text for the agent that is helping them. */
async function guidePages(request: Request, env: Env, path: string): Promise<Response> {
  const lang = path.startsWith("/es") ? "es" : "en";
  const id = path.slice(guidesPath(lang).length + 1).replace(/\.md$/, "");
  const index = path.replace(/\.md$/, "") === guidesPath(lang);
  if (wantsHtml(request) && !path.endsWith(".md")) {
    const found = await asset(request, env, index ? `/guides/${lang}.html` : `/guides/${lang}/${id}.html`, { "content-security-policy": PAGE_POLICY, "cache-control": "public, max-age=0, must-revalidate", vary: "accept" });
    return found ? withTested(found, lang, env) : page(messagePage(lang, "notFound"), 404);
  }
  const tested = await testedApps(env);
  const body = index ? guideIndexMarkdown(lang, env.PUBLIC_URL, tested) : guideMarkdown(id, lang, env.PUBLIC_URL, tested);
  if (body) return markdown(body);
  return new Response(`${words[lang].missing} ${words[lang].all}: ${env.PUBLIC_URL}${guidesPath(lang)}.md\n`, { status: 404, headers: { "content-type": "text/markdown; charset=utf-8" } });
}

/** Everything that is not an authenticated MCP request. */
export const site = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : "/";
    const lang = language(request, url);
    if (path === "/authorize") return authorize(request, env);
    if (path.startsWith("/api/") && path !== "/api/tested") return api(request, env, path);
    const team = /^\/g\/([A-Za-z0-9]{22})(\/data|\/live|\/enter|\/vote|\/leave|\/logo|\/brand\.css|\/picture\/\d{1,9}|\.md)?$/.exec(path);
    if (team) return teamPages(request, env, url, team[1], team[2] ?? "");
    if (/^\/(es\/conectar|en\/connect)(\/[a-z0-9-]+)?(\.md)?$/.test(path) && (request.method === "GET" || request.method === "HEAD")) return guidePages(request, env, path);
    if (path === "/api/tested") return Response.json({ apps: await testedApps(env) }, { headers: { "cache-control": "public, max-age=60" } });
    if (path === "/healthz") return Response.json({ ok: true });
    if (path === "/start" || path === "/start.md") {
      const guide = startGuide(lang, env.PUBLIC_URL);
      return path === "/start" && wantsHtml(request) ? page(startPage(lang, env.PUBLIC_URL, guide)) : markdown(guide);
    }
    if (path === "/llms.txt") return markdown(startGuide(lang, env.PUBLIC_URL));
    if (request.method === "GET" || request.method === "HEAD") {
      const file = path === "/" ? `/${lang}.html` : LANDING[path];
      const headers = { "content-security-policy": PAGE_POLICY, "cache-control": "public, max-age=0, must-revalidate", ...(path === "/" ? { vary: "accept-language" } : {}) };
      const found = await asset(request, env, file ?? path, headers);
      if (found) return file && !path.includes("priva") ? withTested(found, file.startsWith("/es") ? "es" : "en", env) : found;
    }
    return wantsHtml(request) ? page(messagePage(lang, "notFound"), 404) : new Response("Not found", { status: 404 });
  },
};
