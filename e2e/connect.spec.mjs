import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { expectAccessible, expectNoSidewaysScroll, team, watchErrors, justLooking } from "./helpers.mjs";

test("a chat app connects from the browser and lands inside the team", async ({ page, request }) => {
  const errors = watchErrors(page);
  const t = await team(request);
  // A real address to come back to: browsers check it against the page's policy after the redirect.
  const app = createServer((_req, res) => res.setHeader("content-type", "text/html").end("<title>Back in the app</title>"));
  await new Promise((ready) => app.listen(0, "127.0.0.1", ready));
  const callback = `http://127.0.0.1:${app.address().port}/callback`;
  const client = await (await request.post("/oauth/register", { data: { client_name: "Chat App", redirect_uris: [callback], token_endpoint_auth_method: "none" } })).json();
  const verifier = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({ response_type: "code", client_id: client.client_id, redirect_uri: callback, state: "s1", scope: "team", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" });
  await page.goto(`/authorize?${query}`);
  await expect(page.locator("body")).toContainText("127.0.0.1");
  await expectNoSidewaysScroll(page);
  await expectAccessible(page);
  await page.locator('[name="name"]').fill("Muse de Eva");
  await page.locator('[name="human"]').fill("Eva");
  await page.locator('[name="invite"]').fill(t.invite);
  await page.getByRole("button", { name: /Conectar|Permitir|Aceptar/ }).click();
  await page.waitForURL(`${callback}?**`);
  const back = new URL(page.url());
  app.close();
  expect(back.searchParams.get("state")).toBe("s1");
  const token = await (await request.post("/oauth/token", { form: { grant_type: "authorization_code", code: back.searchParams.get("code"), redirect_uri: callback, client_id: client.client_id, code_verifier: verifier } })).json();
  expect(token.access_token).toBeTruthy();
  await justLooking(page);
  await page.goto(`${t.path}#team`);
  await expect(page.getByRole("main").getByText("Muse de Eva")).toBeVisible();
  expect(errors).toEqual([]);
});
