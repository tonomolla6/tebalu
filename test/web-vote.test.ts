import { env, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { LIMITS } from "../src/contract.ts";
import { createTeam, fails, nextIp, ok, ORIGIN, request, trio } from "./helpers.ts";

/** What the panel sends for whoever is in front of it. */
async function send(code: string, action: "enter" | "vote" | "leave", body: unknown, cookie = "", headers: Record<string, string> = {}) {
  const response = await request(`/g/${code}/${action}`, {
    method: "POST", headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": nextIp(), ...(cookie ? { cookie } : {}), ...headers }, body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as any, cookie: response.headers.get("set-cookie") ?? "" };
}
/** Comes in as somebody and returns the cookie their browser would keep. */
async function enter(code: string, person: string, password?: string) {
  const { status, body, cookie } = await send(code, "enter", { person, password });
  expect(status, JSON.stringify(body)).toBe(200);
  return cookie.split(";")[0];
}
const vote = (code: string, cookie: string, ballot: object, headers = {}) => send(code, "vote", ballot, cookie, headers);
const panel = async (code: string, cookie = "") => (await (await request(`/g/${code}/data`, { headers: cookie ? { cookie } : {} })).json()) as any;

describe("coming into the panel", () => {
  it("says who you are once, and the browser is recognised from then on", async () => {
    const { ana } = await trio();
    expect((await panel(ana.code)).you).toBeNull();
    const { body, cookie } = await send(ana.code, "enter", { person: "luis" });
    expect(body).toEqual({ ok: true, data: { person: "Luis" } }); // the key travels only in the cookie
    for (const part of ["HttpOnly", "Secure", "SameSite=Strict", `Path=/g/${ana.code}`, `Max-Age=${LIMITS.browserDays * 86_400}`]) expect(cookie).toContain(part);
    const luis = cookie.split(";")[0];
    expect((await panel(ana.code, `other=1; ${luis}`)).you).toBe("Luis");
    expect((await panel(ana.code)).you).toBeNull();
    expect(JSON.stringify(await panel(ana.code, luis))).not.toContain(luis.split("=")[1]);
    await ok(ana, "save_person", { person: "Luis", name: "Luis Mora" });
    expect((await panel(ana.code, luis)).you).toBe("Luis Mora");
  });

  it("asks for the password of whoever has one, and right answers never lock them out", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "save_person", { password: "piedra playa" });
    const come = (password?: string) => send(ana.code, "enter", { person: "Luis", password });
    expect(await come()).toMatchObject({ status: 403, cookie: "", body: { error: { code: "password_required" } } });
    expect(await come("otra")).toMatchObject({ status: 403, cookie: "", body: { error: { code: "wrong_password" } } });
    for (let i = 0; i < 22; i++) expect((await come("piedra playa")).status).toBe(200);
    for (let i = 0; i < 19; i++) await come("otra");
    expect(await come("piedra playa")).toMatchObject({ status: 429, body: { error: { code: "too_many_requests" } } });
  });

  it("counts every guess, also the ones sent at the same time", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "save_person", { password: "piedra playa" });
    const guesses = await Promise.all(Array.from({ length: 40 }, (_, i) => send(ana.code, "enter", { person: "Luis", password: `guess ${i}` })));
    expect(guesses.filter((g) => g.body.error.code === "wrong_password")).toHaveLength(20);
    expect(guesses.filter((g) => g.body.error.code === "too_many_requests")).toHaveLength(20);
  });

  it("sends out every browser of a person when their password changes, is cleared or they are removed", async () => {
    const { ana, luis } = await trio();
    const before = await enter(ana.code, "Luis"), own = await enter(ana.code, "Ana");
    await ok(luis, "save_person", { password: "piedra playa" });
    expect((await panel(ana.code, before)).you).toBeNull(); // somebody could have come in as Luis while he had none
    const locked = await enter(ana.code, "Luis", "piedra playa");
    await ok(ana, "save_person", { person: "Luis", password: "" });
    expect((await panel(ana.code, locked)).you).toBeNull();
    const last = await enter(ana.code, "Luis");
    await ok(ana, "save_person", { person: "Luis", remove: true });
    expect((await panel(ana.code, last)).you).toBeNull();
    expect((await panel(ana.code, own)).you).toBe("Ana");
  });

  it("ends when they leave, when the link changes and after a while", async () => {
    const { ana } = await trio();
    const first = await enter(ana.code, "Ana");
    const left = await send(ana.code, "leave", {}, first);
    expect(left.status).toBe(200);
    expect(left.cookie).toContain("Max-Age=0");
    expect((await panel(ana.code, first)).you).toBeNull();

    const old = await enter(ana.code, "Ana");
    const teams = (env as any).TEAMS;
    await runInDurableObject(teams.get(teams.idFromName(ana.team)), (_room, state) => { state.storage.sql.exec("UPDATE browsers SET at = ?", Date.now() - (LIMITS.browserDays + 1) * 86_400_000); });
    expect((await panel(ana.code, old)).you).toBeNull();

    const kept = await enter(ana.code, "Ana");
    const { invite_url } = await ok(ana, "manage_team", { team: ana.team, action: "rotate_link" });
    expect((await panel(invite_url.split("/g/")[1], kept)).you).toBeNull();
  });

  it("keeps the latest browsers of each person, not all of them for ever", async () => {
    const { ana } = await trio();
    const first = await enter(ana.code, "Luis"), eva = await enter(ana.code, "Eva"), second = await enter(ana.code, "Luis");
    for (let i = 0; i < LIMITS.browsersPerPerson - 1; i++) await enter(ana.code, "Luis");
    expect((await panel(ana.code, first)).you).toBeNull();
    expect((await panel(ana.code, second)).you).toBe("Luis");
    expect((await panel(ana.code, eva)).you).toBe("Eva");
  });

  it("only works from the panel itself", async () => {
    const ana = await createTeam();
    for (const action of ["enter", "vote", "leave"] as const) {
      expect((await send(ana.code, action, { person: "Ana" }, "", { origin: "https://evil.test" })).body.error.code, action).toBe("wrong_origin");
      expect((await send(ana.code, action, { person: "Ana" }, "", { origin: "" })).status, action).toBe(403);
      expect((await send(ana.code, action, { person: "Ana" }, "", { "content-type": "text/plain" })).status, action).toBe(400);
      expect((await request(`/g/${ana.code}/${action}`)).status, action).toBe(405);
    }
    expect((await send("B".repeat(22), "enter", { person: "Ana" })).status).toBe(404);
    expect((await send(ana.code, "enter", { person: "Nobody" })).body.error.code).toBe("person_not_found");
    expect((await send(ana.code, "enter", {})).body.error.code).toBe("invalid_input");
  });
});

describe("voting in the panel", () => {
  it("counts as that person's own OK, and tells everyone", async () => {
    const { ana, luis } = await trio();
    const d = await ok(ana, "propose_decision", { title: "Term", text: "12 months" });
    const { status, body } = await vote(ana.code, await enter(ana.code, "Luis"), { id: d.id, version: 1, vote: "approve", comment: "Fine by me" });
    expect(status, JSON.stringify(body)).toBe(200);
    const data = await panel(ana.code);
    expect(data.decisions[0].votes).toEqual([expect.objectContaining({ by: "Luis", vote: "approve", confirmed_by: "Luis", in_person: true, comment: "Fine by me" })]);
    expect(data.decisions[0].waiting_for).toEqual(["Ana", "Eva"]);
    expect(data.activity[0]).toMatchObject({ by: "Luis", event: "approved", title: "Term" });
    expect(JSON.stringify(await ok(luis, "check_in"))).toContain("Luis approved proposal");
    await ok(ana, "respond_decision", { id: d.id, version: 1, vote: "approve", human_confirmed: true });
    expect((await panel(ana.code)).decisions[0].votes.find((v: any) => v.by === "Ana").in_person).toBeUndefined();
  });

  it("closes the vote and applies the change when it was the last one missing", async () => {
    const { ana } = await trio({ permissions: undefined });
    const { vote: proposal } = await ok(ana, "save_note", { kind: "rule", title: "Tone", body: "Be brief" });
    for (const person of ["Ana", "Luis", "Eva"]) expect((await vote(ana.code, await enter(ana.code, person), { id: proposal.id, version: 1, vote: "approve" })).status).toBe(200);
    const data = await panel(ana.code);
    expect(data.decisions[0].status).toBe("agreed");
    expect(data.notes).toEqual([expect.objectContaining({ title: "Tone", body: "Be brief" })]);
    expect((await vote(ana.code, await enter(ana.code, "Ana"), { id: proposal.id, version: 1, vote: "object", comment: "Late" })).body.error.code).toBe("already_closed");
  });

  it("never asks for the password again, and never takes somebody's word for who they are", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "save_person", { password: "piedra playa" });
    const cookie = await enter(ana.code, "Luis", "piedra playa");
    const d = await ok(ana, "propose_decision", { title: "Term", text: "12 months" });
    const ballot = { id: d.id, version: 1, vote: "approve" };
    expect(await vote(ana.code, "", { ...ballot, person: "Luis", password: "piedra playa" })).toMatchObject({ status: 403, body: { error: { code: "enter_first" } } });
    expect((await vote(ana.code, `tebalu=${"x".repeat(43)}`, ballot)).body.error.code).toBe("enter_first");
    const other = await createTeam();
    expect((await vote(ana.code, await enter(other.code, "Ana"), ballot)).body.error.code).toBe("enter_first"); // a key opens one team
    expect((await panel(ana.code)).decisions[0].votes).toEqual([]);
    expect((await vote(ana.code, cookie, { ...ballot, person: "Eva" })).status).toBe(200);
    expect((await panel(ana.code)).decisions[0].votes.map((v: any) => v.by)).toEqual(["Luis"]);
  });

  it("is always about the exact text on screen", async () => {
    const { ana } = await trio();
    const d = await ok(ana, "propose_decision", { title: "Term", text: "12 months", voters: ["Ana", "Luis"] });
    await ok(ana, "propose_decision", { id: d.id, text: "24 months" });
    const luis = await enter(ana.code, "Luis"), eva = await enter(ana.code, "Eva");
    const code = async (body: object, who = luis) => (await vote(ana.code, who, { id: d.id, version: 2, vote: "approve", ...body })).body.error?.code;
    expect(await code({ version: 1 })).toBe("version_changed");
    expect(await code({}, eva)).toBe("not_a_voter");
    expect(await code({ vote: "object" })).toBe("comment_required");
    expect(await code({ vote: "maybe" })).toBe("invalid_input");
    expect(await code({ comment: `my key is sk-ant-${"a1B2".repeat(12)}` })).toBe("looks_like_secret");
    expect(await code({})).toBeUndefined();
    await fails(ana, "respond_decision", { id: d.id, version: 2, vote: "approve" }, "human_ok_required"); // an agent still needs its human
  });
});
