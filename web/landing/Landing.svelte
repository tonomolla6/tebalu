<script>
  import { TESTED } from "./tested.js";
  import Crowd from "./Crowd.svelte";
  import Pictogram from "./Pictogram.svelte";
  let { t, url } = $props();
  const fill = (text) => text.replace("{url}", url);
  const words = $derived(JSON.stringify(t.scene.decision));
  const STEPS = ["ask", "key", "door", "window"], INSIDE = ["mail", "tasks", "votes", "rules", "files", "search"];
</script>

{#snippet picture(name, width, height)}<span class="pic" data-scene={name}><noscript><img src={`/assets/scene-${name}.webp`} alt="" {width} {height} loading="lazy"></noscript></span>{/snippet}

<header class="top">
  <a class="brand" href={`/${t.lang}`}><span class="mark" aria-hidden="true"><!-- The brand mark goes here: 34x34, 30x30 on phones. Empty, it takes no room. --></span>Tebalu</a>
  <nav aria-label="Tebalu">{#each t.nav as [href, label]}<a class:near={href.startsWith("#")} {href}>{label}</a>{/each}<a href={t.other.href} hreflang={t.other.href.slice(1)}>{t.other.label}</a></nav>
</header>
<main>
  <section class="hero">
    <div class="room">
      <div class="pitch">
        <h1><span class="motto" lang="en"><span>{t.line[0]}</span> <span class="team">{t.line[1]}</span></span> <span class="what">{t.h1}</span></h1>
        <p class="lead">{t.lead}</p>
        <div class="copybox">
          <p id="prompt-label">{t.promptLabel}</p>
          <code id="prompt">{fill(t.prompt)}</code>
          <button type="button" data-copy="prompt" data-done={t.copied} aria-describedby="prompt-label">{t.copyButton}</button>
        </div>
        <p class="fine">{t.promptNote}</p>
      </div>
      <figure class="scene" data-words={words}>
        <figcaption>{t.scene.label}</figcaption>
        <div class="talk">
          {#each t.scene.messages as m}
            <div class={`line ${m.tone}`}><span class="tag">{m.who}</span><p>{m.text}</p></div>
          {/each}
        </div>
        <noscript><img class="photo" src={`/assets/crew-${t.lang}.webp`} alt="" width="900" height="576"></noscript>
        <div class="deal"><h2>{t.scene.decision.title}</h2><p>{t.scene.decision.text}</p></div>
        <Crowd names={t.scene.decision.votes} />
        <p class="done">{t.scene.decision.done}</p>
        <button class="play" type="button" data-pause={t.scene.controls.pause} data-go={t.scene.controls.go} data-again={t.scene.controls.again}><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path class="pause" d="M5 3h3.500v14H5zM11.500 3H15v14h-3.500z"/><path class="go" d="M5 2.500 16.500 10 5 17.500z"/><path class="again" d="M10 3a7 7 0 1 1-6.700 5l2.100.6A4.800 4.800 0 1 0 10 5.200V8L4.800 4.100 10 0z"/></svg><span>{t.scene.controls.again}</span></button>
      </figure>
    </div>
  </section>

  <section class="mess">
    <h2>{t.problem.h}</h2>
    <div class="pile">
      {#each t.problem.says as text}<p class="say"><i></i><i></i><i></i><i></i><i></i><i></i><q>{text}</q></p>{/each}
    </div>
    <p class="again">{t.problem.again}</p>
    <p class="answer">{t.problem.p}</p>
  </section>

  <section class="band company">
    <div class="intro-two"><h2>{t.company.h}</h2><p>{t.company.p}</p></div>
    <figure class="office">
      {@render picture("desk", 1100, 300)}
      <div class="wallboard">
        <ul class="leads">{#each t.company.leads as [area, who, tone]}<li><strong>{area}</strong><span>{t.company.lead} <b class={tone}>{who}</b></span></li>{/each}</ul>
        <figcaption>{t.company.label}</figcaption>
        <div class="lanes">
          {#each t.company.columns as [name, cards]}
            <section class="lane"><h3>{name}</h3>
              <ul>{#each cards as c}
                <li class="ticket" class:stuck={c.blocked} data-id={c.id}>
                  <span class="area">{c.area}</span>
                  <strong>{c.title}</strong>
                  {#if c.who}<b class={c.tone}>{c.who}</b>{/if}
                  {#if c.blocked}<em>{c.blocked}</em>{/if}
                  {#if c.high}<em class="high">{c.high}</em>{/if}
                  {#each c.notes ?? [] as note}<span class="note">{note}</span>{/each}
                </li>
              {/each}</ul>
            </section>
          {/each}
        </div>
      </div>
      <div class="today">
        <h3>{t.company.today.h}</h3>
        <p>{t.company.today.p}</p>
        <dl>{#each t.company.today.rows as [what, who, tone, text]}<div class:ask={!who}><dt>{what}</dt><dd>{#if who}<b class={tone}>{who}</b> {/if}{text}</dd></div>{/each}</dl>
      </div>
    </figure>
  </section>

  <section class="band route" id="como">
    <h2>{t.steps.h}</h2>
    <ol class="steps">
      {#each t.steps.items as [h, p], i}<li>{@render picture(STEPS[i], 640, 640)}<h3>{h}</h3><p>{p}</p></li>{/each}
    </ol>
  </section>

  <section class="band lockers">
    <h2>{t.inside.h}</h2>
    <dl class="inside">{#each t.inside.items as [h, p], i}<div><dt>{@render picture(INSIDE[i], 640, 440)}{h}</dt><dd>{p}</dd></div>{/each}</dl>
  </section>

  <section class="band gate" id="conectar">
    <div class="sign">
      <h2>{t.connect.h}</h2>
      <p class="intro">{t.connect.p}</p>
      <div class="copybox"><code id="address">{fill(t.connect.address)}</code><button type="button" data-copy="address" data-done={t.copied}>{t.copyButton}</button></div>
    </div>
    <table>
      <thead><tr>{#each t.connect.head as h}<th scope="col">{h}</th>{/each}</tr></thead>
      <tbody>{#each t.connect.rows as [app, how, key]}<tr><th scope="row"><span class="flap">{app}</span></th><td>{how}</td><td><span class={TESTED.has(key) ? "ok" : "pending"}>{TESTED.has(key) ? t.connect.tested : t.connect.untested}</span></td></tr>{/each}</tbody>
    </table>
    <a class="way" href={t.connect.guides.href}><span>{t.connect.guides.label}</span><svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path d="M5 24h36M26 8l16 16-16 16" /></svg></a>
  </section>

  <section class="band safety" id="antes">
    <div class="card">
      <h2>{t.before.h}</h2>
      <dl class="before">{#each t.before.items as [h, p], i}<div><dt><Pictogram index={i} /><span class="label">{h}</span></dt><dd>{p}</dd></div>{/each}</dl>
    </div>
  </section>

  <section class="open">
    <div><h2>{t.open.h}</h2><p>{t.open.p}</p><a class="button" href={t.repo}>{t.open.button}</a></div>
    {@render picture("kit", 900, 700)}
  </section>
</main>
<footer class="bottom">
  <div class="dark" aria-hidden="true">{#each ["a", "b", "c"] as who}<span class={who}><i></i><i></i></span>{/each}</div>
  <nav aria-label="Tebalu"><a href="https://tonomolla.com">{t.footer.by}</a><a href={t.privacy}>{t.footer.privacy}</a><a href={t.repo}>GitHub</a><a href={t.other.href}>{t.other.label}</a></nav>
</footer>
