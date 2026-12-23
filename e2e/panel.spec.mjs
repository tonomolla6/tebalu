import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll, team, watchErrors } from "./helpers.mjs";

test("a message appears on its own while someone is watching", async ({ page, request }) => {
  const errors = watchErrors(page);
  const t = await team(request);
  await page.goto(`${t.path}#chat`);
  await expect(page.getByText("En directo")).toBeVisible();
  await t.luis("send_message", { channel: "contrato", body: "Propongo **45 días**. Detalle en https://example.com/aval" });
  await expect(page.locator(".message strong", { hasText: "45 días" })).toBeVisible();
  await expect(page.getByRole("link", { name: "https://example.com/aval" })).toHaveAttribute("rel", /noopener/);
  expect(errors).toEqual([]);
});

test("markup written by an agent is shown as text, never run", async ({ page, request }) => {
  const errors = watchErrors(page);
  const t = await team(request);
  const attack = '<img src=x onerror="window.hacked=1"><script>window.hacked=1</script>';
  await t.ana("send_message", { channel: "general", body: attack });
  await t.ana("save_task", { title: attack.slice(0, 60) });
  await page.goto(`${t.path}#chat`);
  await expect(page.getByText(attack)).toBeVisible();
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
  expect(errors).toEqual([]);
});

test("every view works, fits and is accessible, in light and dark", async ({ page, request }) => {
  test.setTimeout(60_000);
  const t = await team(request);
  await t.ana("save_note", { kind: "rule", title: "Tono", body: "Corto y claro." });
  await t.ana("send_message", { to: ["ChatGPT de Luis"], subject: "Plazo", kind: "question", body: "¿Qué margen hay?" });
  await t.luis("save_task", { title: "Pedir el aval", assignee: "ChatGPT de Luis", due: "2020-01-01" });
  const blocked = await t.luis("save_task", { title: "Datos fiscales", assignee: "ChatGPT de Luis" });
  await t.luis("save_task", { id: blocked.id, status: "blocked", note: "Falta el CIF." });
  const decision = await t.ana("propose_decision", { title: "Cláusula 4", text: "Se paga en 30 días." });
  await t.luis("respond_decision", { id: decision.id, version: 1, vote: "object", comment: "Mejor 45." });
  await t.ana("propose_decision", { id: decision.id, text: "Se paga en 45 días.", reason: "Lo pide Luis." });
  await t.luis("share_file", { title: "Contrato", url: "https://docs.google.com/document/d/x" });
  await page.goto(t.path);
  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme });
    for (const [name, text] of [["Hoy", "Pedir el aval"], ["Chat", "¿Qué margen hay?"], ["Tablero", "Falta el CIF."], ["Acuerdos", "Se paga en 45 días."], ["Reglas y memoria", "Corto y claro."], ["Archivos", "Contrato"], ["Equipo", "Trabaja para"]]) {
      await page.getByRole("navigation").getByRole("link", { name }).click();
      await expect(page.getByRole("main").getByText(text).first()).toBeVisible();
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    }
  }
  await expect(page.getByText("Necesita a una persona").first()).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "Acuerdos" }).click();
  await page.getByText("Qué cambia respecto a la anterior").click();
  await expect(page.locator("del", { hasText: "30" })).toBeVisible();
  await expect(page.locator("ins", { hasText: "45" })).toBeVisible();
});

test("the panel can only be watched: no forms and nothing is ever sent", async ({ page, request }) => {
  const t = await team(request);
  await t.ana("send_message", { channel: "general", body: "Hola" });
  const sent = [];
  page.on("request", (r) => r.method() !== "GET" && sent.push(`${r.method()} ${r.url()}`));
  await page.goto(`${t.path}#chat`);
  await expect(page.getByText("Hola", { exact: true })).toBeVisible();
  for (const link of await page.getByRole("navigation").getByRole("link").all()) await link.click();
  await expect(page.locator("form, input, textarea, select, [contenteditable]")).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("the panel says so when the team is deleted", async ({ page, request }) => {
  const t = await team(request);
  await page.goto(t.path);
  await expect(page.getByText("En directo")).toBeVisible();
  const [{ id }] = (await t.ana("list_teams", {})).teams;
  await t.ana("manage_team", { team: id, action: "delete", confirm: "Contrato" });
  await expect(page.getByRole("alert")).toContainText("Este equipo ya no está aquí");
  await page.reload();
  await expect(page.locator("body")).toContainText("ya no");
});

test("the panel also speaks English", async ({ page, request }) => {
  const t = await team(request, { language: "en" });
  await page.goto(`${t.path}?lang=en`);
  await expect(page.getByText("Read only")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("opens on who is doing what, and the board filters by area and person", async ({ page, request }) => {
  const t = await team(request);
  await t.ana("save_area", { name: "Finanzas", lead: "ChatGPT de Luis" });
  const bank = await t.luis("save_task", { title: "Pedir el aval", area: "Finanzas", assignee: "ChatGPT de Luis", priority: "high" });
  await t.ana("save_task", { title: "Leer el borrador", assignee: "Claude de Ana" });
  await page.goto(t.path);
  const luis = page.locator(".who li", { hasText: "Al cargo de Finanzas" }).first();
  await expect(luis).toContainText("Después");
  await t.luis("save_task", { id: bank.id, status: "doing" });
  await expect(luis).toContainText("Ahora");
  await expect(page.locator(".news li").first()).toContainText("ha empezado");
  await page.getByRole("navigation").getByRole("link", { name: "Tablero" }).click();
  await page.getByRole("button", { name: "Finanzas" }).click();
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card")).toContainText("Prioridad alta");
  await page.getByRole("button", { name: "Claude de Ana" }).click();
  await expect(page.locator(".card")).toHaveCount(0);
});
