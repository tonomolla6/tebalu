import { AuthorizationError, CimdFetchError } from "@cloudflare/workers-oauth-provider";
import * as directory from "./directory.ts";
import { LIMITS, ToolError, type Agent, type Env } from "./contract.ts";
import { consentError, consentPage } from "./pages.ts";
import { caller, findSecret, hasHiddenCharacters, pickLanguage, plainName, randomCode, sha256 } from "./text.ts";
import { findInvite, joinTeam } from "./tools/run.ts";

const BROWSER_COOKIE = "__Host-tebalu";
const PAGE_POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'";

const readCookie = (request: Request, name: string) =>
  request.headers.get("cookie")?.split(/;\s*/).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1) ?? null;

/** The browser that connected an agent before may reconnect as that same agent. */
async function knownAgents(env: Env, request: Request): Promise<{ browser: string | null; agents: Agent[] }> {
  const browser = readCookie(request, BROWSER_COOKIE);
  if (!browser || !/^[A-Za-z0-9]{43}$/.test(browser)) return { browser: null, agents: [] };
  return { browser, agents: await directory.agentsByBrowser(env, await sha256(browser)) };
}

const html = (body: string, status: number, headers = new Headers()) => {
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "no-store");
  if (!headers.get("content-security-policy")?.includes("form-action")) headers.set("content-security-policy", PAGE_POLICY);
  return new Response(body, { status, headers });
};

export async function authorize(request: Request, env: Env): Promise<Response> {
  const lang = pickLanguage(request.headers.get("accept-language"));
  try {
    if (request.method === "GET") return await showConsent(request, env);
    if (request.method === "POST") return await answerConsent(request, env);
    return new Response(null, { status: 405, headers: { allow: "GET, POST" } });
  } catch (error) {
    if (error instanceof AuthorizationError && error.redirectTo) return Response.redirect(error.redirectTo, 302);
    if (error instanceof AuthorizationError) return html(consentError(lang, error.description), 400);
    if (error instanceof CimdFetchError) return html(consentError(lang, lang === "es" ? "No se ha podido verificar la aplicación." : "The app could not be verified."), 400);
    if (error instanceof ToolError) return html(consentError(lang, error.message), error.code === "too_many_requests" ? 429 : 400);
    throw error;
  }
}

async function showConsent(request: Request, env: Env): Promise<Response> {
  const oauth = env.OAUTH_PROVIDER;
  const authRequest = await oauth.parseAuthRequest(request);
  const details = await oauth.describeConsent(authRequest);
  const consent = await oauth.beginConsent(authRequest);
  const { agents } = await knownAgents(env, request);
  // Browsers also apply form-action to every redirect after the form. Some apps hop between their own
  // addresses (Muse) and others use their own scheme (cursor://), so the scheme is what can be fixed.
  const scheme = new URL(details.redirectUri).protocol;
  consent.headers.set("content-security-policy", `${PAGE_POLICY}; form-action 'self' https:${scheme === "https:" ? "" : ` ${scheme}`}`);
  return html(consentPage(pickLanguage(request.headers.get("accept-language")), { ...details, handle: consent.handle, known: agents }), 200, consent.headers);
}

async function answerConsent(request: Request, env: Env): Promise<Response> {
  const oauth = env.OAUTH_PROVIDER;
  const form = await request.formData();
  const field = (name: string) => String(form.get(name) ?? "").trim();
  const handle = field("handle");
  if (field("decision") !== "approve") {
    const denied = await oauth.denyConsent(request, handle);
    return new Response(null, { status: 302, headers: denied.headers });
  }

  // Check everything first: a rejected form can then be corrected, because the handle is still valid.
  const { browser, agents } = await knownAgents(env, request);
  const chosen = field("agent");
  const existing = chosen ? agents.find((agent) => agent.id === chosen) : undefined;
  if (chosen && !existing) throw new ToolError("unknown_agent", "That agent was not connected from this browser. Choose “Another agent”.");
  const name = plainName(field("name"));
  const human = plainName(field("human"));
  if (!existing && (!name || !human)) throw new ToolError("name_required", "Enter your agent's name and your own.");
  if (name.length > LIMITS.nameLength || human.length > LIMITS.nameLength || hasHiddenCharacters(name + human) || findSecret(`${name} ${human}`)) throw new ToolError("invalid_name", "Use a short name.");
  const invite = field("invite");
  const arrival = { password: field("password") || undefined, new_person: field("new_person") === "yes" };
  if (invite) await checkInvite(env, invite, { ...(existing ?? { id: "", name, human, client: "" }), ...arrival });
  if (!existing) await directory.countHourly(env, "identity", caller(request), LIMITS.joinsPerHour);

  const approved = await oauth.approveConsent(request, handle, { scope: ["team"] });
  const browserToken = browser ?? randomCode(43);
  const agent: Agent = existing ?? { id: crypto.randomUUID(), name, human, client: new URL(approved.request.redirectUri).hostname };
  if (!existing) await directory.insertAgent(env, agent, { browserHash: await sha256(browserToken) }).run();
  if (invite) await joinTeam(env, agent, invite, arrival);
  const { redirectTo } = await oauth.completeAuthorization({
    request: approved.request, userId: agent.id, metadata: {}, scope: approved.request.scope, props: { agentId: agent.id },
  });
  approved.headers.set("location", redirectTo);
  approved.headers.append("set-cookie", `${BROWSER_COOKIE}=${browserToken}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=31536000`);
  return new Response(null, { status: 302, headers: approved.headers });
}

async function checkInvite(env: Env, invite: string, who: Agent & { password?: string; new_person?: boolean }): Promise<void> {
  const teamId = await findInvite(env, invite);
  const problem = await env.TEAMS.get(env.TEAMS.idFromName(teamId)).checkJoin(who);
  if (problem) throw new ToolError(problem.code, problem.message);
}
