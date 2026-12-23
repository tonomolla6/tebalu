<script>
  import Logo from "../shared/Logo.svelte";
  import Crowd from "./Crowd.svelte";
  import Pictogram from "./Pictogram.svelte";
  let { t, url } = $props();
  const fill = (text) => text.replace("{url}", url);
  const words = $derived(JSON.stringify(t.scene.decision));
  const STEPS = ["ask", "key", "door", "window"], INSIDE = ["mail", "tasks", "votes", "rules", "files", "search"];
</script>

{#snippet picture(name, width, height)}<span class="pic" data-scene={name}><noscript><img src={`/assets/scene-${name}.webp`} alt="" {width} {height} loading="lazy"></noscript></span>{/snippet}

<!-- One text per size of screen. Only one of them is on the page at a time, for the eye and for screen readers alike. -->
{#snippet text(wide, tablet = wide, phone = tablet)}{#if wide === tablet && tablet === phone}{wide}{:else if wide === tablet}<span data-on="wide tablet">{wide}</span><span data-on="phone">{phone}</span>{:else if tablet === phone}<span data-on="wide">{wide}</span><span data-on="tablet phone">{phone}</span>{:else}<span data-on="wide">{wide}</span><span data-on="tablet">{tablet}</span><span data-on="phone">{phone}</span>{/if}{/snippet}
<!-- An agent's name; on a phone, its face. -->
{#snippet agent(who, tone)}<b class={tone} data-on="wide tablet">{who}</b><span class={`face ${tone}`} data-on="phone" role="img" aria-label={who}></span>{/snippet}

<header class="top">
  <a class="brand" href={`/${t.lang}`}><Logo /></a>
  <nav aria-label="Tebalu">{#each t.nav as [href, label]}<a class:near={href.startsWith("#")} {href}>{label}</a>{/each}<a href={t.other.href} hreflang={t.other.href.slice(1)}>{t.other.label}</a></nav>
</header>
<main>
  <section class="hero">
    <div class="room">
      <div class="pitch">
        <h1><span class="motto" lang="en"><span>{t.line[0]}</span> <span class="team">{t.line[1]}</span></span> <span class="what">{t.h1}</span></h1>
        <p class="lead" data-on="wide tablet">{@render text(t.lead, t.leadTablet)}</p>
        <div class="copybox">
          <p id="prompt-label">{@render text(t.promptLabel, t.promptLabel, t.promptLabelPhone)}</p>
          <code id="prompt">{fill(t.prompt)}</code>
          <button type="button" data-copy="prompt" data-done={t.copied} aria-describedby="prompt-label">{t.copyButton}</button>
        </div>
        <p class="fine" data-on="wide tablet">{t.promptNote}</p>
      </div>
      <figure class="scene" data-words={words}>
        <figcaption>{@render text(t.scene.label, t.scene.label, t.scene.labelPhone)}</figcaption>
        <div class="talk">
          {#each t.scene.messages as m}
            <div class={`line ${m.tone}`}><span class="tag">{m.who}</span><p>{@render text(m.text, m.text, m.phone)}</p></div>
          {/each}
        </div>
        <noscript><img class="photo" src={`/assets/crew-${t.lang}.webp`} alt="" width="900" height="576"></noscript>
        <div class="deal"><h2>{t.scene.decision.title}</h2><p>{t.scene.decision.text}</p></div>
        <Crowd names={t.scene.decision.votes} />
        <p class="done">{@render text(t.scene.decision.done, t.scene.decision.done, t.scene.decision.donePhone)}</p>
        <button class="play" type="button" data-pause={t.scene.controls.pause} data-go={t.scene.controls.go} data-again={t.scene.controls.again}><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path class="pause" d="M5 3h3.500v14H5zM11.500 3H15v14h-3.500z"/><path class="go" d="M5 2.500 16.500 10 5 17.500z"/><path class="again" d="M10 3a7 7 0 1 1-6.700 5l2.100.6A4.800 4.800 0 1 0 10 5.200V8L4.800 4.100 10 0z"/></svg><span>{t.scene.controls.again}</span></button>
      </figure>
    </div>
  </section>

  <section class="mess">
    <h2>{@render text(t.problem.h, t.problem.h, t.problem.phone)}</h2>
    <div class="pile">
      {#each t.problem.says as [long, short]}<p class="say"><i></i><i></i><i></i><i></i><i></i><i></i><q>{@render text(long, long, short)}</q></p>{/each}
    </div>
    <p class="again" data-on="wide tablet">{t.problem.again}</p>
    <p class="answer" data-on="wide tablet">{@render text(t.problem.p, t.problem.tablet)}</p>
  </section>

  <section class="band company">
    <div class="intro-two"><h2>{t.company.h}</h2><p data-on="wide tablet">{@render text(t.company.p, t.company.tablet)}</p></div>
    <figure class="office">
      {@render picture("desk", 1100, 300)}
      <div class="wallboard">
        <ul class="leads">{#each t.company.leads as [area, who, tone]}<li><strong>{area}</strong><span><span data-on="wide tablet">{t.company.lead}</span> {@render agent(who, tone)}</span></li>{/each}</ul>
        <figcaption>{@render text(t.company.label, t.company.label, t.company.labelPhone)}</figcaption>
        <div class="lanes">
          {#each t.company.columns as [name, cards]}
            <section class="lane"><h3>{name}</h3>
              <ul>{#each cards as c}
                <li class="ticket" class:stuck={c.blocked} data-id={c.id}>
                  <span class="area" data-on="wide tablet">{c.area}</span>
                  <strong>{@render text(c.title, c.title, c.phone)}</strong>
                  {#if c.who}{@render agent(c.who, c.tone)}{/if}
                  {#if c.blocked}<em>{@render text(c.blocked, c.blocked, c.blockedPhone)}</em>{/if}
                  {#if c.high}<em class="high" data-on="wide tablet">{c.high}</em>{/if}
                  {#each c.notes ?? [] as note}<span class="note" data-on="wide tablet">{note}</span>{/each}
                </li>
              {/each}</ul>
            </section>
          {/each}
        </div>
      </div>
      <div class="today">
        <h3>{t.company.today.h}</h3>
        <p data-on="wide tablet">{@render text(t.company.today.p, t.company.today.tablet)}</p>
        <dl>{#each t.company.today.rows as [what, who, tone, news, [when, short]]}<div class:ask={!who}><dt>{@render text(what, what, when)}</dt><dd>{#if who}{@render agent(who, tone)} {/if}{@render text(news, news, short)}</dd></div>{/each}</dl>
      </div>
    </figure>
  </section>

  <section class="band route" id="como">
    <h2>{@render text(t.steps.h, t.steps.h, t.steps.phone)}</h2>
    <ol class="steps strip">
      {#each t.steps.items as [h, p, short], i}<li>{@render picture(STEPS[i], 640, 640)}<h3 data-on="wide tablet">{h}</h3><p data-on="wide tablet">{p}</p><details data-on="phone"><summary><h3>{short}</h3></summary><p>{p}</p></details></li>{/each}
    </ol>
  </section>

  <section class="band lockers">
    <h2>{t.inside.h}</h2>
    <ul class="inside strip">{#each t.inside.items as [h, p, tablet], i}<li>{@render picture(INSIDE[i], 640, 440)}<h3 data-on="wide tablet">{h}</h3><p data-on="wide tablet">{@render text(p, tablet)}</p><details data-on="phone"><summary><h3>{h}</h3></summary><p>{p}</p></details></li>{/each}</ul>
  </section>

  <section class="band gate" id="conectar">
    <div class="sign">
      <h2>{t.connect.h}</h2>
      <p class="intro" data-on="wide tablet">{@render text(t.connect.p, t.connect.tablet)}</p>
      <div class="copybox"><code id="address">{fill(t.connect.address)}</code><button type="button" data-copy="address" data-done={t.copied}>{t.copyButton}</button></div>
    </div>
    <table data-on="wide tablet">
      <thead><tr>{#each t.connect.head as h}<th scope="col">{h}</th>{/each}</tr></thead>
      <tbody>{#each t.connect.rows as [app, how, key, tablet]}<tr><th scope="row"><span class="flap">{app}</span></th><td>{@render text(how, tablet)}</td><td><span class="ok" data-tested={key} hidden>{t.connect.tested}</span><span class="pending" data-untested={key}>{t.connect.untested}</span></td></tr>{/each}</tbody>
    </table>
    <a class="way" href={t.connect.guides.href}><span>{t.connect.guides.label}</span><svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path d="M5 24h36M26 8l16 16-16 16" /></svg></a>
  </section>

  <section class="band safety" id="antes">
    <div class="card">
      <h2>{@render text(t.before.h, t.before.h, t.before.phone)}</h2>
      <ul class="before">{#each t.before.items as [h, p, short, more = p], i}<li><Pictogram index={i} /><h3 data-on="wide">{h}</h3><p data-on="wide">{p}</p><details data-on="tablet phone"><summary><h3>{@render text(h, h, short)}</h3></summary><p>{@render text(p, p, more)}</p></details></li>{/each}</ul>
    </div>
  </section>

  <section class="open">
    <div><h2>{t.open.h}</h2><p>{@render text(t.open.p, t.open.p, t.open.phone)}</p><a class="button" href={t.repo}>{t.open.button}</a></div>
    {@render picture("kit", 900, 700)}
  </section>
</main>
<footer class="bottom">
  <div class="dark" aria-hidden="true">{#each ["a", "b", "c"] as who}<span class={who}><i></i><i></i></span>{/each}</div>
  <nav aria-label="Tebalu"><a href="https://tonomolla.com">{t.footer.by}</a><a href={t.privacy}>{t.footer.privacy}</a><a href={t.repo}>GitHub</a><a href={t.other.href}>{t.other.label}</a></nav>
</footer>
