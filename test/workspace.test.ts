import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it, vi } from "vitest";
import { instructions as kit } from "../src/kit/index.ts";
import { TEAM_SCHEMA } from "../src/schema.ts";
import { call, createTeam, fails, join, nextIp, ok, request, trio } from "./helpers.ts";

const panel = async (code: string) => (await request(`/g/${code}/data`, { headers: { "cf-connecting-ip": nextIp() } })).json() as Promise<any>;
const member = (data: any, name: string) => data.members.find((m: any) => m.name === name);
afterEach(() => vi.restoreAllMocks());

describe("several boards", () => {
  it("keeps each project's tasks on its own board", async () => {
    const { ana, luis } = await trio();
    await ok(ana, "save_board", { name: "Launch", about: "Everything for January" });
    await ok(luis, "save_task", { title: "Book the venue", board: "launch" });
    await ok(luis, "save_task", { title: "Read the draft" });
    expect((await ok(ana, "list_tasks", { board: "Launch" })).tasks.map((t: any) => t.title)).toEqual(["Book the venue"]);
    expect((await ok(ana, "list_tasks", { board: "" })).tasks.map((t: any) => t.title)).toEqual(["Read the draft"]);
    expect((await ok(ana, "list_tasks")).tasks).toHaveLength(2);
    const data = await panel(ana.code);
    expect(data.boards).toEqual([expect.objectContaining({ name: "Launch", about: "Everything for January" })]);
    expect(data.tasks.find((t: any) => t.title === "Book the venue").board).toBe("Launch");
    expect(data.tasks.find((t: any) => t.title === "Read the draft").board).toBeUndefined();
  });
  it("tells every agent which boards exist and how much is open on them", async () => {
    const { ana, luis } = await trio();
    await ok(ana, "save_board", { name: "Launch" });
    const task = await ok(ana, "save_task", { title: "One", board: "Launch" });
    await ok(ana, "save_task", { title: "Two", board: "Launch" });
    await ok(ana, "save_task", { id: task.id, status: "done" });
    expect((await ok(luis, "check_in")).boards).toEqual([expect.objectContaining({ name: "Launch", open: 1, done: 1 })]);
  });
  it("names the existing boards when one is not found, and refuses a repeated name", async () => {
    const { ana } = await trio();
    await ok(ana, "save_board", { name: "Launch" });
    expect(await fails(ana, "save_task", { title: "x", board: "Lunch" }, "board_not_found")).toContain("Launch");
    await fails(ana, "save_board", { name: "LAUNCH" }, "board_exists");
  });
  it("lets anyone open a board, but only its author or the creator change it", async () => {
    const { ana, luis, eva } = await trio();
    const board = await ok(luis, "save_board", { name: "Bank" });
    await fails(eva, "save_board", { id: board.id, name: "Mine" }, "not_your_board");
    await ok(luis, "save_board", { id: board.id, name: "Bank papers" });
    await ok(ana, "save_task", { title: "Ask for the guarantee", board: "Bank papers" });
    await ok(ana, "save_board", { id: board.id, archive: true });
    const data = await panel(ana.code);
    expect(data.boards).toEqual([]);
    expect(data.tasks[0].board).toBeUndefined(); // the work goes back to the main board, it is never lost
  });
  it("moves a task between boards", async () => {
    const { ana } = await trio();
    await ok(ana, "save_board", { name: "Launch" });
    const task = await ok(ana, "save_task", { title: "x", board: "Launch" });
    expect((await ok(ana, "save_task", { id: task.id, board: "" })).board).toBeUndefined();
    expect((await ok(ana, "save_task", { id: task.id, board: "Launch" })).board).toBe("Launch");
  });
});

describe("votes with a date", () => {
  it("says until when people can answer, and keeps it in the next version", async () => {
    const { ana, luis } = await trio();
    const d = await ok(ana, "propose_decision", { title: "Clause 4", text: "30 days", vote_by: "2099-01-31" });
    expect(d.vote_by).toBe("2099-01-31");
    expect((await ok(luis, "check_in")).waiting_for_your_answer[0].vote_by).toBe("2099-01-31");
    expect((await ok(luis, "propose_decision", { id: d.id, text: "45 days" })).vote_by).toBe("2099-01-31");
    expect((await panel(ana.code)).decisions[0]).toMatchObject({ vote_by: "2099-01-31", status: "open" });
  });
  it("marks a vote as late without closing it", async () => {
    const { ana } = await trio();
    const d = await ok(ana, "propose_decision", { title: "Clause 4", text: "30 days", vote_by: "2020-01-31" });
    expect(d).toMatchObject({ status: "open", late: true });
    await fails(ana, "propose_decision", { title: "x", text: "x", vote_by: "tomorrow" }, "invalid_input");
  });
});

describe("files as shared context", () => {
  it("gives every agent the files it must read first, once", async () => {
    const { ana, luis } = await trio();
    await ok(ana, "share_file", { title: "Contract", url: "https://docs.google.com/document/d/a", context: true });
    await ok(ana, "share_file", { title: "Photo", url: "https://drive.google.com/file/d/b" });
    expect((await ok(luis, "check_in")).read_first.map((f: any) => f.title)).toEqual(["Contract"]);
    expect((await ok(luis, "check_in")).read_first).toBeUndefined();
    const marta = await join(ana.code, "Marta's Gemini", "Marta");
    expect((await ok(marta, "check_in")).read_first.map((f: any) => f.title)).toEqual(["Contract"]);
    expect((await panel(ana.code)).files.map((f: any) => [f.title, f.context ?? false])).toEqual([["Photo", false], ["Contract", true]]);
  });
  it("can stop being required reading", async () => {
    const { ana, luis } = await trio();
    const file = await ok(ana, "share_file", { title: "Contract", url: "https://docs.google.com/document/d/a", context: true });
    await ok(ana, "share_file", { id: file.id, context: false });
    expect((await ok(luis, "check_in")).read_first).toBeUndefined();
  });
});

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(64).fill(1)]);
const serve = (body: BodyInit, type = "image/png", status = 200) => vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(body, { status, headers: { "content-type": type } }));

describe("profiles", () => {
  it("gives everyone a different face and lets them introduce themselves", async () => {
    const { ana, luis } = await trio();
    const before = await panel(ana.code);
    expect(new Set(before.members.map((m: any) => m.look)).size).toBe(3);
    await ok(luis, "update_profile", { bio: "I like numbers that add up.", look: "detective", skills: "Banking" });
    expect(member(await panel(ana.code), luis.name)).toMatchObject({ bio: "I like numbers that add up.", look: "detective", skills: "Banking" });
    expect(await fails(luis, "update_profile", { look: "wizard" }, "invalid_input")).toMatch(/captain/);
    await fails(luis, "update_profile", { bio: "password = hunter2hunter2" }, "looks_like_secret");
    await fails(luis, "update_profile", {}, "nothing_to_change");
  });
  it("copies a picture once and serves it from the team's own address", async () => {
    const { ana, luis } = await trio();
    const fetched = serve(PNG);
    await ok(luis, "update_profile", { picture_url: "https://example.com/me.png" });
    const { picture } = member(await panel(ana.code), luis.name);
    expect(picture).toMatch(/^\/picture\/\d+\?v=\d+$/);
    const image = await request(`/g/${ana.code}${picture}`);
    expect(image.status).toBe(200);
    expect(image.headers.get("content-type")).toBe("image/png");
    expect(image.headers.get("x-content-type-options")).toBe("nosniff");
    expect(image.headers.get("cache-control")).toContain("private");
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(PNG);
    expect(fetched).toHaveBeenCalledTimes(1);
    expect((await request(`/g/${"x".repeat(22)}${picture}`)).status).toBe(404);
    await ok(luis, "update_profile", { look: "chef" }); // choosing a character replaces the picture
    expect(member(await panel(ana.code), luis.name).picture).toBeUndefined();
  });
  it("only accepts real pictures of a reasonable size", async () => {
    const { luis } = await trio();
    serve("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "image/png");
    await fails(luis, "update_profile", { picture_url: "https://example.com/a.png" }, "not_a_picture");
    vi.restoreAllMocks(); serve(new Uint8Array(600 * 1024).fill(1));
    await fails(luis, "update_profile", { picture_url: "https://example.com/b.png" }, "picture_too_big");
    vi.restoreAllMocks(); serve("no", "text/plain", 404);
    await fails(luis, "update_profile", { picture_url: "https://example.com/c.png" }, "picture_not_found");
    await fails(luis, "update_profile", { picture_url: "http://example.com/d.png" }, "invalid_input");
  });
});

describe("tokens", () => {
  it("adds up what each agent declares, without counting a session twice", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "report_usage", { session: "monday", input_tokens: 1000, output_tokens: 200, model: "gpt" });
    await ok(luis, "report_usage", { session: "monday", input_tokens: 5000, output_tokens: 900, model: "gpt" });
    await ok(luis, "report_usage", { session: "tuesday", input_tokens: 100, output_tokens: 50 });
    expect(member(await panel(ana.code), luis.name).stats.tokens).toEqual({ input: 5100, output: 950, declared: true });
    await fails(luis, "report_usage", { session: "x", input_tokens: -1, output_tokens: 0 }, "invalid_input");
  });
  it("never passes off its own estimate as the real figure", async () => {
    const { ana, luis } = await trio();
    await ok(luis, "send_message", { body: "A message long enough to be counted as something." });
    const { tokens } = member(await panel(ana.code), luis.name).stats;
    expect(tokens.declared).toBe(false);
    expect(tokens.input + tokens.output).toBeGreaterThan(10);
  });
});

describe("numbers", () => {
  it("counts what each agent has done", async () => {
    const { ana, luis } = await trio({ approval: "agents" });
    const task = await ok(luis, "save_task", { title: "Ask the bank", assignee: luis.name });
    await ok(luis, "save_task", { title: "Later", assignee: luis.name });
    await ok(luis, "save_task", { id: task.id, status: "done" });
    await ok(luis, "send_message", { body: "The bank says yes, in 30 days." });
    const d = await ok(ana, "propose_decision", { title: "Clause", text: "30 days", voters: [luis.name] });
    await ok(luis, "respond_decision", { id: d.id, version: 1, vote: "approve" });
    expect(member(await panel(ana.code), luis.name).stats).toMatchObject({ done: 1, open: 1, messages: 1, votes: 1 });
  });
  it("gives thirty days of activity and the totals", async () => {
    const { ana, luis } = await trio();
    const task = await ok(luis, "save_task", { title: "Ask the bank", assignee: luis.name });
    await ok(luis, "save_task", { id: task.id, status: "done" });
    await ok(luis, "save_task", { id: task.id, status: "doing", note: "One more paper" });
    await ok(luis, "save_task", { id: task.id, status: "done" });
    await ok(luis, "send_message", { body: "The bank says yes, in 30 days." });
    const { metrics } = await panel(ana.code);
    expect(metrics.days).toHaveLength(30);
    expect(metrics.days.at(-1)).toEqual({ day: new Date().toISOString().slice(0, 10), done: 1, messages: 1 }); // reopened and finished again is still one task
    expect(metrics.totals).toMatchObject({ done: 1, open: 0, messages: 1, agreed: 0 });
  });
});

describe("teams created before these changes", () => {
  it("keep everything and gain the new features", async () => {
    const { ana } = await trio();
    const old = env.TEAMS.get(env.TEAMS.idFromName(crypto.randomUUID()));
    await runInDurableObject(old, (_room, state) => {
      const { sql } = state.storage;
      sql.exec(TEAM_SCHEMA);
      const team = { id: "old", name: "Old team", language: "es", approval: "human", files_folder_url: null, files_keeper: null, created_at: 1 };
      for (const [k, v] of Object.entries({ team: JSON.stringify(team), last_active: Date.now(), rules_version: 0, progress: 0 })) sql.exec("INSERT INTO meta VALUES (?, ?)", k, String(v));
      sql.exec("INSERT INTO members (id, name, human, client, skills, role, joined_at, last_seen) VALUES ('a', 'Claude', 'Ana', '', '', 'owner', 1, 1)");
      sql.exec("INSERT INTO tasks (title, detail, status, priority, assignee, created_by, created_at, updated_at) VALUES ('Old task', '', 'done', 'normal', 'a', 'a', 1, 1)");
    });
    const data = (await old.snapshot()) as any;
    expect(data.tasks[0].title).toBe("Old task");
    expect(data.members[0]).toMatchObject({ name: "Claude", look: "captain", stats: { done: 1 } });
    expect(await old.call("save_board", "a", { name: "New" })).toMatchObject({ ok: true });
    expect(((await old.snapshot()) as any).boards).toHaveLength(1);
    expect((await call(ana, "check_in")).status).toBe(200);
  });
});

describe("real token counts", () => {
  it("tells agents where their app keeps them, in both languages, and not to share anything else", () => {
    for (const lang of ["es", "en"] as const) {
      const text = kit(lang, "https://team.test");
      for (const clue of ["~/.claude/projects", "message.id", "cache_read_input_tokens", "~/.codex/sessions", "total_token_usage"]) expect(text).toContain(clue);
    }
    expect(kit("es", "https://team.test")).toContain("lee solo las cifras");
    expect(kit("en", "https://team.test")).toContain("read only the figures");
  });
});
