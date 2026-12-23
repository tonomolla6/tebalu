// Publishes your copy. Your address and ids live in deploy.local.json, which is never committed:
// { "url": "https://team.example.com", "d1": "…", "kv": "…", "account_id": "optional", "name": "optional" }
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

if (!existsSync("deploy.local.json")) throw new Error("Create deploy.local.json first. See “Your own copy” in the README.");
const local = JSON.parse(readFileSync("deploy.local.json", "utf8"));
for (const key of ["url", "d1", "kv"]) if (!local[key]) throw new Error(`deploy.local.json needs "${key}". See “Your own copy” in the README.`);
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, ""));
const { host, origin } = new URL(local.url);
if (local.account_id) config.account_id = local.account_id;
config.vars.PUBLIC_URL = origin;
if (local.name) config.name = local.name;
config.workers_dev = host.endsWith(".workers.dev");
config.preview_urls = false;
if (!config.workers_dev) config.routes = [{ pattern: host, custom_domain: true }];
config.d1_databases[0].database_id = local.d1;
config.kv_namespaces[0].id = local.kv;
writeFileSync("wrangler.production.jsonc", JSON.stringify(config, null, 2));

if (!existsSync("dist/static/es.html")) throw new Error("Run `npm run build` first.");
const wrangler = (...args) => {
  const { status } = spawnSync("npx", ["wrangler", ...args, "--config", "wrangler.production.jsonc"], { stdio: "inherit" });
  if (status) process.exit(status);
};
if (process.argv.includes("--dry-run")) wrangler("deploy", "--dry-run");
else {
  wrangler("d1", "migrations", "apply", "DB", "--remote");
  wrangler("deploy");
}
