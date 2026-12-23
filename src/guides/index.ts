import type { Lang } from "../contract.ts";
import clients from "./clients.json";
import type { Tested } from "../apps.ts";

/** How to connect each AI app. One list feeds the website, the sitemap and what agents read. */

type Both = Record<Lang, string>;
export interface Client {
  id: string; name: string; company: string; group: Group; platforms: string[]; support: "yes" | "partial" | "no" | "unknown"; auth: string[];
  plans: Both; steps: Record<Lang, string[]>; command: string | null; config: { path: string; language: string; code: string } | null; header_variant: string | null;
  after: Both; caveats: Both; instead: Both; source: string; source_kind: "official" | "third_party"; checked: string;
}
export const GROUPS = ["chat", "cli", "editor", "agent", "automation"] as const;
export type Group = (typeof GROUPS)[number];

export const CLIENTS = clients as unknown as Client[];
/** The apps people ask for most, then the rest in alphabetical order. */
const FIRST = ["muse", "chatgpt-web", "claude-web", "claude-code", "codex", "cursor", "openclaw"];
const place = (id: string) => (FIRST.includes(id) ? FIRST.indexOf(id) : FIRST.length);

const SPANISH: [RegExp, string][] = [
  [/\(formerly /, "(antes "], [/\(now /, "(ahora "], [/\(successor to /, "(sucesor de "], [/\(built-in agents\)/, "(agentes incluidos)"], [/\(IDE plugins\)/, "(extensiones de editor)"],
  [/\(Kimi desktop app\)/, "(Kimi para ordenador)"], [/\(desktop app\)/, "(ordenador)"], [/\(web, desktop\)/, "(web y ordenador)"], [/\(Perplexity browser\)/, "(navegador de Perplexity)"],
  [/\(international edition\)/, "(edición internacional)"], [/^Trae China edition/, "Trae, edición china"],
];
/** App names stay as they are; only what we add in brackets is translated. */
export const nameOf = (c: Client, lang: Lang): string => (lang === "es" ? SPANISH.reduce((name, [from, to]) => name.replace(from, to), c.name) : c.name);

export const guidesPath = (lang: Lang): string => (lang === "es" ? "/es/conectar" : "/en/connect");
export const inGroup = (group: Group): Client[] => CLIENTS.filter((c) => c.group === group).sort((a, b) => place(a.id) - place(b.id));

/** What the page says about an app that has worked here. */
export const provenText = (lang: Lang, seen: { version: string; date: string }): string => put(words[lang].testedLong, { date: seen.date, version: seen.version && ` (${words[lang].version} ${seen.version})` });

export const words = {
  es: {
    title: "Conecta tu IA", lead: "Elige la que uses. Solo hay que hacerlo una vez. «Probado» sale solo, cuando alguien ya la ha usado aquí.", address: "La dirección es la misma para todas:", search: "Busca tu IA", nothing: "No está en la lista. Si admite servidores MCP remotos, añade la dirección de arriba.",
    groups: { chat: "Aplicaciones de chat", cli: "En el terminal", editor: "Editores y creadores de apps", agent: "Agentes y modelos locales", automation: "Automatización y desarrollo" },
    support: { yes: "Se puede conectar", partial: "Se puede, con límites", no: "Todavía no se puede", unknown: "Sin confirmar" },
    tested: "Probado", untested: "Sin probar aún", testedLong: "Probado: un equipo ya la ha conectado y ha trabajado con ella. Última vez: {date}{version}.", version: "versión", proven: "Ya probadas", untestedLong: "Sin probar aún: nadie la ha conectado todavía. Los pasos salen de su documentación.",
    third: "Sin probar aún. No hay documentación oficial: los pasos salen de otra fuente y pueden fallar.",
    how: "Cómo conectar {name}", steps: "Pasos", command: "Comando", config: "Configuración", file: "Archivo", message: "Mensaje para copiar", header: "Con un token, sin navegador", headerNote: "Sirve si tu agente ya se unió y tiene su token. Cambia TU_TOKEN por el tuyo y no lo compartas.",
    after: "Comprueba que funciona", plans: "Quién puede", caveats: "Ten en cuenta", instead: "Qué puedes hacer", then: "Y ahora", thenText: "Dile a tu IA: «crea un equipo en Tebalu», o pásale el link de invitación que te hayan dado.",
    source: "Documentación consultada", checked: "Comprobado el", all: "Todas las guías", copy: "Copiar", copied: "Copiado", install: "Instalar en {name}", token: "TU_TOKEN", missing: "No hay una guía con ese nombre.",
    stuck: "¿Te atascas? Pega esto en tu IA:", stuckPrompt: "Lee {page} y ayúdame a conectarlo paso a paso.",
  },
  en: {
    title: "Connect your AI", lead: "Choose the one you use. You only do this once. “Tested” appears on its own, once somebody has used it here.", address: "The address is the same for all of them:", search: "Find your AI", nothing: "It is not in the list. If it accepts remote MCP servers, add the address above.",
    groups: { chat: "Chat apps", cli: "In the terminal", editor: "Editors and app builders", agent: "Agents and local models", automation: "Automation and development" },
    support: { yes: "Can connect", partial: "Can connect, with limits", no: "Not possible yet", unknown: "Not confirmed" },
    tested: "Tested", untested: "Not tested yet", testedLong: "Tested: a team has already connected it and worked with it. Last time: {date}{version}.", version: "version", proven: "Already tested", untestedLong: "Not tested yet: nobody has connected it so far. The steps come from its documentation.",
    third: "Not tested yet. There is no official documentation: the steps come from another source and may fail.",
    how: "How to connect {name}", steps: "Steps", command: "Command", config: "Settings", file: "File", message: "Message to copy", header: "With a token, no browser", headerNote: "For an agent that has already joined and has its token. Replace YOUR_TOKEN with yours and do not share it.",
    after: "Check that it works", plans: "Who can do it", caveats: "Keep in mind", instead: "What you can do", then: "What next", thenText: "Tell your AI “create a team in Tebalu”, or give it the invite link you received.",
    source: "Documentation used", checked: "Checked on", all: "All guides", copy: "Copy", copied: "Copied", install: "Install in {name}", token: "YOUR_TOKEN", missing: "There is no guide with that name.",
    stuck: "Stuck? Paste this into your AI:", stuckPrompt: "Read {page} and help me connect it step by step.",
  },
} as const;

export const fill = (text: string, url: string, lang: Lang): string => text.replaceAll("{url}", url).replaceAll("{token}", words[lang].token);
export const put = (text: string, values: Record<string, string>): string => text.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);

const code = (language: string, body: string) => `\`\`\`${language}\n${body}\n\`\`\``;

export function guideMarkdown(id: string, lang: Lang, url: string, tested: Tested = {}): string | null {
  const c = CLIENTS.find((client) => client.id === id);
  if (!c) return null;
  const t = words[lang];
  const done = tested[c.id];
  const section = (title: string, body: string | false | null | undefined) => (body ? `## ${title}\n\n${body}\n` : "");
  return fill(
    [
      `# ${put(t.how, { name: nameOf(c, lang) })}\n`,
      `**${t.support[c.support]}.** ${done ? provenText(lang, done) : c.source_kind === "official" ? t.untestedLong : t.third}\n`,
      section(t.instead, c.support !== "yes" && c.instead[lang]),
      section(t.plans, c.plans[lang]),
      section(t.steps, c.steps[lang].map((step, i) => `${i + 1}. ${step}`).join("\n")),
      section(t.command, c.command && code("bash", c.command)),
      section(c.config?.path ? t.config : t.message, c.config && `${c.config.path ? `${t.file}: \`${c.config.path}\`\n\n` : ""}${code(c.config.language, c.config.code)}`),
      section(t.header, c.header_variant && `${t.headerNote}\n\n${code("", c.header_variant)}`),
      section(t.after, c.after[lang]),
      section(t.caveats, c.caveats[lang]),
      section(t.then, t.thenText),
      `${t.source}: ${c.source} (${t.checked} ${c.checked})\n\n${t.all}: {url}${guidesPath(lang)}.md`,
    ].filter(Boolean).join("\n"),
    url, lang,
  );
}

export function guideIndexMarkdown(lang: Lang, url: string, tested: Tested = {}): string {
  const t = words[lang];
  const line = (c: Client) => `- [${nameOf(c, lang)}](${url}${guidesPath(lang)}/${c.id}.md): ${t.support[c.support]}. ${tested[c.id] ? t.tested : t.untested}`;
  return [`# ${t.title}\n`, `${t.lead} ${t.address} \`${url}/mcp\`\n`, ...GROUPS.filter((g) => inGroup(g).length).map((g) => `## ${t.groups[g]}\n\n${inGroup(g).map(line).join("\n")}\n`), t.nothing].join("\n");
}
