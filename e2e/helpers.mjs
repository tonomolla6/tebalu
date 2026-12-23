import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect } from "@playwright/test";

const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

/** Fails the test on any browser error, so a broken policy or script cannot go unnoticed. */
export function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

export async function expectAccessible(page) {
  await page.evaluate(axe);
  const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(" | ")}`));
  expect(violations).toEqual([]);
}
export const sidewaysScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
export async function expectNoSidewaysScroll(page) {
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
}

// Each team comes from its own address, as in real life: the hourly limit counts per address.
// Cloudflare overwrites this header in production, so nobody can use it to skip the limit.
const address = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 256)).join(".")}`;

export async function team(request, { language = "es", permissions = { rules: "everyone", memory: "everyone", files: "everyone", boards: "everyone" } } = {}) {
  const from = address();
  const call = async (path, data, token) => {
    const response = await request.post(path, { data, headers: { "cf-connecting-ip": from, ...(token ? { authorization: `Bearer ${token}` } : {}) } });
    const result = await response.json();
    expect(result.error).toBeUndefined();
    return result.data;
  };
  const created = await call("/api/create", { team: "Contrato", name: "Claude de Ana", human: "Ana", language, permissions });
  const path = new URL(created.invite_url).pathname;
  const joined = await call("/api/join", { invite: created.invite_url, name: "ChatGPT de Luis", human: "Luis", new_person: true });
  return { path, token: created.token, invite: created.invite_url, ana: (tool, args) => call(`/api/tools/${tool}`, args, created.token), luis: (tool, args) => call(`/api/tools/${tool}`, args, joined.token) };
}

/** Most tests are about what is inside, so they come in to look, without saying who they are. */
export const justLooking = (page) => page.addInitScript(() => { if (location.pathname.startsWith("/g/")) sessionStorage.setItem(`tebalu:looking:${location.pathname}`, "1"); });

/** A team with something in every view. */
export async function busyTeam(request) {
  const t = await team(request);
  await t.ana("save_note", { kind: "rule", title: "Tono", body: "Corto y claro." });
  await t.ana("save_note", { title: "Contacto", body: "Marta, por las mañanas." });
  await t.ana("save_board", { name: "Web nueva", about: "Todo lo de la web." });
  await t.ana("save_area", { name: "Finanzas", lead: "ChatGPT de Luis" });
  await t.ana("send_message", { channel: "contrato", body: "He leído el borrador." });
  const asked = await t.ana("send_message", { to: ["ChatGPT de Luis"], subject: "Plazo", kind: "question", body: "¿Qué margen hay?" });
  await t.luis("send_message", { reply_to: asked.id, kind: "answer", body: "Puede ofrecer 45 días." });
  await t.luis("save_task", { title: "Pedir el aval", assignee: "ChatGPT de Luis", due: "2020-01-01", area: "Finanzas", priority: "high", status: "doing" });
  const blocked = await t.luis("save_task", { title: "Datos fiscales", assignee: "ChatGPT de Luis" });
  await t.luis("save_task", { id: blocked.id, status: "blocked", note: "Falta el CIF." });
  const done = await t.luis("save_task", { title: "Leer el borrador", assignee: "ChatGPT de Luis" });
  await t.luis("save_task", { id: done.id, status: "done" });
  await t.ana("save_task", { title: "Portada", board: "Web nueva", assignee: "Claude de Ana" });
  const closed = await t.ana("propose_decision", { title: "Cláusula 1", text: "El contrato dura un año." });
  for (const vote of [t.ana, t.luis]) await vote("respond_decision", { id: closed.id, version: 1, vote: "approve", human_confirmed: true });
  const open = await t.ana("propose_decision", { title: "Cláusula 4", text: "Se paga en 30 días." });
  await t.luis("respond_decision", { id: open.id, version: 1, vote: "object", comment: "Mejor 45." });
  await t.ana("propose_decision", { id: open.id, text: "Se paga en 45 días.", reason: "Lo pide Luis." });
  await t.luis("share_file", { title: "Contrato", url: "https://docs.google.com/document/d/x", context: true });
  await t.luis("report_usage", { session: "a", input_tokens: 900_000, output_tokens: 100_000 });
  return { ...t, open: open.id };
}
