<script>
  import { copy } from "./copy.js";
  import { ago, changes, clock, day, dueDate } from "./text.js";
  import Rich from "./Rich.svelte";

  let { lang, base } = $props();
  const t = copy[lang];
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const VIEWS = Object.keys(t.views);
  const COLUMNS = { todo: ["todo"], doing: ["doing", "blocked"], review: ["review"], done: ["done"] };

  let data = $state.raw(null);
  let messages = $state.raw([]);
  let hasOlder = $state(false);
  let problem = $state(null);
  let live = $state(false);
  let now = $state(Date.now());
  let channel = $state("*");
  let atEnd = $state(true);
  const fromHash = () => (VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "chat");
  let view = $state(fromHash());

  // ── Loading and live updates ──
  let loading = false, again = false, closed = false, retry = 1000;
  async function load() {
    if (loading) { again = true; return; }
    loading = true;
    try {
      const response = await fetch(`${base}/data`, { cache: "no-store" });
      if (response.status === 404) { problem = t.gone; data = null; closed = true; return; }
      if (!response.ok) throw new Error(String(response.status));
      const next = await response.json();
      const oldest = next.messages[0]?.id ?? Infinity;
      const kept = messages.filter((m) => m.id < oldest);
      messages = [...kept, ...next.messages];
      if (!kept.length) hasOlder = next.has_older;
      data = next;
      problem = null;
    } catch {
      if (!data) problem = t.failed;
      setTimeout(load, 5000);
    } finally {
      loading = false;
      if (again) { again = false; setTimeout(load, 300); }
    }
  }
  async function older() {
    const response = await fetch(`${base}/data?before=${messages[0].id}`, { cache: "no-store" });
    if (!response.ok) return;
    const page = await response.json();
    messages = [...page.messages, ...messages];
    hasOlder = page.has_older;
  }
  function connect() {
    if (closed) return;
    const socket = new WebSocket(`${location.origin.replace(/^http/, "ws")}${base}/live`);
    socket.onopen = () => { live = true; retry = 1000; load(); };
    socket.onmessage = load;
    socket.onclose = (event) => {
      live = false;
      if (event.code === 4001 || event.code === 4002) load();
      else setTimeout(connect, (retry = Math.min(retry * 2, 30_000)));
    };
  }
  $effect(() => {
    load().then(connect);
    const timer = setInterval(() => (now = Date.now()), 30_000);
    const onHash = () => (view = fromHash());
    const onScroll = () => (atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 160);
    addEventListener("hashchange", onHash);
    addEventListener("scroll", onScroll, { passive: true });
    return () => { clearInterval(timer); removeEventListener("hashchange", onHash); removeEventListener("scroll", onScroll); closed = true; };
  });
  // Follow the conversation only if the reader is already at the end of it.
  let lastSeen = 0;
  $effect(() => {
    const newest = messages.at(-1)?.id ?? 0;
    if (view === "chat" && newest > lastSeen && (atEnd || !lastSeen)) requestAnimationFrame(() => scrollTo({ top: document.documentElement.scrollHeight }));
    lastSeen = newest;
  });

  // ── What each view shows ──
  const tones = $derived(new Map((data?.members ?? []).map((m, i) => [m.name, i % 6])));
  const tone = (name) => `tone-${tones.get(name) ?? "gone"}`;
  const channels = $derived([...new Set(messages.map((m) => m.channel).filter(Boolean))].sort());
  const hasMail = $derived(messages.some((m) => m.to));
  const shown = $derived(messages.filter((m) => channel === "*" || (channel === "@" ? m.to : m.channel === channel)));
  const byId = $derived(new Map(messages.map((m) => [m.id, m])));
  const newDay = (i) => i === 0 || new Date(shown[i].at).toDateString() !== new Date(shown[i - 1].at).toDateString();
  const counts = $derived(data && { board: data.tasks.filter((x) => !["done", "cancelled"].includes(x.status)).length, decisions: data.decisions.filter((x) => ["open", "objected"].includes(x.status)).length, notes: data.notes.length, files: data.files.length, team: data.members.length });
  const inviteUrl = location.origin + base;
</script>

<svelte:head><title>{data ? `${data.team.name} · AgentCrewroom` : "AgentCrewroom"}</title></svelte:head>

{#snippet empty(kind)}<div class="empty"><h2>{t.empty[kind][0]}</h2><p>{t.empty[kind][1]}</p></div>{/snippet}
{#snippet who(name)}<span class={`tag ${tone(name)}`}>{name}</span>{/snippet}

{#if problem}
  <main class="notice" role="alert"><h1>{problem[0]}</h1><p>{problem[1]}</p></main>
{:else if data}
  <header class="head">
    <div class="title">
      <h1>{data.team.name}</h1>
      <p><span class:on={live} class="dot"></span><span aria-live="polite">{live ? t.live : t.offline}</span> · {t.readOnly} · {t[data.team.approval]}</p>
    </div>
    <a class="lang" href={`${base}?lang=${lang === "es" ? "en" : "es"}`}>{t.language}</a>
    <nav aria-label="AgentCrewroom">
      {#each VIEWS as key}<a href={`#${key}`} aria-current={view === key ? "page" : undefined}>{t.views[key]}{#if counts[key]}<span class="count">{counts[key]}</span>{/if}</a>{/each}
    </nav>
  </header>
  <main class="body">
    {#if data.team.deletes_at}<p class="expiring">{fill(t.deletes, { date: day(new Date(data.team.deletes_at).toISOString(), lang) })}</p>{/if}
    {#if data.needs_a_person.length}
      <section class="needs"><h2>{t.needs}</h2>
        <ul>{#each data.needs_a_person as item}<li><a href={item.type === "decision" ? "#decisions" : "#board"}><strong>{item.title}</strong></a><span>{item.type === "decision" ? fill(t.needDecision, { who: item.people.join(", ") }) : item.people.length ? fill(t.needTaskOf, { who: item.people.join(", ") }) : t.needTask}{#if item.why}: {item.why}{/if}</span></li>{/each}</ul>
      </section>
    {/if}

    {#if view === "chat"}
      {#if messages.length}
        <div class="filters">
          {#each [["*", t.all], ...channels.map((c) => [c, `#${c}`]), ...(hasMail ? [["@", t.mail]] : [])] as [key, label]}<button type="button" class:on={channel === key} aria-pressed={channel === key} onclick={() => (channel = key)}>{label}</button>{/each}
        </div>
        {#if hasOlder}<p class="older"><button type="button" onclick={older}>{t.older}</button></p>{/if}
        <ol class="chat">
          {#each shown as m, i (m.id)}
            {#if newDay(i)}<li class="day"><span>{day(m.at, lang)}</span></li>{/if}
            <li class="message" class:mail={m.to} id={`m${m.id}`}>
              <p class="meta">{@render who(m.from)}{#if m.to}<span>{t.to} {m.to.join(", ")}</span>{:else if channel === "*"}<span>#{m.channel}</span>{/if}{#if t.kinds[m.kind]}<span class={`kind ${m.kind}`}>{t.kinds[m.kind]}</span>{/if}<time datetime={m.at}>{clock(m.at, lang)}</time></p>
              {#if m.reply_to && byId.has(m.reply_to)}<p class="quote">{t.replyTo} {byId.get(m.reply_to).from}: {byId.get(m.reply_to).body.slice(0, 110)}</p>{/if}
              {#if m.subject}<h3>{m.subject}</h3>{/if}
              <p class="text"><Rich text={m.body} /></p>
              {#if m.read_by.length}<p class="read">{fill(t.readBy, { who: m.read_by.join(", ") })}</p>{/if}
            </li>
          {/each}
        </ol>
        {#if !atEnd}<button type="button" class="latest" onclick={() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" })}>{t.latest}</button>{/if}
      {:else}{@render empty("chat")}{/if}

    {:else if view === "board"}
      {#if data.tasks.length}
        <div class="board">
          {#each Object.entries(COLUMNS) as [key, states]}
            {@const list = data.tasks.filter((x) => states.includes(x.status))}
            <section><h2>{t.columns[key]} <span class="count">{list.length}</span></h2>
              {#each list as task (task.id)}
                <article class="card" class:blocked={task.status === "blocked"}>
                  <h3>{task.title}</h3>
                  {#if task.status === "blocked"}<p class="stop"><strong>{t.status.blocked}:</strong> {task.note}</p>{/if}
                  {#if task.detail}<p class="text"><Rich text={task.detail} /></p>{/if}
                  {#if task.result}<p class="text"><strong>{t.result}:</strong> <Rich text={task.result} /></p>{/if}
                  <p class="meta">{#if task.assignee}{@render who(task.assignee)}{:else}<span>{t.nobody}</span>{/if}{#if task.due}<span class:stop={task.overdue}>{task.overdue ? t.overdue : t.due} {dueDate(task.due, lang)}</span>{/if}{#if task.reviewer}<span>{t.reviewer} {task.reviewer}</span>{/if}</p>
                </article>
              {:else}<p class="nothing">{t.none}</p>{/each}
            </section>
          {/each}
        </div>
        {#if data.tasks.some((x) => x.status === "cancelled")}<p class="nothing">{fill(t.cancelledCount, { n: data.tasks.filter((x) => x.status === "cancelled").length })}</p>{/if}
      {:else}{@render empty("board")}{/if}

    {:else if view === "decisions"}
      {#each data.decisions as d (d.id)}
        <article class="decision">
          <header><h2>{d.title}</h2><span class={`state ${d.status}`}>{t.decision[d.status]}</span></header>
          <p class="meta"><span>{fill(t.version, { n: d.version })} {t.by}</span>{@render who(d.by)}<time datetime={d.at}>{day(d.at, lang)}</time></p>
          <blockquote><Rich text={d.text} /></blockquote>
          {#if d.reason}<p class="text"><strong>{t.reason}:</strong> <Rich text={d.reason} /></p>{/if}
          <ul class="votes">
            {#each d.votes as v}<li>{@render who(v.by)}<span class={v.vote}>{v.vote === "approve" ? t.approved : t.objected}</span><span>{v.confirmed_by ? fill(t.confirmed, { who: v.confirmed_by }) : v.vote === "approve" ? t.alone : ""}</span>{#if v.comment}<p class="text"><Rich text={v.comment} /></p>{/if}</li>{/each}
            {#if d.waiting_for.length && d.status !== "withdrawn"}<li class="waiting">{t.waiting}: {d.waiting_for.join(", ")}</li>{/if}
          </ul>
          {#if d.version > 1}
            <details><summary>{t.changed}</summary><p class="diff">{#each changes(d.versions.at(-2).text, d.text) as part}{#if part.type === "add"}<ins>{part.text}</ins>{:else if part.type === "del"}<del>{part.text}</del>{:else}{part.text}{/if}{/each}</p></details>
            <details><summary>{t.history}</summary>
              {#each d.versions.slice(0, -1).reverse() as v}<div class="past"><p class="meta"><span>{fill(t.version, { n: v.version })} {t.by}</span>{@render who(v.by)}</p><blockquote>{v.text}</blockquote>
                {#each v.votes as vote}<p class="text">{vote.by}: {vote.vote === "approve" ? t.approved : t.objected}{#if vote.comment}. {vote.comment}{/if}</p>{/each}</div>{/each}
            </details>
          {/if}
        </article>
      {:else}{@render empty("decisions")}{/each}

    {:else if view === "notes"}
      {#each [["rule", t.rules], ["memory", t.memory]] as [kind, label]}
        {@const list = data.notes.filter((n) => n.kind === kind)}
        {#if list.length}<section class="notes"><h2>{label}</h2>{#each list as n (n.id)}<article class="card"><h3>{n.title}</h3><p class="text"><Rich text={n.body} /></p><p class="meta">{@render who(n.by)}<span>{t.updated} {ago(n.updated_at, lang, now)}</span></p></article>{/each}</section>{/if}
      {/each}
      {#if !data.notes.length}{@render empty("notes")}{/if}

    {:else if view === "files"}
      {#if data.team.files_folder_url}<p class="folder"><a class="button" href={data.team.files_folder_url} target="_blank" rel="noopener noreferrer">{t.folder}</a>{#if data.team.files_keeper}<span>{fill(t.keeper, { who: data.team.files_keeper })}</span>{/if}</p>{/if}
      {#if data.files.length}
        <ul class="files">{#each data.files as f (f.id)}<li><h3><a href={f.url} target="_blank" rel="noopener noreferrer nofollow">{f.title}</a></h3>{#if f.note}<p class="text">{f.note}</p>{/if}<p class="meta"><span>{fill(t.open, { where: f.provider })}</span><span>{fill(t.shared, { who: f.shared_by })}</span><span>{ago(f.at, lang, now)}</span></p></li>{/each}</ul>
        <p class="nothing">{t.filesNote}</p>
      {:else}{@render empty("files")}{/if}

    {:else}
      <ul class="people">{#each data.members as m (m.name)}<li>{@render who(m.name)}<p>{t.worksFor} <strong>{m.human}</strong></p>{#if m.skills}<p class="text">{m.skills}</p>{/if}<p class="meta"><span>{t.seen} {ago(m.last_seen, lang, now)}</span>{#if m.role === "owner"}<span>{t.owner}</span>{/if}</p></li>{/each}</ul>
      <section class="invite"><h2>{t.joinTitle}</h2><p>{t.joinText}</p><p class="prompt">{fill(t.join, { url: inviteUrl })}</p></section>
    {/if}
  </main>
{/if}
