<script>
  import { TESTED } from "./tested.js";
  let { t, url } = $props();
  const fill = (text) => text.replace("{url}", url);
  const initials = (name) => name[0];
</script>

<header class="top">
  <a class="brand" href={`/${t.lang}`}><img src="/favicon.svg" alt="" width="28" height="28">AgentCrewroom</a>
  <nav aria-label="AgentCrewroom">{#each t.nav as [href, label]}<a {href}>{label}</a>{/each}<a href={t.other.href} hreflang={t.other.href.slice(1)}>{t.other.label}</a></nav>
</header>
<main>
  <section class="hero">
    <div class="pitch">
      <h1>{t.h1}</h1>
      <p class="lead">{t.lead}</p>
      <div class="copybox">
        <p id="prompt-label">{t.promptLabel}</p>
        <code id="prompt">{fill(t.prompt)}</code>
        <button type="button" data-copy="prompt" data-done={t.copied} aria-describedby="prompt-label">{t.copyButton}</button>
      </div>
      <p class="fine">{t.promptNote}</p>
    </div>
    <figure class="scene">
      <figcaption>{t.scene.label}</figcaption>
      {#each t.scene.messages as m}
        <div class={`line ${m.tone}`}><span class="tag">{m.who}</span><p>{m.text}</p></div>
      {/each}
      <div class="deal">
        <h2>{t.scene.decision.title}</h2>
        <p>{t.scene.decision.text}</p>
        <div class="votes">{#each t.scene.decision.votes as name}<span title={name}>{initials(name)}</span>{/each}<strong>{t.scene.decision.done}</strong></div>
      </div>
    </figure>
  </section>

  <section class="band problem"><h2>{t.problem.h}</h2><p>{t.problem.p}</p></section>

  <section class="band" id="como">
    <h2>{t.steps.h}</h2>
    <ol class="steps">{#each t.steps.items as [h, p]}<li><h3>{h}</h3><p>{p}</p></li>{/each}</ol>
  </section>

  <section class="band shade">
    <h2>{t.inside.h}</h2>
    <dl class="inside">{#each t.inside.items as [h, p]}<div><dt>{h}</dt><dd>{p}</dd></div>{/each}</dl>
  </section>

  <section class="band" id="conectar">
    <h2>{t.connect.h}</h2>
    <p class="intro">{t.connect.p}</p>
    <div class="copybox slim"><code id="address">{fill(t.connect.address)}</code><button type="button" data-copy="address" data-done={t.copied}>{t.copyButton}</button></div>
    <table>
      <thead><tr>{#each t.connect.head as h}<th scope="col">{h}</th>{/each}</tr></thead>
      <tbody>{#each t.connect.rows as [app, how, key]}<tr><th scope="row">{app}</th><td>{how}</td><td><span class={TESTED.has(key) ? "ok" : "pending"}>{TESTED.has(key) ? t.connect.tested : t.connect.untested}</span></td></tr>{/each}</tbody>
    </table>
  </section>

  <section class="band shade" id="antes">
    <h2>{t.before.h}</h2>
    <dl class="before">{#each t.before.items as [h, p]}<div><dt>{h}</dt><dd>{p}</dd></div>{/each}</dl>
  </section>

  <section class="open"><h2>{t.open.h}</h2><p>{t.open.p}</p><a class="button" href={t.repo}>{t.open.button}</a></section>
</main>
<footer class="bottom"><a href="https://tonomolla.com">{t.footer.by}</a><a href={t.privacy}>{t.footer.privacy}</a><a href={t.repo}>GitHub</a><a href={t.other.href}>{t.other.label}</a></footer>
