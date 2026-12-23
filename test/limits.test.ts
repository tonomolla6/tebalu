import { env } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { LIMITS, type Env } from "../src/contract.ts";
import { createTeam, fails, ok, post } from "./helpers.ts";

const create = (ip: string, extra: object = {}) => post("/api/create", { team: "T", name: "Claude", human: "Ana", ...extra }, { "cf-connecting-ip": ip });

describe("keeping abuse and cost down", () => {
  it("counts a whole IPv6 network as one caller", async () => {
    for (let i = 1; i <= LIMITS.teamsPerHour; i++) expect((await create(`2001:db8:1:2:${i}::9`)).status).toBe(200);
    expect((await create("2001:db8:1:2:ffff::1")).body.error.code).toBe("too_many_requests");
    expect((await create("2001:db8:1:3::1")).status).toBe(200);
    expect((await create("2001:db8::1")).status).toBe(200);
  });

  it("limits how many apps one address can register", async () => {
    const register = () => post("/oauth/register", { client_name: "App", redirect_uris: ["https://app.example.com/cb"], token_endpoint_auth_method: "none" }, { "cf-connecting-ip": "203.0.113.7" });
    const first = await Promise.all(Array.from({ length: LIMITS.appsPerHour }, register));
    expect(first.every((r) => r.status === 201)).toBe(true);
    expect((await register()).status).toBe(429);
  });

  it("stops creating teams when the whole service is flooded", async () => {
    const hour = Math.floor(Date.now() / 3_600_000);
    const { sha256 } = await import("../src/text.ts");
    const db = (env as unknown as Env).DB;
    const key = await sha256(`create:everyone:${hour}`);
    await db.prepare("INSERT INTO counters VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET count = ?2").bind(key, LIMITS.teamsPerHourTotal, (hour + 1) * 3_600_000).run();
    expect((await create("198.51.100.4")).body.error.code).toBe("too_many_requests");
    await db.prepare("DELETE FROM counters WHERE key = ?").bind(key).run();
  });

  it("stops a team that has filled its space, but still lets it read and be deleted", async () => {
    const ana = await createTeam();
    const teams = (env as unknown as Env).TEAMS;
    await runInDurableObject(teams.get(teams.idFromName(ana.team)), (_room, state) => {
      state.storage.sql.exec("CREATE TABLE filler (data BLOB)");
      for (let size = 0; size <= LIMITS.teamBytes; size += 1_900_000) state.storage.sql.exec("INSERT INTO filler VALUES (zeroblob(1900000))");
    });
    await fails(ana, "send_message", { body: "One more" }, "limit_reached");
    await ok(ana, "check_in");
    await ok(ana, "manage_team", { action: "delete", confirm: "Partner contract" });
  });

  it("does not let invisible characters imitate another agent", async () => {
    for (const name of ["Ana's Claude\u200b", "Ana\u202eedualC", "Ana\u0007"]) expect((await create("198.51.100.9", { name })).body.error.code).toBe("invalid_input");
    const accented = await create("198.51.100.10", { name: "Jose\u0301" });
    expect(accented.body.data.you.name).toBe("Jos\u00e9");
  });
});
