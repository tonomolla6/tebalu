// Publishes your copy. Your own domain and ids live in deploy.local.json, which is never committed:
// { "account_id": "…", "url": "https://team.example.com", "d1": "…", "kv": "…" }
// Everything except "url" is optional: Wrangler creates what is missing.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const local = JSON.parse(readFileSync("deploy.local.json", "utf8"));
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, ""));
const { host, origin } = new URL(local.url);
if (local.account_id) config.account_id = local.account_id;
config.vars.PUBLIC_URL = origin;
config.workers_dev = false;
config.preview_urls = false;
config.routes = [{ pattern: host, custom_domain: true }];
if (local.d1) config.d1_databases[0].database_id = local.d1;
if (local.kv) config.kv_namespaces[0].id = local.kv;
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
