<script>
  import { fill, guidesPath, nameOf, put, words } from "../../src/guides/index.ts";
  import Copy from "./Copy.svelte";
  import Frame from "./Frame.svelte";
  import Rich from "../shared/Rich.svelte";
  let { client: c, lang, url } = $props();
  const t = words[lang];
  const f = (text) => fill(text, url, lang);
  const page = `${url}${guidesPath(lang)}/${c.id}.md`;
</script>

<Frame {lang} path={`/${c.id}`}>
  <article class="guide">
    <h1>{put(t.how, { name: nameOf(c, lang) })}</h1>
    <p class={`state ${c.support}`}>{t.support[c.support]}</p>
    <p class="trust ok" data-tested={c.id} data-long hidden></p>
    <p class="trust" data-untested={c.id}>{c.source_kind === "official" ? t.untestedLong : t.third}</p>
    {#if c.support !== "yes" && c.instead[lang]}<section class="instead"><h2>{t.instead}</h2><p><Rich text={f(c.instead[lang])} /></p></section>{/if}
    {#if c.plans[lang]}<section><h2>{t.plans}</h2><p><Rich text={f(c.plans[lang])} /></p></section>{/if}
    {#if c.steps[lang].length}<section><h2>{t.steps}</h2><ol class="steps">{#each c.steps[lang] as step}<li><Rich text={f(step)} /></li>{/each}</ol></section>{/if}
    {#if c.command}<section><h2>{t.command}</h2><Copy id="command" text={f(c.command)} {lang} label={t.command} /></section>{/if}
    {#if c.config}<section><h2>{c.config.path ? t.config : t.message}</h2>{#if c.config.path}<p>{t.file}: <code>{c.config.path}</code></p>{/if}<Copy id="config" text={f(c.config.code)} {lang} label={t.config} /></section>{/if}
    {#if c.after[lang]}<section><h2>{t.after}</h2><p><Rich text={f(c.after[lang])} /></p></section>{/if}
    {#if c.caveats[lang]}<section><h2>{t.caveats}</h2><p><Rich text={f(c.caveats[lang])} /></p></section>{/if}
    {#if c.header_variant}<section><h2>{t.header}</h2><p>{t.headerNote}</p><Copy id="header" text={f(c.header_variant)} {lang} label={t.header} /></section>{/if}
    {#if c.support !== "no"}<section><h2>{t.then}</h2><p>{t.thenText}</p></section>{/if}
    <section class="stuck"><h2>{t.stuck}</h2><Copy id="stuck" text={put(t.stuckPrompt, { page })} {lang} label={t.stuck} /></section>
    <p class="source">{t.source}: <a href={c.source} rel="noopener nofollow">{new URL(c.source).hostname.replace(/^www\./, "")}</a>. {t.checked} <time datetime={c.checked}>{new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(c.checked))}</time>.</p>
  </article>
</Frame>
