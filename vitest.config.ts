import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      main: "./src/worker.ts",
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: { PUBLIC_URL: "https://team.test", TEST_MIGRATIONS: await readD1Migrations("./migrations") },
        // Tests make far more calls per minute than an agent should; the limiter has its own test.
        ratelimits: {
          AGENT_LIMITER: { namespace_id: "4101", simple: { limit: 5000, period: 60 } },
          VIEW_LIMITER: { namespace_id: "4102", simple: { limit: 5000, period: 60 } },
        },
      },
    }),
  ],
  test: { include: ["test/**/*.test.ts"], setupFiles: ["./test/setup.ts"], maxWorkers: 2, testTimeout: 20_000 },
}));
