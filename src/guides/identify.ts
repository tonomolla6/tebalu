import clients from "./clients.json";

/**
 * Which app of our list is calling. Three hints, best first: the address the sign-in went back to, the name the
 * app sends when it connects, and what the agent says about itself. Only ids of our own list ever come out,
 * so nothing written by a stranger can reach the public page.
 */
const HOSTS: [string, string][] = [
  ["meta.ai", "muse"], ["muse.ai", "muse"], ["claude.ai", "claude-web"], ["claude.com", "claude-web"], ["chatgpt.com", "chatgpt-web"], ["openai.com", "chatgpt-web"],
  ["grok.com", "grok"], ["x.ai", "grok"], ["perplexity.ai", "perplexity"], ["mistral.ai", "mistral-vibe-web"], ["notion.so", "notion-ai"], ["notion.com", "notion-ai"], ["manus.im", "manus"], ["replit.com", "replit"], ["lovable.dev", "lovable"], ["v0.app", "v0"], ["poe.com", "poe"], ["kimi.com", "kimi"], ["n8n.cloud", "n8n"], ["zapier.com", "zapier"], ["make.com", "make"], ["dust.tt", "dust"], ["devin.ai", "devin"],
];
/** Names apps send that differ from ours. */
const ALSO: Record<string, string> = {
  claudeai: "claude-web", anthropicclaudeai: "claude-web", openaimcp: "chatgpt-web", chatgpt: "chatgpt-web", codexmcpclient: "codex", codexcli: "codex", cursorvscode: "cursor", visualstudiocode: "vscode-copilot", vscode: "vscode-copilot", githubcopilot: "vscode-copilot",
  geminiclimcpclient: "gemini-cli", windsurfclient: "windsurf", antigravityclient: "google-antigravity", antigravity: "google-antigravity", lmstudiomcpbridge: "lm-studio", ampmcpclient: "amp", metamuse: "muse", musespark: "muse", musecode: "muse-code", grokbuild: "grok-build-cli", hermes: "hermes-agent",
};
const key = (text: string) => text.normalize("NFD").toLowerCase().replace(/[\p{M}\s._/@()-]/gu, "");
const COMPANY = new Map(clients.map((c) => [c.id, c.company]));
const NAMES = new Map([...clients.flatMap((c) => [[key(c.id), c.id], [key(c.name), c.id]] as [string, string][]), ...Object.entries(ALSO)]);
const byName = (text = "") => NAMES.get(key(text)) ?? NAMES.get(key(text).replace(/(mcp)?client$|mcp$|app$/, "")) ?? "";
const byHost = (host = "") => HOSTS.find(([domain]) => host === domain || host.endsWith(`.${domain}`))?.[1] ?? "";

export function identify({ host, client, said }: { host?: string; client?: string; said?: string }): string {
  const seen = byHost(host) || byName(client);
  const claimed = byName(said);
  // Several apps of one company connect the same way, and then the agent knows better which one it is in.
  return seen && claimed && COMPANY.get(seen) === COMPANY.get(claimed) ? claimed : seen || claimed;
}
