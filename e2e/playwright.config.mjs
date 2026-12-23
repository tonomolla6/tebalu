import { defineConfig } from "@playwright/test";

/** Runs against a server that is already up: `npm run dev`, then `npm run e2e`. */
export default defineConfig({
  testDir: ".", testMatch: "*.spec.mjs", workers: 1, retries: 0, timeout: 30_000, reporter: "line", outputDir: process.env.E2E_OUTPUT ?? "../test-results",
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:8787", browserName: "chromium", locale: "es-ES", permissions: ["clipboard-read", "clipboard-write"] },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
  ],
});
