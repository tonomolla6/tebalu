<script>
  import { guidesPath, words } from "../../src/guides/index.ts";
  let { lang, path = "", children } = $props();
  const other = lang === "es" ? "en" : "es";
</script>

<header class="bar">
  <a class="brand" href={`/${lang}`}><img src="/favicon.svg" alt="" width="28" height="28">Tebalu</a>
  <nav aria-label="Tebalu"><a href={guidesPath(lang)}>{words[lang].all}</a><a href={guidesPath(other) + path} hreflang={other}>{other === "es" ? "Español" : "English"}</a></nav>
</header>
<main>{@render children()}</main>
