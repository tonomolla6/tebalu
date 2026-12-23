import { expect, test } from "@playwright/test";
import { busyTeam, expectAccessible, expectNoSidewaysScroll, team, watchErrors } from "./helpers.mjs";
import { untidy } from "./tidy.mjs";

const SIZES = { small: { width: 320, height: 640 }, phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } };
const door = (page) => page.getByRole("heading", { name: "¿Quién eres?" });
const chip = (page, name) => page.locator(".me:visible", { hasText: name });

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`the door asks who you are, on a ${size}`, async ({ page, request }) => {
    await page.setViewportSize(viewport);
    const errors = watchErrors(page);
    const t = await busyTeam(request);
    await t.luis("save_person", { password: "piedra playa" });
    await page.goto(`${t.path}#votes`);
    await expect(door(page)).toBeVisible();
    await expect(page.locator(".shell")).toHaveCount(0);
    for (const colorScheme of ["light", "dark"]) { await page.emulateMedia({ colorScheme }); await expectAccessible(page); }
    await expectNoSidewaysScroll(page);
    expect(await page.evaluate(untidy)).toEqual([]);

    await page.getByRole("button", { name: /^Luis/ }).click();
    await expect(page.getByLabel("Tu contraseña")).toBeFocused();
    await expectAccessible(page);
    await expectNoSidewaysScroll(page);
    await page.getByRole("button", { name: "No soy Luis" }).click();
    await page.getByRole("button", { name: /^Ana/ }).click(); // she has none, so she is in
    await expect(page.locator(".shell.in-votes")).toBeVisible();
    await expect(chip(page, "Ana")).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);
    expect(errors).toEqual([]);
  });
}

for (const size of ["phone", "desktop"]) {
  test(`a person gives their password at the door and votes without being asked again, on a ${size}`, async ({ page, request }) => {
    await page.setViewportSize(SIZES[size]);
    const t = await busyTeam(request);
    await t.luis("save_person", { password: "piedra playa" });
    const second = await t.ana("propose_decision", { title: "Cláusula 9", text: "Sin exclusividad." });
    await page.goto(`${t.path}#votes`);
    await page.getByRole("button", { name: /^Luis/ }).click();
    await page.getByLabel("Tu contraseña").fill("otra");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByRole("alert")).toContainText("no es correcta");
    await page.getByLabel("Tu contraseña").fill("piedra playa");
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator(".shell.in-votes")).toBeVisible();
    await page.reload(); // nor after closing and opening
    await expect(page.locator(".shell.in-votes")).toBeVisible();

    await page.locator(`#vote-${t.open}`).getByRole("button", { name: "De acuerdo" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.locator("input")).toHaveCount(0);
    await expectAccessible(page);
    await sheet.getByRole("button", { name: "Votar que sí" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.locator(`#vote-${t.open}`)).toContainText("Has votado que sí");
    await expect(page.locator(`#vote-${t.open} .voters .approve`)).toContainText("Luis");
    await page.locator(`#vote-${second.id}`).getByRole("button", { name: "Pido un cambio" }).click();
    await sheet.getByLabel("¿Qué cambiarías?").fill("Mejor un año.");
    await sheet.getByRole("button", { name: "Enviar" }).click();
    await expect(page.locator(`#vote-${second.id} .say`)).toContainText("Mejor un año.");
    // The last vote closes it, and the person sees it where they were.
    const third = await t.ana("propose_decision", { title: "Cláusula 10", text: "Sin permanencia." });
    await t.ana("respond_decision", { id: third.id, version: 1, vote: "approve", human_confirmed: true });
    await page.locator(`#vote-${third.id}`).getByRole("button", { name: "De acuerdo" }).click();
    await sheet.getByRole("button", { name: "Votar que sí" }).click();
    await expect(page.locator(`#vote-${third.id}`)).toContainText("queda cerrado");
  });
}

test("someone can only look, and come in when they want to vote", async ({ page, request }) => {
  const t = await busyTeam(request);
  await page.goto(`${t.path}#votes`);
  await page.getByRole("button", { name: "Solo mirar" }).click();
  await expect(page.locator(`#vote-${t.open}`).getByRole("button", { name: "De acuerdo" })).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".shell.in-votes")).toBeVisible();
  await page.locator(`#vote-${t.open}`).getByRole("button", { name: "Entrar para votar" }).click();
  await page.getByRole("button", { name: /^Ana/ }).click();
  await expect(page.locator(`#vote-${t.open}`).getByRole("button", { name: "De acuerdo" })).toBeVisible();
});

test("today starts with what waits for whoever came in", async ({ page, request }) => {
  const t = await team(request);
  const d = await t.ana("propose_decision", { title: "Solo Luis", text: "Un texto.", voters: ["Luis"] });
  await page.goto(t.path);
  await page.getByRole("button", { name: /^Ana/ }).click();
  await expect(page.locator(".needs")).toContainText("Te toca a ti, Ana");
  await expect(page.locator(".needs")).not.toContainText("Solo Luis");
  await expect(page.locator(".desk")).toHaveCount(2); // the whole team is still in sight
  await page.getByRole("button", { name: "Todos", exact: true }).click();
  await expect(page.locator(".needs")).toContainText("Solo Luis");
  await page.evaluate(() => { location.hash = "votes"; });
  await expect(page.locator(`#vote-${d.id}`)).toContainText("Esta no te toca a ti");
  await expect(page.locator(`#vote-${d.id}`).getByRole("button", { name: "De acuerdo" })).toHaveCount(0);
});

test("leaving, or a new password, takes the browser back to the door", async ({ page, request }) => {
  const t = await team(request);
  await page.goto(t.path);
  await page.getByRole("button", { name: /^Luis/ }).click();
  await chip(page, "Luis").click();
  await page.getByRole("dialog").getByRole("button", { name: "Salir" }).click();
  await expect(door(page)).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /^Luis/ }).click();
  await expect(chip(page, "Luis")).toBeVisible();
  await expect(page.locator(".live.on").first()).toBeAttached();
  await t.luis("save_person", { password: "piedra playa" });
  await expect(door(page)).toBeVisible();
});
