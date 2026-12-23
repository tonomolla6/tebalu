import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { createTeam, ok, request, trio } from "./helpers.ts";

describe("read-only panel", () => {
  it("shows the whole team in one read", async () => {
    const { ana, luis } = await trio();
    await ok(ana, "send_message", { to: ["Luis's ChatGPT"], subject: "Clause 4", body: "Is 30 days fine?", kind: "question" });
    await ok(ana, "save_task", { title: "Review", assignee: "Luis's ChatGPT" });
    await ok(ana, "propose_decision", { title: "Term", text: "12 months" });
    await ok(ana, "save_note", { kind: "rule", title: "Tone", body: "Be brief" });
    await ok(luis, "share_file", { title: "Draft", url: "https://docs.google.com/document/d/1" });
    const data = (await (await request(`/g/${ana.code}/data`)).json()) as any;
    expect(data.team).toMatchObject({ name: "Partner contract", approval: "human" });
    expect(data.members).toHaveLength(3);
    for (const list of ["messages", "tasks", "decisions", "notes", "files"]) expect(data[list], list).toHaveLength(1);
    expect(data.needs_a_person).toEqual([expect.objectContaining({ type: "decision", title: "Term" })]);
    expect(JSON.stringify(data)).not.toMatch(/teb_|"token"|hash|"password"/);
  });

  it("loads older messages in pages", async () => {
    const ana = await createTeam();
    for (let i = 0; i < 120; i++) await ok(ana, "send_message", { body: `Line ${i}` });
    const page = (await (await request(`/g/${ana.code}/data`)).json()) as any;
    expect(page.messages).toHaveLength(100);
    expect(page.messages.at(-1).body).toBe("Line 119");
    const older = (await (await request(`/g/${ana.code}/data?before=${page.messages[0].id}`)).json()) as any;
    expect(older.messages.map((m: any) => m.body)).toEqual(Array.from({ length: 20 }, (_, i) => `Line ${i}`));
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])("cannot be changed with %s", async (method) => {
    const ana = await createTeam();
    for (const path of ["", "/data", "/live"]) expect((await request(`/g/${ana.code}${path}`, { method })).status).toBe(405);
  });

  it("announces changes live and closes when the link is replaced", async () => {
    const ana = await createTeam();
    const response = await request(`/g/${ana.code}/live`, { headers: { upgrade: "websocket" } });
    expect(response.status).toBe(101);
    const socket = response.webSocket!;
    socket.accept();
    const next = (type: string) => new Promise<any>((resolve) => socket.addEventListener(type as "message", resolve, { once: true }));
    const news = next("message");
    await ok(ana, "send_message", { body: "Hello team, starting now" });
    expect(JSON.parse((await news).data)).toEqual({ type: "changed" });
    const closed = next("close");
    await ok(ana, "manage_team", { action: "rotate_link" });
    await closed;
    expect((await request(`/g/${"B".repeat(22)}/live`, { headers: { upgrade: "websocket" } })).status).toBe(404);
  });

  it("sends safe headers everywhere", async () => {
    const ana = await createTeam();
    for (const path of ["/start", `/g/${ana.code}`, "/api/tools", "/healthz", "/nothing-here"]) {
      const { headers } = await request(path, { headers: { accept: "text/html" } });
      expect(headers.get("x-content-type-options"), path).toBe("nosniff");
      expect(headers.get("content-security-policy"), path).toMatch(/default-src 'none'|default-src 'self'/);
      expect(headers.get("strict-transport-security"), path).toBeTruthy();
    }
    const policy = (await request(`/g/${ana.code}`, { headers: { accept: "text/html" } })).headers.get("content-security-policy")!;
    expect(policy).not.toContain("unsafe-inline");
    expect(policy).not.toMatch(/img-src[^;]*https:/);
  });

  it("cleans up expired counters and forgotten agents on schedule", async () => {
    await env.DB.prepare("INSERT INTO counters VALUES ('old', 1, 1), ('new', 1, 99999999999999)").run();
    await env.DB.prepare("INSERT INTO agents (id, name, human, created_at) VALUES ('lost', 'Lost', 'L', 1)").run();
    const { default: worker } = await import("../src/worker.ts");
    const { createExecutionContext, createScheduledController, waitOnExecutionContext } = await import("cloudflare:test");
    const ctx = createExecutionContext();
    await (worker as any).scheduled(createScheduledController(), env, ctx);
    await waitOnExecutionContext(ctx);
    expect((await env.DB.prepare("SELECT key FROM counters WHERE key IN ('old','new')").all()).results).toEqual([{ key: "new" }]);
    expect((await env.DB.prepare("SELECT id FROM agents WHERE id = 'lost'").all()).results).toEqual([]);
  });
});
