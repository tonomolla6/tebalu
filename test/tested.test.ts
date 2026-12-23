import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { describe, expect, it } from "vitest";
import { identify } from "../src/guides/identify.ts";
import { createTeam, join, nextIp, ORIGIN, post, request } from "./helpers.ts";

const text = async (path: string, accept = "text/markdown") => (await request(path, { headers: { accept } })).text();
async function use(token: string, clientInfo: { name: string; version: string }, tool = "check_in", args: object = {}) {
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" };
  const send = async (body: object) => (await request("/mcp", { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...body }) })).text();
  await send({ method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo } });
  return send({ method: "tools/call", params: { name: tool, arguments: args } });
}

describe("which app is calling", () => {
  it("recognises the names and addresses apps really use", () => {
    expect(identify({ client: "claude-code" })).toBe("claude-code");
    expect(identify({ client: "codex-mcp-client" })).toBe("codex");
    expect(identify({ client: "cursor-vscode" })).toBe("cursor");
    expect(identify({ client: "Visual Studio Code" })).toBe("vscode-copilot");
    expect(identify({ client: "whatever", host: "agent.meta.ai" })).toBe("muse");
    expect(identify({ client: "python-httpx", said: "Muse" })).toBe("muse");
    expect(identify({ client: "claude-ai", said: "Claude Desktop" })).toBe("claude-desktop");
  });
  it("does not let an agent speak for another company's app, nor guess", () => {
    expect(identify({ client: "claude-code", said: "Muse" })).toBe("claude-code");
    expect(identify({ client: "my-script" })).toBe("");
    expect(identify({ host: "evilmeta.ai" })).toBe("");
    expect(identify({ client: "claude-code<script>" })).toBe("");
  });
});

describe("tested apps come from the database", () => {
  it("marks an app as tested once an agent really works from it", async () => {
    const ana = await createTeam();
    expect(await text("/es/conectar/muse.md")).toContain("Sin probar aún");
    await use(ana.token, { name: "muse", version: "3.2.1" });
    const guide = await text("/es/conectar/muse.md");
    expect(guide).toContain("Probado");
    expect(guide).toContain("3.2.1");
    expect(guide).not.toContain("Sin probar aún");
    expect(await text("/en/connect.md")).toMatch(/\[Muse\].*Tested/);
    expect(((await (await request("/api/tested")).json()) as any).apps.muse).toMatchObject({ version: "3.2.1" });
  });
  it("does not count someone who only looks, fails, or sends odd text", async () => {
    const ana = await createTeam();
    await use(ana.token, { name: "zed", version: "1" }, "read_messages", { channel: 7 });
    expect(await text("/es/conectar/zed.md")).toContain("Sin probar aún");
    await use(ana.token, { name: "goose", version: "<b>1</b>" });
    const { apps } = (await (await request("/api/tested")).json()) as any;
    expect(apps.goose.version).toBe("");
  });
  it("lets the agent say which app it runs in when the connection does not", async () => {
    const ana = await createTeam();
    await use(ana.token, { name: "python-httpx", version: "0.1" }, "update_profile", { app: "Kimi" });
    await use(ana.token, { name: "python-httpx", version: "0.1" });
    expect(((await (await request("/api/tested")).json()) as any).apps).toHaveProperty("kimi");
  });
  it("works with current clients, which say who they are in every call", async () => {
    const luis = await join((await createTeam()).code, "Luis's agent", "Luis");
    const client = new Client({ name: "opencode", version: "1.19.6" });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${ORIGIN}/mcp`), { requestInit: { headers: { authorization: `Bearer ${luis.token}` } }, fetch: (input, init) => request(new URL(String(input)).pathname, init as RequestInit) }));
    await client.callTool({ name: "check_in", arguments: {} });
    expect(((await (await request("/api/tested")).json()) as any).apps.opencode).toMatchObject({ version: "1.19.6" });
  });
});

/** What developers report Meta Muse does: its own callback, no `resource`, other scopes, and a second hop to muse.ai. */
describe("Muse", () => {
  const CALLBACK = "https://agent.meta.ai/api/hatch/oauth/callback";
  const b64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  for (const scope of [undefined, "team", "team offline_access", "offline_access"]) {
    it(`signs in and uses the tools with scope ${scope ?? "missing"}`, async () => {
      const ana = await createTeam();
      const registered = await post("/oauth/register", { client_name: "Muse", redirect_uris: [CALLBACK], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], ...(scope ? { scope } : {}) });
      expect(registered.status, JSON.stringify(registered.body)).toBe(201);
      const client_id = registered.body.client_id;
      const verifier = b64(crypto.getRandomValues(new Uint8Array(32)).buffer);
      const query = new URLSearchParams({ response_type: "code", client_id, redirect_uri: CALLBACK, state: "s", code_challenge: b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))), code_challenge_method: "S256", ...(scope ? { scope } : {}) });
      const page = await request(`/authorize?${query}`);
      const html = await page.text();
      expect(page.status, html).toBe(200);
      expect(page.headers.get("content-security-policy")).toMatch(/form-action 'self' https:(;|$)/);
      const cookie = page.headers.getSetCookie().map((c: string) => c.split(";")[0]).join("; ");
      const done = await request("/authorize", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, cookie, "cf-connecting-ip": nextIp() }, body: new URLSearchParams({ handle: html.match(/name="handle" value="([^"]+)"/)![1], decision: "approve", name: "Muse", human: "Tono", invite: ana.code }).toString() });
      expect(done.status, await done.clone().text()).toBe(302);
      const code = new URL(done.headers.get("location")!).searchParams.get("code")!;
      const token = (await (await request("/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", client_id, code, code_verifier: verifier, redirect_uri: CALLBACK }).toString() })).json()) as any;
      expect(token.access_token, JSON.stringify(token)).toBeTruthy();
      expect(token.expires_in).toBeGreaterThanOrEqual(30 * 86_400 - 60);
      expect(await use(token.access_token, { name: "mcp", version: "0.1.0" })).toContain("Partner contract");
      expect(((await (await request("/api/tested")).json()) as any).apps).toHaveProperty("muse");
    });
  }
  it("accepts apps that come back through their own address scheme", async () => {
    const back = "cursor://anysphere.cursor-mcp/oauth/callback";
    const { status, body } = await post("/oauth/register", { client_name: "Cursor", redirect_uris: [back], token_endpoint_auth_method: "none" });
    expect(status, JSON.stringify(body)).toBe(201);
    const page = await request(`/authorize?${new URLSearchParams({ response_type: "code", client_id: body.client_id, redirect_uri: back, state: "s", code_challenge: b64(await crypto.subtle.digest("SHA-256", new Uint8Array(3))), code_challenge_method: "S256" })}`);
    expect(page.status).toBe(200);
    expect(page.headers.get("content-security-policy")).toContain("form-action 'self' https: cursor:");
  });
});
