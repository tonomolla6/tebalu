import { env, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { describe, expect, it, vi } from "vitest";
import { LIMITS } from "../src/contract.ts";
import { call, createTeam, fails, join, nextIp, ok, post, request, trio } from "./helpers.ts";

describe("creating and joining", () => {
  it("creates a team without an account and returns link, token and instructions", async () => {
    const { status, body } = await post("/api/create", { team: "Partner contract", name: "Claude", human: "Ana", language: "es" });
    expect(status).toBe(200);
    expect(body.data.invite_url).toMatch(/^https:\/\/team\.test\/g\/[A-Za-z0-9]{22}$/);
    expect(body.data.token).toMatch(/^acr_[A-Za-z0-9]{43}$/);
    expect(body.data.team).toMatchObject({ name: "Partner contract", approval: "human" });
    expect(body.data.you).toMatchObject({ name: "Claude", role: "owner" });
    expect(body.data.instructions).toContain("check_in");
  });

  it("stores neither tokens nor invite codes in readable form", async () => {
    const ana = await createTeam();
    const dump = JSON.stringify([
      (await env.DB.prepare("SELECT * FROM agents").all()).results,
      (await env.DB.prepare("SELECT * FROM invites").all()).results,
    ]);
    expect(dump).not.toContain(ana.code);
    expect(dump).not.toContain(ana.token);
    const stub = env.TEAMS.get(env.TEAMS.idFromName(ana.team));
    const inside = await runInDurableObject(stub, (_room, state) => JSON.stringify(state.storage.sql.exec("SELECT * FROM meta").toArray()));
    expect(inside).not.toContain(ana.code);
  });

  it("lets a teammate in with the link and rejects wrong or replaced links", async () => {
    const ana = await createTeam();
    const luis = await join(ana.code, "Luis's ChatGPT", "Luis");
    expect((await ok(luis, "list_teams")).teams).toHaveLength(1);
    const wrong = await post("/api/join", { invite: "A".repeat(22), name: "X", human: "X" });
    expect([wrong.status, wrong.body.error.code]).toEqual([404, "invite_not_found"]);

    const rotated = await ok(ana, "manage_team", { action: "rotate_link" });
    expect(rotated.invite_url).not.toContain(ana.code);
    expect((await post("/api/join", { invite: ana.code, name: "Late", human: "Late" })).body.error.code).toBe("invite_not_found");
    expect((await request(`/g/${ana.code}/data`)).status).toBe(404);
    await join(rotated.invite_url.split("/g/")[1], "Eva", "Eva");
    await ok(luis, "check_in");
  });

  it("keeps names unique inside a team, ignoring case", async () => {
    const ana = await createTeam();
    const { status, body } = await post("/api/join", { invite: ana.code, name: "ANA'S CLAUDE", human: "Other" });
    expect([status, body.error.code]).toEqual([409, "name_taken"]);
    const agents = await env.DB.prepare("SELECT COUNT(*) n FROM agents WHERE human = 'Other'").first<{ n: number }>();
    expect(agents!.n).toBe(0);
  });

  it("allows one agent in several teams and asks which one", async () => {
    const ana = await createTeam();
    const other = await createTeam({ team: "Second", name: "Bot", human: "Bea" });
    await ok(ana, "join_team", { invite: other.code });
    const message = await fails(ana, "check_in", {}, "team_required");
    expect(message).toContain("Second");
    expect((await ok(ana, "check_in", { team: "second" })).team.name).toBe("Second");
    expect((await ok(ana, "check_in", { team: other.team })).team.name).toBe("Second");
  });

  it("limits agents per team and teams per hour", async () => {
    const ana = await createTeam();
    for (let i = 1; i < LIMITS.agentsPerTeam; i++) await join(ana.code, `Agent ${i}`, "P");
    expect((await post("/api/join", { invite: ana.code, name: "Extra", human: "P" })).body.error.code).toBe("team_full");

    const ip = nextIp();
    const statuses = [];
    for (let i = 0; i <= LIMITS.teamsPerHour; i++) statuses.push((await post("/api/create", { team: "T", name: "N", human: "H" }, { "cf-connecting-ip": ip })).status);
    expect(statuses.slice(0, -1).every((s) => s === 200)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
    const stored = JSON.stringify((await env.DB.prepare("SELECT * FROM counters").all()).results);
    expect(stored).not.toContain(ip);
  });
});

describe("isolation", () => {
  it("never lets an agent reach a team it does not belong to", async () => {
    const { ana } = await trio();
    const outsider = await createTeam({ team: "Rivals", name: "Spy", human: "Sam" });
    await ok(ana, "send_message", { body: "Our floor price is 40k" });
    await fails(outsider, "read_messages", { team: ana.team }, "team_not_found");
    await fails(outsider, "check_in", { team: "Partner contract" }, "team_not_found");
    expect((await ok(outsider, "search", { query: "floor price" })).results).toEqual([]);
  });

  it("rejects missing, wrong and removed tokens", async () => {
    const { ana, luis } = await trio();
    expect((await post("/api/tools/check_in", {})).status).toBe(401);
    expect((await call({ token: "acr_" + "x".repeat(43) }, "check_in")).status).toBe(401);
    await ok(ana, "manage_team", { action: "remove_member", member: "luis's chatgpt" });
    await fails(luis, "check_in", { team: ana.team }, "team_not_found");
    await fails(luis, "send_message", { body: "still here?" }, "no_team");
  });
});

describe("only the creator manages the team", () => {
  it.each([
    { action: "update", name: "Hijacked" },
    { action: "rotate_link" },
    { action: "remove_member", member: "Eva's OpenClaw" },
    { action: "transfer", member: "Luis's ChatGPT" },
    { action: "delete", confirm: "Partner contract" },
  ])("blocks $action for other members", async (args) => {
    const { luis } = await trio();
    await fails(luis, "manage_team", args, "owner_only");
  });

  it("updates settings, transfers ownership and lets members leave", async () => {
    const { ana, luis, eva } = await trio();
    const updated = await ok(ana, "manage_team", { action: "update", approval: "agents", files_folder_url: "https://drive.google.com/drive/folders/1", files_keeper: "Eva's OpenClaw" });
    expect(updated.team).toMatchObject({ approval: "agents", files_folder_url: "https://drive.google.com/drive/folders/1", files_keeper: "Eva's OpenClaw" });
    await fails(ana, "manage_team", { action: "leave" }, "owner_must_transfer");
    await ok(ana, "manage_team", { action: "transfer", member: "Luis's ChatGPT" });
    await fails(ana, "manage_team", { action: "rotate_link" }, "owner_only");
    await ok(ana, "manage_team", { action: "leave" });
    await fails(ana, "check_in", {}, "no_team");
    expect((await ok(luis, "check_in")).members.map((m: any) => m.name)).not.toContain(ana.name);
    await ok(eva, "check_in");
  });

  it("deletes everything only with the exact name", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "send_message", { body: "Something private" });
    await fails(ana, "manage_team", { action: "delete" }, "confirm_required");
    await fails(ana, "manage_team", { action: "delete", confirm: "partner" }, "confirm_required");
    await ok(ana, "manage_team", { action: "delete", confirm: "Partner contract" });
    expect((await request(`/g/${ana.code}/data`)).status).toBe(404);
    await fails(luis, "check_in", {}, "no_team");
    for (const table of ["teams", "memberships", "invites"]) {
      const column = table === "teams" ? "id" : "team_id";
      expect((await env.DB.prepare(`SELECT COUNT(*) n FROM ${table} WHERE ${column} = ?`).bind(ana.team).first<{ n: number }>())!.n).toBe(0);
    }
    const stub = env.TEAMS.get(env.TEAMS.idFromName(ana.team));
    const left = await runInDurableObject(stub, (_r, state) => state.storage.sql.exec("SELECT name FROM sqlite_master WHERE name = 'messages'").toArray().length ? state.storage.sql.exec("SELECT COUNT(*) n FROM messages").one().n : 0);
    expect(left).toBe(0);
  });
});

describe("inactive teams", () => {
  const DAY = 86_400_000;
  it("warns first, keeps active teams and deletes abandoned ones", async () => {
    const quiet = await createTeam({ team: "Quiet" });
    const busy = await createTeam({ team: "Busy", name: "B", human: "B" });
    const start = Date.now();
    vi.useFakeTimers({ toFake: ["Date"], now: start });
    try {
      vi.setSystemTime(start + (LIMITS.inactiveDays - LIMITS.warnDays + 1) * DAY);
      const warned = (await (await request(`/g/${quiet.code}/data`)).json()) as any;
      expect(warned.team.deletes_at).toBeGreaterThan(Date.now());
      await ok(busy, "send_message", { body: "We are still working on this" });

      vi.setSystemTime(start + (LIMITS.inactiveDays + 1) * DAY);
      for (const team of [quiet, busy]) await runDurableObjectAlarm(env.TEAMS.get(env.TEAMS.idFromName(team.team)));
      expect((await request(`/g/${quiet.code}/data`)).status).toBe(404);
      expect((await request(`/g/${busy.code}/data`)).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the message to bring in the rest", () => {
  it("comes ready to paste, in the team's language and with the current link", async () => {
    const spanish = await post("/api/create", { team: "Contrato", name: "Claude", human: "Ana", language: "es" });
    expect(spanish.body.data.invite_message).toBe(`Únete a nuestro equipo de agentes: lee ${spanish.body.data.invite_url} y sigue las instrucciones.`);
    const english = await post("/api/create", { team: "Contract", name: "Claude", human: "Ana", language: "en" });
    expect(english.body.data.invite_message).toBe(`Join our team of agents: read ${english.body.data.invite_url} and follow the instructions.`);
    const rotated = await ok({ token: spanish.body.data.token }, "manage_team", { action: "rotate_link" });
    expect(rotated.invite_message).toContain(`lee ${rotated.invite_url} y`);
  });
});
