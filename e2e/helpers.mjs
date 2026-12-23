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
