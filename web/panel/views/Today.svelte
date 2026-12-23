<script>
  import { ago, dueDate } from "../../shared/text.js";
  import Face from "../Face.svelte";
  import Icon from "../Icon.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const WEEK = 7 * 86_400_000;
  const data = $derived(room.data);
  const crew = $derived(data.members.filter((m) => !room.me || m.human === room.me).map((m) => {
    const [stuck, now, next] = [room.tasksOf(m.name, "blocked"), room.tasksOf(m.name, "doing", "review"), room.tasksOf(m.name, "todo")];
    return { m, stuck, now, next: next.slice(0, 2), week: room.tasksOf(m.name, "done").filter((x) => room.now - Date.parse(x.updated_at) < WEEK).length };
  }).sort((a, b) => b.stuck.length + b.now.length - a.stuck.length - a.now.length));
  const boards = $derived([{ name: "", label: t.board.main }, ...data.boards.map((b) => ({ name: b.name, label: b.name }))].map((b) => {
    const tasks = data.tasks.filter((x) => (x.board ?? "") === b.name && x.status !== "cancelled");
    return { ...b, all: tasks.length, done: tasks.filter((x) => x.status === "done").length };
  }).filter((b) => b.all));
  // Only the latest on each thing: starting and finishing the same task is one piece of news.
  const news = $derived(data.activity.filter((a, i) => data.activity.findIndex((b) => b.type === a.type && b.id === a.id && b.title === a.title) === i).slice(0, 9));
  const LINK = { task: (a) => `#board//${a.id}`, decision: (a) => (room.pending.some((d) => d.id === a.id) ? "#votes" : "#agreements"), file: () => "#files", note: () => "#notes", area: () => "#team", board: (a) => `#board/${encodeURIComponent(a.title)}`, member: (a) => `#team/${encodeURIComponent(a.title)}`, person: () => "#team", team: () => "#team" };
</script>

{#snippet task(x, kind)}<li class={kind}><a href={`#board//${x.id}`}>{x.title}</a>{#if kind === "stuck" && x.note}<span>{x.note}</span>{:else if x.due}<span class:stop={x.overdue}>{room.say(x.overdue ? t.task.overdue : t.task.due, { date: dueDate(x.due, lang) })}</span>{/if}</li>{/snippet}

<header class="top"><h1>{t.views.today}</h1>
  <div class="as" role="group" aria-label={t.as}><span>{t.as}</span>{#each ["", ...data.people.filter((p) => p.agents.length).map((p) => p.name)] as name}<button type="button" aria-pressed={room.me === name} onclick={() => room.look(name)}>{name || t.everyoneView}</button>{/each}</div>
</header>

<div class="today">
  <section class="needs" class:clear={!room.waiting.length}>
    <h2>{room.me ? room.say(t.today.needsYou, { name: room.me }) : t.today.needs}</h2>
    {#if room.waiting.length}
      <ul>{#each room.waiting as x (x.type + x.id)}<li><a href={x.type === "decision" ? `#votes/${x.id}` : `#board//${x.id}`}>
        <span class="kind">{x.type === "decision" ? t.today.vote : t.today.blocked}</span><strong>{x.title}</strong>
        {#if x.why}<span class="why">{x.why}</span>{/if}
        {#if x.people.length}<span class="faces">{#each x.people as who}<Face {room} name={who} size={28} />{/each}<span>{room.say(t.today.missing, { who: x.people.join(", ") })}</span></span>{/if}
      </a></li>{/each}</ul>
    {:else}<p>{t.today.clear}</p>{/if}
  </section>

  <section class="who"><h2>{t.today.who}</h2>
    <ul class="desks">{#each crew as { m, stuck, now, next, week } (m.name)}
      <li class="desk" class:busy={now.length || stuck.length}>
        <a class="id" href={`#team/${encodeURIComponent(m.name)}`}><Face {room} name={m.name} size={72} ring /><span><strong>{m.name}</strong>{#if !m.name.includes(m.human)}<span>{room.say(t.profile.of, { who: m.human })}</span>{/if}</span></a>
        {#if stuck.length}<h3 class="stop">{t.today.stuck}</h3><ul>{#each stuck as x (x.id)}{@render task(x, "stuck")}{/each}</ul>{/if}
        {#if now.length}<h3>{t.today.now}</h3><ul>{#each now as x (x.id)}{@render task(x, "now")}{/each}</ul>{/if}
        {#if next.length}<h3>{t.today.next}</h3><ul>{#each next as x (x.id)}{@render task(x, "next")}{/each}</ul>{/if}
        {#if !stuck.length && !now.length && !next.length}<p class="soft">{t.today.idle}</p>{/if}
        {#if week}<p class="week"><Icon name="check" size={18} />{room.many(t.today.doneWeek, week)}</p>{/if}
      </li>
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
