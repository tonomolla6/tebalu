type WorkerEnv = import("../src/contract.ts").Env;
declare namespace Cloudflare {
  interface Env extends WorkerEnv { TEST_MIGRATIONS: import("cloudflare:test").D1Migration[] }
  interface GlobalProps { mainModule: typeof import("../src/worker.ts") }
}
