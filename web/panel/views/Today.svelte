<script>
  import { ago } from "../../shared/text.js";
  import Face from "../Face.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const data = $derived(room.data);
  let whole = $state(false);
  const FEW = 6; // four on a phone
  const ORDER = { stuck: 0, working: 1, review: 2, free: 3 };
  /** What someone would see walking past each desk: how it is going and on what. */
  const crew = $derived(data.members.filter((m) => !room.me || m.human === room.me).map((m) => {
    const [stuck, doing, review, next] = [["blocked"], ["doing"], ["review"], ["todo"]].map((states) => room.tasksOf(m.name, ...states));
    const state = stuck.length ? "stuck" : doing.length ? "working" : review.length ? "review" : "free";
    return { m, state, task: [...stuck, ...doing, ...review, ...next][0] };
  }).sort((a, b) => ORDER[a.state] - ORDER[b.state]));
  const boards = $derived([{ name: "", label: t.board.main }, ...data.boards.map((b) => ({ name: b.name, label: b.name }))].map((b) => {
    const tasks = data.tasks.filter((x) => (x.board ?? "") === b.name && x.status !== "cancelled");
    return { ...b, all: tasks.length, done: tasks.filter((x) => x.status === "done").length };
  }).filter((b) => b.all));
  // Only the latest on each thing: starting and finishing the same task is one piece of news.
  const news = $derived(data.activity.filter((a, i) => data.activity.findIndex((b) => b.type === a.type && b.id === a.id && b.title === a.title) === i).slice(0, 9));
  const LINK = { task: (a) => `#board//${a.id}`, decision: (a) => (room.pending.some((d) => d.id === a.id) ? "#votes" : "#agreements"), file: () => "#files", note: () => "#notes", area: () => "#team", board: (a) => `#board/${encodeURIComponent(a.title)}`, member: (a) => `#team/${encodeURIComponent(a.title)}`, person: () => "#team", team: () => "#team" };
</script>

<header class="top"><h1>{t.views.today}</h1>
  <div class="as" role="group" aria-label={t.as}><span>{t.as}</span>{#each ["", ...data.people.filter((p) => p.agents.length).map((p) => p.name)] as name}<button type="button" aria-pressed={room.me === name} onclick={() => room.look(name)}>{name || t.everyoneView}</button>{/each}</div>
</header>

<div class="today">
  <section class="needs" class:clear={!room.waiting.length} class:whole>
    <h2>{room.me ? room.say(t.today.needsYou, { name: room.me }) : t.today.needs}</h2>
    {#if room.waiting.length}
      <ul>{#each whole ? room.waiting : room.waiting.slice(0, FEW) as x (x.type + x.id)}<li><a href={x.type === "decision" ? `#votes/${x.id}` : `#board//${x.id}`}>
        <span class="kind">{x.type === "decision" ? t.today.vote : t.today.blocked}</span><strong>{x.title}</strong>
        {#if x.why}<span class="why">{x.why}</span>{/if}
        {#if x.people.length}<span class="faces">{#each x.people as who}<Face {room} name={who} size={28} />{/each}<span class="names">{room.say(t.today.missing, { who: x.people.join(", ") })}</span></span>{/if}
      </a></li>{/each}</ul>
      {#if !whole && room.waiting.length > 4}<button type="button" class="rest" class:few={room.waiting.length <= FEW} onclick={() => (whole = true)}>{room.say(t.today.all, { n: room.waiting.length })}</button>{/if}
    {:else}<p>{t.today.clear}</p>{/if}
  </section>

  <section class="who"><h2>{t.today.who}</h2>
    <ul class="desks">{#each crew as { m, state, task } (m.name)}
      <li class={`desk ${state}`}><a href={task ? `#board//${task.id}` : `#team/${encodeURIComponent(m.name)}`}><span class="portrait"><Face {room} name={m.name} size={160} /><span class="badge">{t.today[state]}</span></span><strong>{m.name}</strong><span class="on">{task ? (state === "free" ? room.say(t.today.after, { task: task.title }) : task.title) : ""}</span></a></li>
    {/each}</ul>
  </section>

  <div class="aside">
    {#if boards.length}<section class="progress"><h2>{t.today.boards}</h2>
      <ul>{#each boards as b (b.name)}<li><a href={`#board/${encodeURIComponent(b.name)}`}><span>{b.label}</span><span class="num">{room.say(t.today.of, b)}</span><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="track" width="100" height="8" /><rect class="fill" width={(b.done / b.all) * 100} height="8" /></svg></a></li>{/each}</ul>
    </section>{/if}
    <section class="news"><h2>{t.today.news}</h2>
      <ol>{#each news as a}<li><Face {room} name={a.by} size={32} /><p><strong>{a.by}</strong> {room.say(t.activity[a.type]?.[a.event] ?? "", { note: a.note })}{#if a.title !== a.by && a.type !== "team"}{" "}<a href={LINK[a.type](a)}>{a.title}</a>{/if}{#if a.note && !["assigned", "lead"].includes(a.event)}<q>{a.note.length > 140 ? `${a.note.slice(0, 140)}…` : a.note}</q>{/if}<time datetime={a.at}>{ago(a.at, lang, room.now)}</time></p></li>{:else}<li class="soft">{t.today.quiet}</li>{/each}</ol>
    </section>
  </div>
</div>
