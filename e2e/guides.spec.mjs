import { expect, test } from "@playwright/test";
import { expectAccessible, sidewaysScroll, watchErrors } from "./helpers.mjs";

test("someone finds their AI and copies what they need", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/es/conectar");
  await page.getByLabel("Busca tu IA").fill("claude cod");
  await expect(page.locator("[data-find]:visible")).toHaveCount(1);
  await page.getByRole("link", { name: /Claude Code/ }).click();
  await expect(page.locator("h1")).toHaveText("Cómo conectar Claude Code");
  await page.locator('[data-copy="command"]').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^claude mcp add --transport http .+\/mcp$/);
  await page.getByRole("link", { name: "English" }).click();
  await expect(page.locator("h1")).toHaveText("How to connect Claude Code");
  expect(errors).toEqual([]);
});

test("says what to do when the app is not in the list", async ({ page }) => {
  await page.goto("/en/connect");
  await page.getByLabel("Find your AI").fill("zzzz");
  await expect(page.getByText("It is not in the list.")).toBeVisible();
});

test("every guide opens, fits and is accessible", async ({ page, request, isMobile }) => {
  test.setTimeout(240_000);
  // The narrowest phone: the address here is shorter than the real one.
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 });
  const wide = [];
  const index = await (await request.get("/es/conectar.md")).text();
  const ids = [...index.matchAll(/\/es\/conectar\/([a-z0-9-]+)\.md/g)].map((m) => m[1]);
  expect(ids.length).toBeGreaterThan(0);
  for (const path of ["/es/conectar", "/en/connect", ...ids.map((id, i) => (i % 2 ? `/en/connect/${id}` : `/es/conectar/${id}`))]) {
    await page.goto(path);
    await expect(page.locator("h1"), path).toBeVisible();
    await expect(page.locator("body"), path).not.toContainText(/\{url\}|\{token\}|undefined/);
    if (await sidewaysScroll(page) > 0) wide.push(path);
    await expectAccessible(page);
  }
  expect(wide).toEqual([]);
});

test("a phone starts with the chat apps and finds the rest by searching", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/es/conectar");
  await expect(page.locator(".group[open]")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Muse/ }).first()).toBeVisible();
  await page.getByRole("searchbox").fill("openai codex");
  await expect(page.getByRole("link", { name: /OpenAI Codex/ })).toBeVisible();
});

test("an app shows as tested as soon as somebody has worked from it", async ({ page, request }) => {
  const { team: createTeam } = await import("./helpers.mjs");
  const t = await createTeam(request);
  const headers = { authorization: `Bearer ${t.token}`, accept: "application/json, text/event-stream" };
  const send = (data) => request.post("/mcp", { headers, data: { jsonrpc: "2.0", id: 1, ...data } });
  await send({ method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "muse", version: "9.9" } } });
  await send({ method: "tools/call", params: { name: "check_in", arguments: {} } });
  await page.goto("/es/conectar/muse");
  await expect(page.locator(".trust:visible")).toContainText("9.9");
  await page.goto("/es/conectar");
  await expect(page.locator(".proven")).toContainText("Muse");
});
