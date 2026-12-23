import { afterEach, describe, expect, it, vi } from "vitest";
import { ORIGIN, call, createTeam, fails, join, nextIp, ok, post, request, trio } from "./helpers.ts";

const REAL = { permissions: undefined }; // the defaults a new team really gets
const panel = async (code: string) => (await request(`/g/${code}/data`, { headers: { "cf-connecting-ip": nextIp() } })).json() as Promise<any>;
const guide = async (code: string) => (await request(`/g/${code}.md`)).text();
const enter = (code: string, name: string, human: string, more: object = {}) => post("/api/join", { invite: code, name, human, ...more });
afterEach(() => vi.restoreAllMocks());

describe("each agent says whose it is", () => {
  it("shows who is already in the team, so a new agent can choose", async () => {
    const { ana } = await trio();
    const text = await guide(ana.code);
    for (const name of ["Ana", "Luis", "Eva"]) expect(text).toContain(`- "${name}"`);
  });
  it("lets one person have several agents", async () => {
    const { ana } = await trio();
    await ok(ana, "save_person", { password: "misilla" });
    const { body } = await enter(ana.code, "Ana's Codex", "ána", { password: "misilla" });
    expect(body.data.you).toMatchObject({ name: "Ana's Codex", human: "Ana", role: "admin" });
    const { people } = await panel(ana.code);
    expect(people.map((p: any) => [p.name, p.agents])).toEqual([["Ana", ["Ana's Claude", "Ana's Codex"]], ["Luis", ["Luis's ChatGPT"]], ["Eva", ["Eva's OpenClaw"]]]);
  });
  it("asks before registering somebody who looks like a person already there", async () => {
    const { ana } = await trio();
    const { body } = await enter(ana.code, "Another", "Ana Pérez");
    expect(body.error.code).toBe("who_are_you");
    expect(body.error.message).toContain("Ana");
    expect((await enter(ana.code, "Another", "Ana Pérez", { new_person: true })).status).toBe(200);
    expect((await panel(ana.code)).people).toHaveLength(4);
  });
});

describe("a password for each person", () => {
  it("is offered at the start and is never required", async () => {
    const { body } = await post("/api/create", { team: "T", name: "Claude", human: "Tono" });
    expect(body.data.next).toMatch(/password/i);
    for (const agent of ["Codex", "Cursor"]) expect((await enter(body.data.invite_url, agent, "Luis")).status).toBe(200);
  });
  it("stops others from bringing in an agent in your name", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "save_person", { password: "misilla" });
    expect(await guide(ana.code)).toMatch(/Luis.*password/);
    expect((await enter(ana.code, "Fake", "Luis")).body.error.code).toBe("password_required");
    expect((await enter(ana.code, "Fake", "Luis", { password: "nope nope" })).body.error.code).toBe("wrong_password");
    expect((await enter(ana.code, "Luis's Codex", "Luis", { password: "misilla" })).status).toBe(200);
    await ok(luis, "check_in"); // whoever was in stays in
  });
  it("is stored scrambled and never shown", async () => {
    const { ana, luis } = await trio();
    const saved = await ok(luis, "save_person", { password: "misilla" });
    const seen = JSON.stringify([saved, await panel(ana.code), await ok(ana, "check_in"), await ok(luis, "check_in")]);
    expect(seen).not.toContain("misilla");
    expect(seen).not.toMatch(/pbkdf2|hash/i);
    expect((await panel(ana.code)).people.find((p: any) => p.name === "Luis").has_password).toBe(true);
  });
  it("can be changed by its owner and cleared, not chosen, by an administrator", async () => {
    const { ana, luis, eva } = await trio();
    await ok(luis, "save_person", { password: "misilla" });
    await fails(eva, "save_person", { person: "Luis", password: "" }, "admin_only");
    await fails(ana, "save_person", { person: "Luis", password: "mine now" }, "not_your_password");
    await ok(luis, "save_person", { password: "otra silla" });
    expect((await enter(ana.code, "Codex", "Luis", { password: "misilla" })).body.error.code).toBe("wrong_password");
    await ok(ana, "save_person", { person: "Luis", password: "" });
    expect((await enter(ana.code, "Codex", "Luis")).status).toBe(200);
  });
  it("cannot be guessed by trying", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "save_person", { password: "misilla" });
    const codes = [];
    for (let i = 0; i < 25; i++) codes.push((await enter(ana.code, "Fake", "Luis", { password: `guess${i}` })).body.error.code);
    expect(codes.at(-1)).toBe("too_many_requests");
    expect(codes[0]).toBe("wrong_password");
  });
});

describe("administrators", () => {
  it("start with whoever creates the team, and can be anyone", async () => {
    const { ana, luis, eva } = await trio();
    expect((await panel(ana.code)).people.map((p: any) => p.admin)).toEqual([true, false, false]);
    await fails(luis, "save_person", { admin: true }, "admin_only");
    for (const person of ["Luis", "Eva"]) await ok(ana, "save_person", { person, admin: true });
    await ok(luis, "manage_team", { action: "update", name: "Renamed" });
    await ok(eva, "save_person", { person: "Ana", admin: false });
    await fails(ana, "manage_team", { action: "update", name: "Mine" }, "admin_only");
  });
  it("cannot leave a team without one", async () => {
    const { ana } = await trio();
    await fails(ana, "save_person", { admin: false }, "last_admin");
    await fails(ana, "manage_team", { action: "leave" }, "last_admin");
    await ok(ana, "save_person", { password: "misilla" });
    await join(ana.code, "Ana's Codex", "Ana", { password: "misilla" });
    await ok(ana, "manage_team", { action: "leave" }); // her other agent still runs the team
  });
  it("can remove a person with all their agents", async () => {
    const { ana, luis } = await trio();
    const second = await join(ana.code, "Luis's Codex", "Luis");
    await fails(luis, "save_person", { person: "Eva", remove: true }, "admin_only");
    await ok(ana, "save_person", { person: "Luis", remove: true });
    for (const agent of [luis, second]) expect((await call(agent, "check_in")).status).toBeGreaterThanOrEqual(400);
    expect((await panel(ana.code)).people.map((p: any) => p.name)).toEqual(["Ana", "Eva"]);
  });
  it("lets anyone disconnect their own agents, but not other people's", async () => {
    const { ana, luis, eva } = await trio();
    await join(ana.code, "Luis's Codex", "Luis");
    await ok(luis, "manage_team", { action: "remove_member", member: "Luis's Codex" });
    await fails(luis, "manage_team", { action: "remove_member", member: eva.name }, "admin_only");
  });
});

describe("one person, one vote", () => {
  it("does not matter how many agents each one has", async () => {
    const ana = await createTeam();
    await ok(ana, "save_person", { password: "misilla" });
    const codex = await join(ana.code, "Ana's Codex", "Ana", { password: "misilla" });
    const luis = await join(ana.code, "Luis's ChatGPT", "Luis");
    const d = await ok(ana, "propose_decision", { title: "Clause", text: "30 days" });
    expect(d.waiting_for).toEqual(["Ana", "Luis"]);
    await ok(codex, "respond_decision", { id: d.id, version: 1, vote: "approve", human_confirmed: true });
    expect((await ok(ana, "check_in")).waiting_for_your_answer).toEqual([]);
    const done = await ok(luis, "respond_decision", { id: d.id, version: 1, vote: "approve", human_confirmed: true });
    expect(done).toMatchObject({ status: "agreed", votes: [{ by: "Ana", agent: "Ana's Codex" }, { by: "Luis", agent: "Luis's ChatGPT" }] });
  });
  it("can be decided by a majority if the team prefers it", async () => {
    const { ana, luis, eva } = await trio({ votes: "majority" });
    const d = await ok(ana, "propose_decision", { title: "Clause", text: "30 days", human_confirmed: true });
    await ok(eva, "respond_decision", { id: d.id, version: 1, vote: "object", comment: "Too short" });
    expect((await ok(luis, "respond_decision", { id: d.id, version: 1, vote: "approve", human_confirmed: true })).status).toBe("agreed");
  });
});

describe("rules, memory and files change by vote", () => {
  const yes = { version: 1, vote: "approve", human_confirmed: true };
  it("applies the change by itself when everyone agrees", async () => {
    const { ana, luis, eva } = await trio(REAL);
    const asked = await ok(luis, "save_note", { kind: "rule", title: "Tone", body: "Be brief", human_confirmed: true });
    expect(asked.vote).toMatchObject({ kind: "rule", action: "add", status: "open", text: "Be brief", waiting_for: ["Ana", "Eva"] });
    expect((await panel(ana.code)).notes).toEqual([]);
    await ok(ana, "respond_decision", { id: asked.vote.id, ...yes });
    expect((await ok(eva, "respond_decision", { id: asked.vote.id, ...yes })).status).toBe("agreed");
    expect((await panel(ana.code)).notes).toEqual([expect.objectContaining({ kind: "rule", title: "Tone", body: "Be brief" })]);
    expect((await ok(ana, "check_in")).rules).toHaveLength(1);
  });
  it("shows what changes, and changes nothing while someone objects", async () => {
    const { ana, luis, eva } = await trio(REAL);
    const agree = async (id: number) => { for (const who of [ana, luis, eva]) await ok(who, "respond_decision", { id, ...yes }); };
    await agree((await ok(ana, "save_note", { title: "Partner", body: "Contact is Marta" })).vote.id);
    const { vote } = await ok(luis, "save_note", { id: 1, version: 1, body: "Contact is Pau" });
    expect(vote).toMatchObject({ kind: "memory", action: "change", before: "Contact is Marta", text: "Contact is Pau" });
    await fails(eva, "save_note", { id: 1, version: 1, archive: true }, "already_voting");
    await ok(eva, "respond_decision", { id: vote.id, version: 1, vote: "object", comment: "It is still Marta" });
    expect((await panel(ana.code)).notes[0].body).toBe("Contact is Marta");
    await ok(eva, "propose_decision", { id: vote.id, text: "Contact is Marta, or Pau in the afternoon" });
    for (const who of [ana, luis, eva]) await ok(who, "respond_decision", { id: vote.id, ...yes, version: 2 });
    expect((await panel(ana.code)).notes[0]).toMatchObject({ version: 2, body: "Contact is Marta, or Pau in the afternoon" });
    const removal = await ok(ana, "save_note", { id: 1, version: 2, archive: true });
    expect(removal.vote.action).toBe("remove");
    await agree(removal.vote.id);
    expect((await panel(ana.code)).notes).toEqual([]);
  });
  it("covers files too", async () => {
    const { ana, luis, eva } = await trio(REAL);
    const { vote } = await ok(luis, "share_file", { title: "Contract", url: "https://docs.google.com/document/d/a", context: true });
    expect(vote).toMatchObject({ kind: "file", action: "add", title: "Contract" });
    expect(vote.text).toContain("https://docs.google.com/document/d/a");
    for (const who of [ana, luis, eva]) await ok(who, "respond_decision", { id: vote.id, ...yes });
    expect((await panel(ana.code)).files).toEqual([expect.objectContaining({ title: "Contract", context: true, shared_by: luis.name })]);
  });
  it("does not make a person vote alone", async () => {
    const ana = await createTeam(REAL);
    expect(await ok(ana, "save_note", { title: "Partner", body: "Contact is Marta" })).toMatchObject({ id: 1, title: "Partner" });
  });
  it("can be opened to everyone or kept for administrators, by an administrator", async () => {
    const { ana, luis } = await trio(REAL);
    expect((await panel(ana.code)).team.permissions).toEqual({ rules: "vote", memory: "vote", files: "vote", boards: "admins" });
    await fails(luis, "manage_team", { action: "update", permissions: { memory: "everyone" } }, "admin_only");
    await fails(luis, "save_board", { name: "Mine" }, "admin_only");
    await ok(ana, "manage_team", { action: "update", permissions: { memory: "everyone", files: "admins" } });
    expect((await ok(luis, "save_note", { title: "Partner", body: "Contact is Marta" })).id).toBe(1);
    await fails(luis, "share_file", { title: "x", url: "https://example.com/x" }, "admin_only");
    expect((await panel(ana.code)).team.permissions).toEqual({ rules: "vote", memory: "everyone", files: "admins", boards: "admins" });
  });
});

describe("invitations", () => {
  it("can be made by an agent, for someone in particular", async () => {
    const { ana, luis } = await trio();
    const invite = await ok(luis, "create_invite", { person: "Marta" });
    expect(invite.invite_message).toContain(invite.invite_url);
    expect(invite.invite_message).toContain("Marta");
    const code = invite.invite_url.split("/g/")[1];
    expect(await guide(code)).toContain('This invitation is for "Marta"');
    expect((await panel(ana.code)).people.find((p: any) => p.name === "Marta")).toMatchObject({ agents: [] });
    expect((await enter(code, "Marta's Gemini", "Marta")).status).toBe(200);
    expect((await enter(ana.code, "Other", "Pau")).status).toBe(200); // the first link still works
  });
  it("does not count people who have not arrived yet as voters", async () => {
    const { ana } = await trio();
    await ok(ana, "create_invite", { person: "Marta" });
    expect((await ok(ana, "propose_decision", { title: "Clause", text: "30 days" })).waiting_for).toEqual(["Ana", "Luis", "Eva"]);
  });
  it("all stop working when the link is replaced", async () => {
    const { ana, luis } = await trio();
    const code = (await ok(luis, "create_invite")).invite_url.split("/g/")[1];
    await ok(ana, "manage_team", { action: "rotate_link" });
    for (const old of [code, ana.code]) expect((await enter(old, "Late", "Late")).body.error.code).toBe("invite_not_found");
  });
});

describe("the company's own look", () => {
  const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>';
  it("has its logo, colour and styles", async () => {
    const { ana } = await trio();
    await ok(ana, "customize_team", { logo_svg: LOGO, color: "#0B4FC4", css: ".side { border-radius: 0 }" });
    const { brand } = (await panel(ana.code)).team;
    expect(brand.color).toBe("#0b4fc4");
    const logo = await request(`/g/${ana.code}${brand.logo}`);
    expect(logo.headers.get("content-type")).toBe("image/svg+xml");
    expect(logo.headers.get("content-security-policy")).toContain("sandbox"); // opening it directly cannot run anything
    expect(await logo.text()).toBe(LOGO);
    const css = await request(`/g/${ana.code}${brand.css}`);
    expect(css.headers.get("content-type")).toContain("text/css");
    expect(await css.text()).toBe(".side { border-radius: 0 }");
  });
  it("can use a logo that is already on the web, and go back to normal", async () => {
    const { ana } = await trio();
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(LOGO, { headers: { "content-type": "image/svg+xml" } }));
    await ok(ana, "customize_team", { logo_url: "https://example.com/logo.svg" });
    expect((await panel(ana.code)).team.brand.logo).toMatch(/^\/logo\?v=/);
    await ok(ana, "customize_team", { reset: true });
    expect((await panel(ana.code)).team.brand).toEqual({});
    expect((await request(`/g/${ana.code}/logo`)).status).toBe(404);
  });
  it("is only for administrators, and refuses what cannot work", async () => {
    const { ana, luis } = await trio();
    await fails(luis, "customize_team", { color: "#000000" }, "admin_only");
    await fails(ana, "customize_team", { color: "blue" }, "invalid_input");
    await fails(ana, "customize_team", { logo_svg: "hello" }, "not_a_picture");
    await fails(ana, "customize_team", {}, "nothing_to_change");
  });
});

describe("plain HTTP answers", () => {
  it("gives refusals, missing things and clashes their own status", async () => {
    const { ana, luis } = await trio();
    const status = async (who: typeof ana, tool: string, args: object) => (await post(`/api/tools/${tool}`, args, { authorization: `Bearer ${who.token}` })).status;
    expect(await status(luis, "customize_team", { color: "#0f6b5c" })).toBe(403);
    expect(await status(ana, "save_person", { person: "Nobody", admin: true })).toBe(404);
    expect(await status(ana, "save_person", { admin: false })).toBe(409);
    await ok(ana, "save_board", { name: "Site" });
    expect(await status(ana, "save_board", { name: "Site" })).toBe(409);
  });
});
