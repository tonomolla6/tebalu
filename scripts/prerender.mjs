// Writes the landing, the guides and the privacy pages as plain HTML, so they work without JavaScript.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const url = existsSync("deploy.local.json") ? new URL(JSON.parse(readFileSync("deploy.local.json", "utf8")).url).origin : (process.env.PUBLIC_URL ?? "http://localhost:8787");
const vite = await createServer({ configFile: "vite.config.js", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom", logLevel: "error" });
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

try {
  // Same Svelte instance as the components, so both share their rendering context.
  const { render } = await vite.ssrLoadModule("svelte/server");
  const { copy } = await vite.ssrLoadModule("/landing/copy.js");
  const pages = { "": (await vite.ssrLoadModule("/landing/Landing.svelte")).default, "-privacy": (await vite.ssrLoadModule("/landing/Privacy.svelte")).default };
  const { CLIENTS, guidesPath, put, words } = await vite.ssrLoadModule("/../src/guides/index.ts");
  const GuideIndex = (await vite.ssrLoadModule("/guides/Index.svelte")).default;
  const Guide = (await vite.ssrLoadModule("/guides/Guide.svelte")).default;
  mkdirSync("dist/static/guides/es", { recursive: true });
  mkdirSync("dist/static/guides/en", { recursive: true });
  const paths = [];

  /** One finished page. `at` gives its address in each language. */
  const write = ({ file, lang, at, title, description, component, props, styles, script, text, schema }) => {
    const { body } = render(component, { props });
    paths.push(at(lang));
    writeFileSync(`dist/static/${file}`, `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${url}${at(lang)}">
<link rel="alternate" hreflang="es" href="${url}${at("es")}">
<link rel="alternate" hreflang="en" href="${url}${at("en")}">
<link rel="alternate" hreflang="x-default" href="${url}${at("x") ?? at("en")}">
<link rel="alternate" type="text/markdown" href="${url}${text}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${url}${at(lang)}">
<meta property="og:image" content="${url}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffcf0d">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<link rel="preload" href="/assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<script src="/assets/first-paint.js"></script>
<link rel="stylesheet" href="/assets/base.css">
<link rel="stylesheet" href="/assets/${styles}.css">
${schema ? `<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script>\n` : ""}</head>
<body>
${body}
<script type="module" src="/assets/${script}.js"></script>
</body>
</html>
`);
  };

  for (const t of Object.values(copy)) {
    const lang = t.lang;
    const app = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Tebalu", url: `${url}/${lang}`, description: t.description, applicationCategory: "BusinessApplication", operatingSystem: "Web", license: "https://opensource.org/license/mit", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" }, author: { "@type": "Person", name: "Tono Mollá", url: "https://tonomolla.com" } };
    const shared = { lang, styles: "landing", script: "landing", text: `/start.md?lang=${lang}`, props: { t, url } };
    write({ ...shared, file: `${lang}.html`, at: (l) => (l === "x" ? "/" : `/${l}`), title: t.title, description: t.description, component: pages[""], schema: app });
    write({ ...shared, file: `${lang}-privacy.html`, at: (l) => copy[l]?.privacy, title: `${t.privacyPage.title} · Tebalu`, description: t.description, component: pages["-privacy"] });
    const g = words[lang];
    const guide = { lang, styles: "guides", script: "guides" };
    write({ ...guide, file: `guides/${lang}.html`, at: (l) => (l === "x" ? undefined : guidesPath(l)), text: `${guidesPath(lang)}.md`, title: `${g.title} · Tebalu`, description: g.lead, component: GuideIndex, props: { lang, url } });
    for (const client of CLIENTS) {
      write({ ...guide, file: `guides/${lang}/${client.id}.html`, at: (l) => (l === "x" ? undefined : `${guidesPath(l)}/${client.id}`), text: `${guidesPath(lang)}/${client.id}.md`, title: `${put(g.how, { name: client.name })} · Tebalu`, description: `${put(g.how, { name: client.name })}. ${g.support[client.support]}.`, component: Guide, props: { client, lang, url } });
    }
  }
  writeFileSync("dist/static/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${url}${p}</loc></url>`).join("")}</urlset>\n`);
} finally {
  await vite.close();
}
