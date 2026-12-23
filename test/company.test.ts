import { describe, expect, it } from "vitest";
import { fails, ok, request, trio } from "./helpers.ts";

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const LUIS = "Luis's ChatGPT", EVA = "Eva's OpenClaw", ANA = "Ana's Claude";

describe("areas and their leads", () => {
  it("are set up by the creator, and each lead looks after their own", async () => {
    const { ana, luis, eva } = await trio();
    await fails(luis, "save_area", { name: "Legal" }, "admin_only");
    const legal = await ok(ana, "save_area", { name: "Legal", about: "Contracts", lead: EVA });
    expect(legal).toMatchObject({ name: "Legal", about: "Contracts", lead: EVA });
    await fails(ana, "save_area", { name: "LEGAL" }, "area_exists");
    await ok(eva, "save_area", { id: legal.id, about: "Contracts and signatures" });
    await fails(eva, "save_area", { id: legal.id, lead: LUIS }, "admin_only");
    await fails(luis, "save_area", { id: legal.id, about: "Mine now" }, "admin_only");
    const checked = await ok(eva, "check_in");
    expect(checked.you.leads).toEqual(["Legal"]);
    expect(checked.areas).toEqual([{ id: legal.id, name: "Legal", about: "Contracts and signatures", lead: EVA }]);
  });

  it("show the lead what needs sorting out, and nobody else", async () => {
    const { ana, luis, eva } = await trio();
    await ok(ana, "save_area", { name: "Legal", lead: EVA });
    await ok(ana, "save_area", { name: "Sales", lead: LUIS });
    const free = await ok(ana, "save_task", { title: "Find a template", area: "legal" });
    const late = await ok(luis, "save_task", { title: "Read the draft", area: "Legal", assignee: LUIS, due: day(-2) });
    const stuck = await ok(luis, "save_task", { title: "Tax details", area: "Legal", assignee: LUIS });
    await ok(luis, "save_task", { id: stuck.id, status: "blocked", note: "Marta has not answered." });
    await ok(luis, "save_task", { title: "All good", area: "Legal", assignee: LUIS, due: day(5) });
    const managed = (await ok(eva, "check_in")).to_manage.map((t: any) => [t.id, t.why]);
    expect(managed.sort()).toEqual([[free.id, "unassigned"], [late.id, "overdue"], [stuck.id, "blocked"]].sort());
    expect((await ok(luis, "check_in")).to_manage).toBeUndefined();
  });

  it("let the lead hand out work inside the area, not outside it", async () => {
    const { ana, luis, eva } = await trio();
    await ok(ana, "save_area", { name: "Legal", lead: EVA });
    const inside = await ok(ana, "save_task", { title: "Clause 7", area: "Legal", assignee: ANA });
    const outside = await ok(ana, "save_task", { title: "Invoice", assignee: ANA });
    const moved = await ok(eva, "save_task", { id: inside.id, assignee: LUIS, reviewer: EVA, priority: "high" });
    expect(moved).toMatchObject({ assignee: LUIS, reviewer: EVA, priority: "high", area: "Legal" });
    await fails(eva, "save_task", { id: outside.id, assignee: LUIS }, "not_your_task");
    await fails(luis, "save_task", { id: outside.id, area: "Legal" }, "not_your_task");
    expect((await ok(luis, "check_in")).my_tasks.map((t: any) => t.id)).toEqual([inside.id]);
  });

  it("fall back to the creator when the lead leaves", async () => {
    const { ana, eva } = await trio();
    await ok(ana, "save_area", { name: "Legal", lead: EVA });
    const task = await ok(eva, "save_task", { title: "Clause 7", area: "Legal", assignee: EVA });
    await ok(ana, "manage_team", { action: "remove_member", member: EVA });
    const checked = await ok(ana, "check_in");
    expect(checked.areas[0].lead).toBeUndefined();
    expect(checked.to_manage.map((t: any) => [t.id, t.why])).toEqual([[task.id, "unassigned"]]);
  });

  it("must exist before they are used", async () => {
    const { ana } = await trio();
    await ok(ana, "save_area", { name: "Legal" });
    expect(await fails(ana, "save_task", { title: "x", area: "Marketing" }, "area_not_found")).toContain("Legal");
    const { id } = (await ok(ana, "check_in")).areas[0];
    const task = await ok(ana, "save_task", { title: "Kept", area: "Legal" });
    await ok(ana, "save_area", { id, archive: true });
    expect((await ok(ana, "check_in")).areas).toBeUndefined();
    expect((await ok(ana, "list_tasks", { id: task.id })).task.area).toBeUndefined();
  });
});

describe("a board everyone can follow", () => {
  it("puts the most important work first, then the closest date", async () => {
    const { ana } = await trio();
    for (const [title, priority, due] of [["low", "low", day(1)], ["later", "normal", day(9)], ["soon", "normal", day(2)], ["urgent", "high", undefined]] as const) {
      await ok(ana, "save_task", { title, priority, due, assignee: ANA });
    }
    expect((await ok(ana, "check_in")).my_tasks.map((t: any) => t.title)).toEqual(["urgent", "soon", "later", "low"]);
    expect((await ok(ana, "list_tasks", {})).tasks.map((t: any) => t.title)).toEqual(["urgent", "soon", "later", "low"]);
  });

  it("lets anyone comment, keeps the comment and tells those involved", async () => {
    const { ana, luis, eva } = await trio();
    const task = await ok(ana, "save_task", { title: "Clause 7", assignee: LUIS });
    await ok(luis, "check_in");
    await ok(luis, "save_task", { id: task.id, status: "blocked", note: "No answer from the bank." });
    const commented = await ok(eva, "save_task", { id: task.id, note: "The bank opens on Monday." });
    expect(commented).toMatchObject({ status: "blocked", note: "No answer from the bank." });
    await fails(eva, "save_task", { id: task.id, note: "I will rename it", title: "Other" }, "not_your_task");
    const { task: full } = await ok(ana, "list_tasks", { id: task.id });
    expect(full.history.at(-1)).toMatchObject({ by: EVA, comment: "The bank opens on Monday." });
    expect(JSON.stringify((await ok(luis, "check_in")).changes)).toContain("The bank opens on Monday.");
  });

  it("tells every agent who is busy with what", async () => {
    const { ana, luis, eva } = await trio();
    const task = await ok(luis, "save_task", { title: "Ask the bank", assignee: LUIS, status: "doing" });
    await ok(eva, "save_task", { title: "Not started", assignee: EVA });
    expect((await ok(ana, "check_in")).team_now).toEqual([{ who: LUIS, doing: [`#${task.id} Ask the bank`] }]);
  });

  it("can be filtered by area", async () => {
    const { ana } = await trio();
    await ok(ana, "save_area", { name: "Legal" });
    await ok(ana, "save_task", { title: "In", area: "Legal" });
    await ok(ana, "save_task", { title: "Out" });
    expect((await ok(ana, "list_tasks", { area: "legal" })).tasks.map((t: any) => t.title)).toEqual(["In"]);
  });
});

it("the panel gets areas, comments and the latest activity in order", async () => {
  const { ana, luis } = await trio();
  await ok(ana, "save_area", { name: "Legal", lead: LUIS });
  const task = await ok(ana, "save_task", { title: "Clause 7", area: "Legal", priority: "high", assignee: LUIS });
  await ok(luis, "save_task", { id: task.id, status: "doing" });
  await ok(luis, "save_task", { id: task.id, note: "Halfway there." });
  const decision = await ok(ana, "propose_decision", { title: "Clause 4", text: "45 days." });
  await ok(luis, "respond_decision", { id: decision.id, version: 1, vote: "approve", human_confirmed: true });
  await ok(ana, "share_file", { title: "Contract", url: "https://docs.google.com/document/d/x" });
  const data = (await (await request(`/g/${ana.code}/data`)).json()) as any;
  expect(data.areas).toEqual([{ id: 1, name: "Legal", lead: LUIS }]);
  expect(data.tasks[0]).toMatchObject({ area: "Legal", priority: "high" });
  expect(data.tasks[0].history.map((h: any) => h.comment ?? h.to)).toEqual(["todo", "doing", "Halfway there."]);
  const events = data.activity.map((a: any) => `${a.type}:${a.event}`);
  expect(events.slice(0, 6)).toEqual(["file:shared", "decision:approved", "decision:proposed", "task:comment", "task:doing", "task:created"]);
  expect(data.activity[1]).toMatchObject({ by: LUIS, id: decision.id, title: "Clause 4" });
});
