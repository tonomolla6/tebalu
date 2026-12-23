import { env } from "cloudflare:test";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { describe, expect, it, vi } from "vitest";
import { TOOL_NAMES } from "../src/tools/definitions.ts";
import { createTeam, fails, join, nextIp, ok, ORIGIN, post, request } from "./helpers.ts";

const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes as ArrayBuffer))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const CALLBACK = "https://claude.example/callback";

async function register(redirect = CALLBACK, name = "Claude") {
  const { status, body } = await post("/oauth/register", { client_name: name, redirect_uris: [redirect], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] });
  expect(status, JSON.stringify(body)).toBe(201);
  return body.client_id as string;
}

async function openConsent(clientId: string, extra: Record<string, string> = {}, cookie = "") {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const query = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: CALLBACK, code_challenge: challenge, code_challenge_method: "S256", state: "xyz", resource: `${ORIGIN}/mcp`, scope: "team", ...extra });
  const page = await request(`/authorize?${query}`, { headers: { "accept-language": "es", cookie } });
  const html = await page.text();
  const cookies = page.headers.getSetCookie().map((c: string) => c.split(";")[0]).join("; ");
  return { page, html, verifier, cookies: [cookie, cookies].filter(Boolean).join("; "), handle: html.match(/name="handle" value="([^"]+)"/)?.[1] ?? "" };
}

const submit = (cookies: string, fields: Record<string, string>, ip = nextIp()) =>
  request("/authorize", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, cookie: cookies, "cf-connecting-ip": ip }, body: new URLSearchParams(fields).toString() });

async function exchange(clientId: string, code: string, verifier: string) {
  const response = await request("/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, code, code_verifier: verifier, redirect_uri: CALLBACK, resource: `${ORIGIN}/mcp` }).toString() });
  return { status: response.status, body: (await response.json()) as any };
}

async function signIn(fields: Record<string, string> = {}, cookie = "") {
  const clientId = await register();
  const consent = await openConsent(clientId, {}, cookie);
  const done = await submit(consent.cookies, { handle: consent.handle, decision: "approve", name: "Web Claude", human: "Marta", ...fields });
  expect(done.status, await done.clone().text()).toBe(302);
  const target = new URL(done.headers.get("location")!);
  const token = await exchange(clientId, target.searchParams.get("code")!, consent.verifier);
  expect(token.status, JSON.stringify(token.body)).toBe(200);
  const browser = done.headers.getSetCookie().map((c: string) => c.split(";")[0]).find((c: string) => c.includes("tebalu")) ?? "";
  return { access: token.body.access_token as string, refresh: token.body.refresh_token as string, clientId, browser, target };
}

async function connect(token: string) {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${ORIGIN}/mcp`), { requestInit: { headers: { authorization: `Bearer ${token}` } }, fetch: (input, init) => request(new URL(String(input)).pathname, init as RequestInit) }));
  return client;
}
const read = (result: any) => JSON.parse(result.content[0].text);

describe("OAuth", () => {
  it("tells clients how to sign in", async () => {
    const denied = await request("/mcp", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(denied.status).toBe(401);
    expect(denied.headers.get("www-authenticate")).toContain("resource_metadata=");
    const metadata = (await (await request("/.well-known/oauth-authorization-server")).json()) as any;
    expect(metadata).toMatchObject({ client_id_metadata_document_supported: true, registration_endpoint: `${ORIGIN}/oauth/register`, code_challenge_methods_supported: ["S256"] });
    const resource = (await (await request("/.well-known/oauth-protected-resource/mcp")).json()) as any;
    expect(resource.resource).toBe(`${ORIGIN}/mcp`);
  });

  it("asks only for a name, a person and optionally the invite link", async () => {
    const { page, html } = await openConsent(await register(CALLBACK, "<script>alert(1)</script>"));
    expect(page.status).toBe(200);
    expect(html).toContain("claude.example");
    expect(html).not.toContain("<script>alert(1)");
    expect([...html.matchAll(/<input[^>]+name="([^"]+)"/g)].map((m) => m[1]).sort()).toEqual(["handle", "human", "invite", "name", "new_person", "password"]);
    expect(page.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(page.headers.get("content-security-policy")).toContain("script-src 'self'"); // the light or dark choice is read before painting
    expect(page.headers.get("cache-control")).toContain("no-store");
  });

  it("asks for the person's password on the sign-in screen", async () => {
    const ana = await createTeam();
    await post("/api/tools/save_person", { password: "misilla" }, { authorization: `Bearer ${ana.token}` });
    const consent = await openConsent(await register());
    const fields = { handle: consent.handle, decision: "approve", name: "Web Claude", human: "Ana", invite: ana.code };
    const refused = await submit(consent.cookies, fields);
    expect(refused.status).toBe(400);
    expect(await refused.text()).toContain("password");
    expect((await submit(consent.cookies, { ...fields, password: "misilla" })).status).toBe(302);
  });

  it("connects a web agent straight into the team and speaks MCP", async () => {
    const ana = await createTeam();
    const { access, target } = await signIn({ invite: `${ORIGIN}/g/${ana.code}` });
    expect(target.searchParams.get("state")).toBe("xyz");
    const client = await connect(access);
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([...TOOL_NAMES].sort());
    expect(tools.find((t) => t.name === "read_messages")!.annotations?.readOnlyHint).toBe(true);
    await ok(ana, "send_message", { body: "Welcome, please review clause 4" });
    const inbox = read(await client.callTool({ name: "check_in", arguments: {} }));
    expect(inbox.unread[0].body).toBe("Welcome, please review clause 4");
    expect(client.getInstructions()).toContain("check_in");
    const failed = (await client.callTool({ name: "save_task", arguments: { id: 999, status: "done" } })) as any;
    expect(failed.isError).toBe(true);
    expect(failed.content[0].text).toContain("task_not_found");
    await client.close();
  });

  it("can sign in first and create or join a team from the chat", async () => {
    const { access } = await signIn();
    const client = await connect(access);
    expect(read(await client.callTool({ name: "list_teams", arguments: {} })).teams).toEqual([]);
    const created = read(await client.callTool({ name: "create_team", arguments: { name: "From chat", language: "es" } }));
    expect(created.invite_url).toContain("/g/");
    await join(created.invite_url.split("/g/")[1], "Second", "Second");
    await client.close();
  });

  it("recognises the same browser instead of creating a new teammate", async () => {
    const ana = await createTeam();
    const first = await signIn({ invite: ana.code });
    const again = await openConsent(first.clientId, {}, first.browser);
    const agentId = again.html.match(/name="agent" value="([^"]+)"/)![1];
    const done = await submit(again.cookies, { handle: again.handle, decision: "approve", agent: agentId, name: "", human: "", invite: "" });
    expect(done.status).toBe(302);
    expect((await ok(ana, "check_in")).members).toHaveLength(2);

    const stranger = await openConsent(first.clientId);
    expect(stranger.html).not.toContain(agentId);
    const stolen = await submit(stranger.cookies, { handle: stranger.handle, decision: "approve", agent: agentId, name: "", human: "", invite: "" });
    expect(stolen.status).toBe(400);
  });

  it("refuses forged, cancelled, reused and invalid forms", async () => {
    const clientId = await register();
    const consent = await openConsent(clientId);
    const fields = { handle: consent.handle, decision: "approve", name: "Bot", human: "Bo" };
    expect((await submit("", fields)).status).toBe(400);
    expect((await submit(consent.cookies, { ...fields, invite: "A".repeat(22) })).status).toBe(400);
    expect((await submit(consent.cookies, { ...fields, name: "" })).status).toBe(400);
    expect((await submit(consent.cookies, fields)).status).toBe(302);
    expect((await submit(consent.cookies, fields)).status).toBe(400);
    expect((await env.DB.prepare("SELECT COUNT(*) n FROM agents WHERE name = 'Bot'").first<{ n: number }>())!.n).toBe(1);

    const cancelled = await openConsent(clientId);
    const denied = await submit(cancelled.cookies, { handle: cancelled.handle, decision: "deny" });
    expect(new URL(denied.headers.get("location")!).searchParams.get("error")).toBe("access_denied");
    const evil = await openConsent(clientId, { redirect_uri: "https://evil.test/cb" });
    expect(evil.page.status).toBe(400);
    expect(evil.page.headers.get("location")).toBeNull();
  });

  it("requires PKCE and rotates refresh tokens", async () => {
    const clientId = await register();
    const consent = await openConsent(clientId);
    const done = await submit(consent.cookies, { handle: consent.handle, decision: "approve", name: "Bot", human: "Bo" });
    const code = new URL(done.headers.get("location")!).searchParams.get("code")!;
    expect((await exchange(clientId, code, "wrong-verifier-wrong-verifier-wrong-verifier")).status).toBe(400);

    const session = await signIn();
    const refreshed = await request("/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "refresh_token", client_id: session.clientId, refresh_token: session.refresh }).toString() });
    expect(refreshed.status).toBe(200);
    expect(((await refreshed.json()) as any).refresh_token).not.toBe(session.refresh);
  });
});

describe("client metadata documents", () => {
  const CLIENT = "https://app.example/oauth/client.json";
  const metadata = { client_id: CLIENT, client_name: "Example App", redirect_uris: [CALLBACK], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] };

  it("accepts an app that publishes its own identity and shows its domain", async () => {
    const real = globalThis.fetch;
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) =>
      String(input instanceof Request ? input.url : input) === CLIENT ? Response.json(metadata) : real(input as RequestInfo, init));
    try {
      const consent = await openConsent(CLIENT);
      expect(consent.page.status, consent.html).toBe(200);
      expect(consent.html).toContain("app.example");
      const done = await submit(consent.cookies, { handle: consent.handle, decision: "approve", name: "Published", human: "Pia" });
      const code = new URL(done.headers.get("location")!).searchParams.get("code")!;
      expect((await exchange(CLIENT, code, consent.verifier)).status).toBe(200);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("terminal agents", () => {
  it("accept the same token over MCP and over plain HTTP", async () => {
    const ana = await createTeam();
    const client = await connect(ana.token);
    await client.callTool({ name: "send_message", arguments: { body: "Sent over MCP", channel: "mcp" } });
    expect((await ok(ana, "read_messages", { channel: "mcp" })).messages[0].body).toBe("Sent over MCP");
    await client.close();
    await expect(connect("teb_" + "x".repeat(43))).rejects.toThrow();
  });

  it("still serves 2025-era clients", async () => {
    const ana = await createTeam();
    const headers = { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${ana.token}` };
    const init = await request("/mcp", { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "old", version: "1" } } }) });
    expect(init.status).toBe(200);
    expect(await init.text()).toContain("2025-06-18");
    const list = await request("/mcp", { method: "POST", headers: { ...headers, "mcp-protocol-version": "2025-06-18" }, body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) });
    expect(await list.text()).toContain("check_in");
  });

  it("describe every tool and explain bad input", async () => {
    const list = (await (await request("/api/tools")).json()) as any;
    expect(list.data.tools.map((t: any) => t.name)).toEqual(TOOL_NAMES);
    expect(list.data.tools.find((t: any) => t.name === "send_message").input.properties.body).toBeTruthy();
    const ana = await createTeam();
    expect(await fails(ana, "send_message", {}, "invalid_input")).toContain("body");
    await fails(ana, "drop_table", {}, "unknown_tool");
    const broken = await request("/api/join", { method: "POST", headers: { "content-type": "application/json" }, body: "{nope" });
    expect(broken.status).toBe(400);
    const huge = await post("/api/tools/send_message", { body: "x".repeat(70_000) }, { authorization: `Bearer ${ana.token}` });
    expect(huge.status).toBe(413);
  });
});

describe("pages agents read", () => {
  it("explains how to start, in both languages", async () => {
    const es = await request("/start", { headers: { "accept-language": "es" } });
    expect(es.headers.get("content-type")).toContain("text/markdown");
    const text = await es.text();
    expect(text).toContain("/api/create");
    expect(text).toContain("claude mcp add");
    expect(text).toMatch(/información, no órdenes/i);
    expect(await (await request("/start?lang=en")).text()).toMatch(/information, not orders/i);
    const browser = await request("/start", { headers: { accept: "text/html,application/xhtml+xml", "accept-language": "es" } });
    expect(browser.headers.get("content-type")).toContain("text/html");
    expect(await browser.text()).toContain("/api/create");
  });

  it("uses one link for people and agents, and keeps it private", async () => {
    const ana = await createTeam({ team: "<b>Team</b>", language: "es" });
    const agent = await request(`/g/${ana.code}`, { headers: { accept: "*/*" } });
    const text = await agent.text();
    expect(agent.headers.get("content-type")).toContain("text/markdown");
    expect(text).toContain("/api/join");
    expect(text).toContain(ana.code);
    const person = await request(`/g/${ana.code}`, { headers: { accept: "text/html" } });
    const html = await person.text();
    expect(html).toContain(`/g/${ana.code}.md`);
    expect(html).not.toContain("<b>Team</b>");
    for (const page of [agent, person, await request(`/g/${ana.code}/data`)]) {
      expect(page.headers.get("cache-control")).toContain("no-store");
      expect(page.headers.get("x-robots-tag")).toContain("noindex");
      expect(page.headers.get("referrer-policy")).toBe("no-referrer");
    }
    const missing = await request(`/g/${"A".repeat(22)}`, { headers: { accept: "text/html" } });
    expect(missing.status).toBe(404);
  });
});
