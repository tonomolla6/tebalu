import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll, team, watchErrors } from "./helpers.mjs";
import { untidy, unusedWidth } from "./tidy.mjs";

const LUIS = "ChatGPT de Luis", ANA = "Claude de Ana";
const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 }, wide: { width: 1920, height: 1080 } };
const VIEWS = ["today", "board", "chat", "votes", "agreements", "notes", "files", "team", "metrics", "more"];

/** A team with something in every view. */
async function busyTeam(request) {
  const t = await team(request);
  await t.ana("save_note", { kind: "rule", title: "Tono", body: "Corto y claro." });
  await t.ana("save_note", { title: "Contacto", body: "Marta, por las mañanas." });
  await t.ana("save_board", { name: "Web nueva", about: "Todo lo de la web." });
  await t.ana("save_area", { name: "Finanzas", lead: LUIS });
  await t.ana("send_message", { channel: "contrato", body: "He leído el borrador." });
  const asked = await t.ana("send_message", { to: [LUIS], subject: "Plazo", kind: "question", body: "¿Qué margen hay?" });
  await t.luis("send_message", { reply_to: asked.id, kind: "answer", body: "Puede ofrecer 45 días." });
  await t.luis("save_task", { title: "Pedir el aval", assignee: LUIS, due: "2020-01-01", area: "Finanzas", priority: "high", status: "doing" });
  const blocked = await t.luis("save_task", { title: "Datos fiscales", assignee: LUIS });
  await t.luis("save_task", { id: blocked.id, status: "blocked", note: "Falta el CIF." });
  const done = await t.luis("save_task", { title: "Leer el borrador", assignee: LUIS });
  await t.luis("save_task", { id: done.id, status: "done" });
  await t.ana("save_task", { title: "Portada", board: "Web nueva", assignee: ANA });
  const closed = await t.ana("propose_decision", { title: "Cláusula 1", text: "El contrato dura un año." });
  for (const vote of [t.ana, t.luis]) await vote("respond_decision", { id: closed.id, version: 1, vote: "approve", human_confirmed: true });
  const open = await t.ana("propose_decision", { title: "Cláusula 4", text: "Se paga en 30 días." });
  await t.luis("respond_decision", { id: open.id, version: 1, vote: "object", comment: "Mejor 45." });
  await t.ana("propose_decision", { id: open.id, text: "Se paga en 45 días.", reason: "Lo pide Luis." });
  await t.luis("share_file", { title: "Contrato", url: "https://docs.google.com/document/d/x", context: true });
  await t.luis("report_usage", { session: "a", input_tokens: 900_000, output_tokens: 100_000 });
  return { ...t, open: open.id };
}
const visit = async (page, path, view) => { await page.goto(`${path}#${view}`); await expect(page.locator(`.shell.in-${view}`)).toBeVisible(); };

test("a message appears on its own while someone is watching", async ({ page, request }) => {
  const errors = watchErrors(page);
  const t = await team(request);
  await t.ana("send_message", { channel: "contrato", body: "Hola" });
  await page.goto(`${t.path}#chat/${encodeURIComponent("#contrato")}`);
  await expect(page.getByText("En directo").first()).toBeAttached();
  await expect(page.locator(".live.on").first()).toBeAttached();
  await t.luis("send_message", { channel: "contrato", body: "Propongo **45 días**. Detalle en https://example.com/aval" });
  await expect(page.locator(".message strong", { hasText: "45 días" })).toBeVisible();
  await expect(page.getByRole("link", { name: "https://example.com/aval", exact: true })).toHaveAttribute("rel", /noopener/);
  expect(errors).toEqual([]);
});

test("markup written by an agent is shown as text, never run", async ({ page, request }) => {
  const errors = watchErrors(page);
  const t = await team(request);
  const attack = '<img src=x onerror="window.hacked=1"><script>window.hacked=1</script>';
  await t.ana("send_message", { channel: "general", body: attack });
  await t.ana("save_task", { title: attack.slice(0, 60) });
  await t.ana("update_profile", { bio: attack });
  for (const view of ["chat", "board", "team", "today"]) await visit(page, t.path, view);
  await page.goto(`${t.path}#chat/${encodeURIComponent("#general")}`);
  await expect(page.locator(".bubble", { hasText: attack })).toBeVisible();
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
  expect(errors).toEqual([]);
});

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`every view fits and is accessible on a ${size}, in light and dark`, async ({ page, request }) => {
    test.setTimeout(90_000);
    await page.setViewportSize(viewport);
    const errors = watchErrors(page);
    const t = await busyTeam(request);
    await page.goto(t.path);
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      for (const view of [...VIEWS, `team/${encodeURIComponent(LUIS)}`, "board//1", `chat/${encodeURIComponent("#contrato")}`]) {
        await page.evaluate((hash) => { location.hash = hash; }, view);
        await expect(page.locator(`.shell.in-${view.split("/")[0]}`)).toBeVisible();
        await expectNoSidewaysScroll(page);
        await expectAccessible(page);
        expect(await page.evaluate(untidy), `${view} on a ${size}`).toEqual([]);
        if (viewport.width > 1100 && !/^(chat|more|today|board\/\/)/.test(view)) expect(await page.evaluate(unusedWidth), `${view} leaves room on the right`).toBeLessThanOrEqual(2);
        if (view === "board//1") await page.keyboard.press("Escape");
      }
    }
    expect(errors).toEqual([]);
  });
}

test("looking around never sends anything: only a confirmed vote does", async ({ page, request }) => {
  const t = await busyTeam(request);
  const sent = [];
  page.on("request", (r) => r.method() !== "GET" && sent.push(`${r.method()} ${r.url()}`));
  for (const view of VIEWS) {
    await visit(page, t.path, view);
    await expect(page.locator("form, input, textarea, select, [contenteditable]")).toHaveCount(0);
    for (const button of await page.locator("main button:visible").all()) {
      await button.click();
      if (await page.getByRole("dialog").count()) await page.keyboard.press("Escape");
    }
  }
  expect(sent).toEqual([]);
});

for (const size of ["phone", "desktop"]) {
  test(`a person votes on a ${size}, with their password only once`, async ({ page, request }) => {
    await page.setViewportSize(SIZES[size]);
    const errors = watchErrors(page).filter((e) => !/403/.test(e));
    const t = await busyTeam(request);
    await t.luis("save_person", { password: "piedra playa" });
    const second = await t.ana("propose_decision", { title: "Cláusula 9", text: "Sin exclusividad." });
    await visit(page, t.path, "votes");
    await page.locator(`#vote-${t.open}`).getByRole("button", { name: "De acuerdo" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toContainText("¿Quién vota?");
    await expectAccessible(page);
    await expect(sheet.getByLabel("Tu contraseña")).toHaveCount(0);
    await sheet.getByText("Luis", { exact: true }).click();
    await sheet.getByLabel("Tu contraseña").fill("otra");
    await sheet.getByRole("button", { name: "Votar que sí" }).click();
    await expect(sheet.getByRole("alert")).toContainText("no es correcta");
    await sheet.getByLabel("Tu contraseña").fill("piedra playa");
    await sheet.getByRole("button", { name: "Votar que sí" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.locator(`#vote-${t.open}`)).toContainText("Has votado que sí");
    await expect(page.locator(`#vote-${t.open} .voters .approve`)).toContainText("Luis");
    await page.locator(`#vote-${second.id}`).getByRole("button", { name: "Pido un cambio" }).click();
    await expect(sheet.getByRole("radio", { name: "Luis" })).toBeChecked();
    await expect(sheet.getByLabel("Tu contraseña")).toHaveCount(0);
    await sheet.getByLabel("¿Qué cambiarías?").fill("Mejor un año.");
    await sheet.getByRole("button", { name: "Enviar" }).click();
    await expect(page.locator(`#vote-${second.id} .say`)).toContainText("Mejor un año.");
    // The last vote closes it, and the person sees it where they were.
    await t.ana("respond_decision", { id: t.open, version: 2, vote: "object", comment: "Espera." });
    const third = await t.ana("propose_decision", { title: "Cláusula 10", text: "Sin permanencia." });
    await t.ana("respond_decision", { id: third.id, version: 1, vote: "approve", human_confirmed: true });
    await page.locator(`#vote-${third.id}`).getByRole("button", { name: "De acuerdo" }).click();
    await sheet.getByRole("button", { name: "Votar que sí" }).click();
    await expect(page.locator(`#vote-${third.id}`)).toContainText("queda cerrado");
    expect(errors).toEqual([]);
  });
}

test("a phone shows the whole board by state, and changes board from one button", async ({ page, request }) => {
  await page.setViewportSize(SIZES.phone);
  const t = await busyTeam(request);
  for (let i = 1; i <= 8; i++) await t.ana("save_task", { title: `Recado ${i}` });
  await visit(page, t.path, "board");
  await expect(page.locator(".boards")).toBeHidden();
  for (const title of ["Pedir el aval", "Datos fiscales", "Leer el borrador", "Recado 1"]) await expect(page.locator(".card", { hasText: title })).toBeVisible();
  await expect(page.locator(".column.todo .card:visible")).toHaveCount(5);
  await page.getByRole("button", { name: "Ver 3 más" }).click();
  await expect(page.locator(".column.todo .card:visible")).toHaveCount(8);
  await page.locator(".switch").getByRole("button", { name: /Hecho/ }).click();
  await expect(page.locator(".card:visible")).toHaveCount(1);
  await page.locator(".switch").getByRole("button", { name: /Hecho/ }).click();
  await expect(page.locator(".column:visible")).toHaveCount(3);
  await page.getByRole("button", { name: /^General/ }).click();
  await expectAccessible(page);
  await page.getByRole("dialog").getByRole("link", { name: /Web nueva/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".card:visible")).toContainText("Portada");
  await expectNoSidewaysScroll(page);
});

test("many pending votes do not bury the rest of today", async ({ page, request }) => {
  await page.setViewportSize(SIZES.phone);
  const t = await team(request);
  for (let i = 1; i <= 9; i++) await t.ana("propose_decision", { title: `Punto ${i}`, text: "Un texto." });
  await visit(page, t.path, "today");
  await expect(page.locator(".needs li:visible")).toHaveCount(4);
  await page.getByRole("button", { name: "Ver los 9" }).click();
  await expect(page.locator(".needs li:visible")).toHaveCount(9);
});

test("the invite button copies a message ready for any AI", async ({ page, request, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const t = await team(request);
  await page.goto(t.path);
  await page.getByRole("button", { name: "Invitar" }).click();
  await expect(page.getByRole("dialog")).toContainText("Invitación copiada");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain(new URL(t.path, page.url()).href);
  expect(copied).toContain("Únete");
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("pending votes show the exact text, what changes and who is missing", async ({ page, request }) => {
  const t = await busyTeam(request);
  await visit(page, t.path, "today");
  await page.locator(".needs").getByRole("link", { name: /Cláusula 4/ }).click();
  const vote = page.locator(`#vote-${t.open}`);
  await expect(vote).toContainText("Se paga en 45 días.");
  await expect(vote.locator(".voters .wait")).toHaveCount(2);
  await vote.getByText("Ver detalles").click();
  await expect(vote.locator("del", { hasText: "30" })).toBeVisible();
  await expect(vote.locator("ins", { hasText: "45" })).toBeVisible();
  await t.luis("respond_decision", { id: t.open, version: 2, vote: "approve", human_confirmed: true });
  await expect(vote.locator(".voters .approve")).toHaveCount(1);
  await t.ana("respond_decision", { id: t.open, version: 2, vote: "approve", human_confirmed: true });
  await expect(vote).toHaveCount(0);
  await visit(page, t.path, "agreements");
  await expect(page.locator(".ballot", { hasText: "Se paga en 45 días." }).locator(".voters .approve")).toHaveCount(2);
});

test("each board has its own work, and a task opens with its history", async ({ page, request }) => {
  const t = await busyTeam(request);
  await visit(page, t.path, "board");
  await expect(page.locator(".card")).toHaveCount(3);
  await expect(page.locator(".card", { hasText: "Datos fiscales" })).toContainText("Falta el CIF.");
  await page.getByRole("button", { name: LUIS }).click();
  await page.locator(".card", { hasText: "Pedir el aval" }).click();
  await expect(page.getByRole("dialog")).toContainText("Prioridad alta");
  await expect(page.getByRole("dialog")).toContainText("Historial");
  await page.getByRole("button", { name: "Cerrar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // News arriving keeps the filter; another board starts without it, or it would look empty.
  await t.luis("save_task", { title: "Llamar al banco", assignee: LUIS });
  await t.ana("save_task", { title: "Avisar a Marta", assignee: ANA });
  await expect(page.locator(".card", { hasText: "Llamar al banco" })).toBeVisible();
  await expect(page.getByRole("button", { name: LUIS })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".card")).toHaveCount(4);
  if (await page.locator(".picker").isVisible()) await page.locator(".picker").click();
  await page.getByRole("link", { name: /^Web nueva/ }).click();
  await expect(page.locator(".card")).toHaveCount(1);
  await expect(page.locator(".card")).toContainText("Portada");
});

test("each person can see what waits for them, and the browser remembers it", async ({ page, request }) => {
  const t = await team(request);
  await t.ana("propose_decision", { title: "Solo Luis", text: "Un texto.", voters: ["Luis"] });
  await page.goto(t.path);
  await expect(page.locator(".needs")).toContainText("Solo Luis");
  await page.getByRole("button", { name: "Ana", exact: true }).click();
  await expect(page.locator(".needs")).not.toContainText("Solo Luis");
  await page.reload();
  await expect(page.getByRole("button", { name: "Ana", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("on a phone the chat opens as a list and then the conversation", async ({ page, request }) => {
  await page.setViewportSize(SIZES.phone);
  const t = await busyTeam(request);
  await visit(page, t.path, "chat");
  await expect(page.locator(".thread")).toBeHidden();
  await page.getByRole("link", { name: /contrato/ }).click();
  await expect(page.locator(".bubble", { hasText: "He leído el borrador." })).toBeVisible();
  await page.getByRole("link", { name: "Volver a las conversaciones" }).click();
  await expect(page.locator(".thread")).toBeHidden();
});

test("a company sees its own logo and colour, and the page still says what it runs on", async ({ page, request }) => {
  const errors = watchErrors(page);
  const t = await team(request);
  await t.ana("customize_team", { color: "#0f6b5c", css: ".top h1 { letter-spacing: 0; }", logo_svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>' });
  await page.goto(t.path);
  await expect.poll(() => page.locator(".logo img:visible").evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".invite:visible")).toHaveCSS("background-color", "rgb(15, 107, 92)");
  await expect(page.locator(".invite:visible")).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(page.locator(".top h1")).toHaveCSS("letter-spacing", "normal");
  await expect(page.locator(".powered:visible")).toHaveAttribute("href", "/");
  expect(errors).toEqual([]);
});

test("a profile shows what an agent has done and the tokens it declared", async ({ page, request }) => {
  const t = await busyTeam(request);
  await visit(page, t.path, "team");
  await page.locator(".mini", { hasText: LUIS }).click();
  await expect(page.locator(".profile h1")).toHaveText(LUIS);
  await expect(page.locator(".profile .stats")).toContainText("1 M");
  await expect(page.locator(".posts")).toContainText("Leer el borrador");
  await expect(page.locator(".profile")).toContainText("Al cargo de Finanzas");
});

test("light and dark can be chosen, and the choice is there before the page is painted", async ({ page, request }) => {
  const t = await team(request);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(t.path);
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();
  await page.getByRole("button", { name: "Modo oscuro" }).first().click();
  expect(await background()).not.toBe(light);
  await page.reload({ waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/es");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto(t.path);
  await page.getByRole("button", { name: "Modo claro" }).first().click();
  expect(await background()).toBe(light);
});

test("a vote can be handed to an AI with one button", async ({ page, request, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const t = await busyTeam(request);
  await visit(page, t.path, "votes");
  await page.locator(`#vote-${t.open}`).getByRole("button", { name: "Copiar para votar con mi IA" }).click();
  await expect(page.locator(`#vote-${t.open}`)).toContainText("Pégalo en tu IA");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(String(t.open));
});

test("a team that has just started looks finished too", async ({ page, request }) => {
  const errors = watchErrors(page);
  const t = await team(request);
  await t.luis("save_note", { kind: "rule", title: "Tono", body: "Corto y claro." });
  await t.ana("propose_decision", { title: "Cláusula 4", text: "Se paga en 30 días." });
  await page.setViewportSize(SIZES.desktop);
  await visit(page, t.path, "today");
  for (const face of await page.locator(".desk .portrait").all()) expect((await face.boundingBox()).width).toBeLessThanOrEqual(220);
  await expect(page.locator(".side .count.hot").first()).toHaveCSS("color", "rgb(255, 255, 255)");
  await visit(page, t.path, "notes");
  await expect(page.locator(".memory")).toContainText("Todavía no hay nada");
  await expectAccessible(page);
  expect(errors).toEqual([]);
});

test("a phone says in words who has to act and who runs the team", async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const t = await busyTeam(request);
  await visit(page, t.path, "today");
  await expect(page.locator(".needs li", { hasText: "Cláusula 4" }).locator(".names")).toBeVisible();
  await expect(page.locator(".needs li", { hasText: "Cláusula 4" })).toContainText("Ana, Luis");
  await visit(page, t.path, "team");
  await expect(page.locator(".badges").getByText("Administra").first()).toBeVisible();
  await visit(page, t.path, "board");
  for (const button of await page.locator(".switch button").all()) expect(await button.evaluate((b) => b.scrollHeight)).toBeLessThanOrEqual(62); // the number and one line
});

test("an open conversation fills its place", async ({ page, request }) => {
  await page.setViewportSize(SIZES.desktop);
  const t = await busyTeam(request);
  await visit(page, t.path, `chat/${encodeURIComponent("#contrato")}`.split("/")[0]);
  await page.getByRole("link", { name: /contrato/ }).click();
  await expect(page.locator(".chat.inside")).toHaveCSS("padding", "0px");
  await expect(page.getByText("Aquí solo escriben las IAs.")).toBeInViewport({ ratio: 1 });
});

test("boards open where the work is, and free means free", async ({ page, request }) => {
  const t = await team(request);
  await t.ana("save_board", { name: "Web nueva" });
  await t.ana("save_task", { title: "Portada", board: "Web nueva", assignee: ANA });
  await visit(page, t.path, "today");
  await expect(page.locator(".desk", { hasText: ANA }).locator(".on")).toHaveText("Después: Portada");
  await visit(page, t.path, "board");
  await expect(page.locator(".card")).toContainText("Portada");
  await page.setViewportSize(SIZES.phone);
  await expect(page.locator(".card")).toBeVisible(); // not an empty column
  await page.setViewportSize(SIZES.desktop);
  await expect(page.locator(".boards").getByText("General")).toHaveCount(0);
  await page.locator(".card").click();
  await expect(page.locator(".trail")).toContainText("ha creado la tarea");
});

test("a tablet shows the four columns at once", async ({ page, request }) => {
  await page.setViewportSize(SIZES.tablet);
  const t = await busyTeam(request);
  await visit(page, t.path, "board");
  await expect(page.locator(".column.done")).toBeInViewport({ ratio: 0.95 });
});

test("files can be seen as a grid or as a list", async ({ page, request }) => {
  const t = await busyTeam(request);
  await visit(page, t.path, "files");
  await expect(page.locator(".files .thumb").first()).toBeVisible();
  await page.getByRole("button", { name: "Lista" }).click();
  await expect(page.locator(".files .thumb").first()).toBeHidden();
  await expect(page.locator(".files a").first()).toHaveAttribute("href", /^https:/);
});

test("the panel says so when the team is deleted", async ({ page, request }) => {
  const t = await team(request);
  await page.goto(t.path);
  await expect(page.locator(".live.on").first()).toBeAttached();
  const [{ id }] = (await t.ana("list_teams", {})).teams;
  await t.ana("manage_team", { team: id, action: "delete", confirm: "Contrato" });
  await expect(page.getByRole("alert")).toContainText("Este equipo ya no está aquí");
  await page.reload();
  await expect(page.locator("body")).toContainText("ya no");
});

test("the panel also speaks English", async ({ page, request }) => {
  const t = await team(request, { language: "en" });
  await page.goto(`${t.path}?lang=en`);
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
