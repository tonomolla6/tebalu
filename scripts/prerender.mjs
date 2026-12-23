// Writes the landing and privacy pages as plain HTML, so they work without JavaScript.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";

const url = existsSync("deploy.local.json") ? new URL(JSON.parse(readFileSync("deploy.local.json", "utf8")).url).origin : (process.env.PUBLIC_URL ?? "http://localhost:8787");
const vite = await createServer({ configFile: "vite.config.js", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom", logLevel: "error" });
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

try {
  // Same Svelte instance as the components, so both share their rendering context.
  const { render } = await vite.ssrLoadModule("svelte/server");
  const { copy } = await vite.ssrLoadModule("/landing/copy.js");
  const pages = { "": (await vite.ssrLoadModule("/landing/Landing.svelte")).default, "-privacy": (await vite.ssrLoadModule("/landing/Privacy.svelte")).default };
  for (const t of Object.values(copy)) {
    for (const [suffix, component] of Object.entries(pages)) {
      const { body } = render(component, { props: { t, url } });
      const path = suffix ? t.privacy : `/${t.lang}`;
      const otherPath = (lang) => (suffix ? copy[lang].privacy : `/${lang}`);
      const title = suffix ? `${t.privacyPage.title} · AgentCrewroom` : t.title;
      const schema = suffix ? "" : `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "AgentCrewroom", url: url + path, description: t.description, applicationCategory: "BusinessApplication", operatingSystem: "Web", license: "https://opensource.org/license/mit", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" }, author: { "@type": "Person", name: "Tono Mollá", url: "https://tonomolla.com" } }).replaceAll("<", "\\u003c")}</script>\n`;
      writeFileSync(`dist/static/${t.lang}${suffix}.html`, `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(t.description)}">
<link rel="canonical" href="${url}${path}">
<link rel="alternate" hreflang="es" href="${url}${otherPath("es")}">
<link rel="alternate" hreflang="en" href="${url}${otherPath("en")}">
<link rel="alternate" hreflang="x-default" href="${url}${suffix ? otherPath("en") : "/"}">
<link rel="alternate" type="text/markdown" href="${url}/start.md?lang=${t.lang}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(t.description)}">
<meta property="og:url" content="${url}${path}">
<meta property="og:image" content="${url}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffcf0d">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/base.css">
<link rel="stylesheet" href="/assets/landing.css">
${schema}</head>
<body>
${body}
<script type="module" src="/assets/landing.js"></script>
</body>
</html>
`);
    }
  }
  const paths = Object.values(copy).flatMap((t) => [`/${t.lang}`, t.privacy]);
  writeFileSync("dist/static/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${url}${p}</loc></url>`).join("")}</urlset>\n`);
} finally {
  await vite.close();
}
