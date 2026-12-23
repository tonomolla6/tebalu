import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll, watchErrors } from "./helpers.mjs";

for (const [lang, start, other] of [["es", "móntame un equipo", "English"], ["en", "set up a team", "Español"]]) {
  test(`${lang}: the sentence can be copied and pasted into an AI`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`/${lang}`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    const copy = page.locator('[data-copy="prompt"]');
    await expect(copy).toBeInViewport();
    await copy.click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toContain(start);
    expect(text).toMatch(/https?:\/\/[^ ]+\/start/);
    await page.locator('[data-copy="address"]').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^https?:\/\/[^ ]+\/mcp$/);
    await expect(page.getByRole("link", { name: other }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test(`${lang}: fits, reads well and is accessible in light and dark`, async ({ page }) => {
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(`/${lang}`);
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
    }
  });
}

test("the whole landing can be read without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto("/es");
  for (const id of ["prompt", "address", "como", "conectar", "antes"]) await expect(page.locator(`#${id}`)).toBeVisible();
  await context.close();
});

test("the root address picks the visitor's language", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("privacy pages exist in both languages", async ({ page }) => {
  for (const path of ["/es/privacidad", "/en/privacy"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expectNoSidewaysScroll(page);
    await expectAccessible(page);
  }
});
