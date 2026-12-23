import { describe, expect, it } from "vitest";
import { createTeam, fails, nextIp, ok, ORIGIN, request, trio } from "./helpers.ts";

/** What the panel sends when a person presses "I agree" or "I want a change". */
async function vote(code: string, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  const response = await request(`/g/${code}/vote`, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": nextIp(), ...headers }, body: JSON.stringify(body) });
  return { status: response.status, body: (await response.json()) as any };
}
const panel = async (code: string) => (await (await request(`/g/${code}/data`)).json()) as any;

describe("voting in the panel", () => {
  it("counts as that person's own OK, and tells everyone", async () => {
    const { ana, luis } = await trio();
    const d = await ok(ana, "propose_decision", { title: "Term", text: "12 months" });
    const { status, body } = await vote(ana.code, { person: "Luis", id: d.id, version: 1, vote: "approve", comment: "Fine by me" });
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
    for (const person of ["Ana", "Luis", "Eva"]) expect((await vote(ana.code, { person, id: proposal.id, version: 1, vote: "approve" })).status).toBe(200);
    const data = await panel(ana.code);
    expect(data.decisions[0].status).toBe("agreed");
    expect(data.notes).toEqual([expect.objectContaining({ title: "Tone", body: "Be brief" })]);
    expect((await vote(ana.code, { person: "Ana", id: proposal.id, version: 1, vote: "object", comment: "Late" })).body.error.code).toBe("already_closed");
  });

  it("asks for the password of whoever has one, and right answers never lock them out", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "save_person", { password: "piedra playa" });
    const d = await ok(ana, "propose_decision", { title: "Term", text: "12 months" });
    const cast = (password?: string) => vote(ana.code, { person: "Luis", password, id: d.id, version: 1, vote: "approve" });
    expect(await cast()).toMatchObject({ status: 403, body: { error: { code: "password_required" } } });
    expect(await cast("otra")).toMatchObject({ status: 403, body: { error: { code: "wrong_password" } } });
    expect((await panel(ana.code)).decisions[0].votes).toEqual([]);
    for (let i = 0; i < 22; i++) expect((await cast("piedra playa")).status).toBe(200);
    for (let i = 0; i < 19; i++) await cast("otra");
    expect(await cast("piedra playa")).toMatchObject({ status: 429, body: { error: { code: "too_many_requests" } } });
  });

  it("counts every guess, also the ones sent at the same time", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "save_person", { password: "piedra playa" });
    const d = await ok(ana, "propose_decision", { title: "Term", text: "12 months" });
    const guesses = await Promise.all(Array.from({ length: 40 }, (_, i) => vote(ana.code, { person: "Luis", password: `guess ${i}`, id: d.id, version: 1, vote: "approve" })));
    expect(guesses.filter((g) => g.body.error.code === "wrong_password")).toHaveLength(20);
    expect(guesses.filter((g) => g.body.error.code === "too_many_requests")).toHaveLength(20);
  });

  it("is always about the exact text on screen", async () => {
    const { ana } = await trio();
    const d = await ok(ana, "propose_decision", { title: "Term", text: "12 months", voters: ["Ana", "Luis"] });
    await ok(ana, "propose_decision", { id: d.id, text: "24 months" });
    const code = async (body: object) => (await vote(ana.code, { person: "Luis", id: d.id, version: 2, vote: "approve", ...body })).body.error?.code;
    expect(await code({ version: 1 })).toBe("version_changed");
    expect(await code({ person: "Eva" })).toBe("not_a_voter");
    expect(await code({ person: "Nobody" })).toBe("person_not_found");
    expect(await code({ vote: "object" })).toBe("comment_required");
    expect(await code({ vote: "maybe" })).toBe("invalid_input");
    expect(await code({ comment: `my key is sk-ant-${"a1B2".repeat(12)}` })).toBe("looks_like_secret");
    expect(await code({})).toBeUndefined();
  });

  it("only takes votes from the panel itself, and nothing else can be changed there", async () => {
    const ana = await createTeam();
    const d = await ok(ana, "propose_decision", { title: "Term", text: "12 months" });
    const body = { person: "Ana", id: d.id, version: 1, vote: "approve" };
    expect((await vote(ana.code, body, { origin: "https://evil.test" })).status).toBe(403);
    expect((await vote(ana.code, body, { origin: "" })).status).toBe(403);
    expect((await vote(ana.code, body, { "content-type": "text/plain" })).status).toBe(400);
    expect((await vote("B".repeat(22), body)).status).toBe(404);
    expect((await request(`/g/${ana.code}/vote`)).status).toBe(405);
    expect((await panel(ana.code)).decisions[0].votes).toEqual([]);
    await fails(ana, "respond_decision", { id: d.id, version: 1, vote: "approve" }, "human_ok_required"); // an agent still needs its human
  });
});
