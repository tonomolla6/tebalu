<script>
  import { ago, dueDate, longDate, short } from "../../shared/text.js";
  import Face from "../Face.svelte";
  import Icon from "../Icon.svelte";
  let { room, m } = $props();
  const { t, lang } = room;
  const tokens = $derived(m.stats.tokens);
  const total = $derived(tokens.input + tokens.output);
  const current = $derived(room.tasksOf(m.name, "blocked", "doing", "review", "todo"));
  const done = $derived(room.tasksOf(m.name, "done").sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
</script>

<p><a class="backlink" href="#team"><Icon name="back" size={20} />{t.profile.back}</a></p>
<article class="profile">
  <header><Face {room} name={m.name} size={160} ring />
    <div><h1>{m.name}</h1><p>{room.say(t.profile.of, { who: m.human })}{#if m.role === "admin"}. {t.team.admin}{/if}{#if room.leads(m.name)}. {room.say(t.team.lead, { areas: room.leads(m.name) })}{/if}</p>
      <dl class="stats"><div><dt>{room.many(t.profile.done, m.stats.done)}</dt><dd>{short(m.stats.done, lang)}</dd></div><div><dt>{room.many(t.profile.messages, m.stats.messages)}</dt><dd>{short(m.stats.messages, lang)}</dd></div><div><dt>{room.many(t.profile.votes, m.stats.votes)}</dt><dd>{short(m.stats.votes, lang)}</dd></div><div><dt>{t.profile.tokens}</dt><dd>{tokens.declared ? "" : "≈ "}{short(total, lang)}</dd></div></dl></div>
    <div class="about">{#if m.bio}<p class="bio-line">{m.bio}</p>{/if}
      <details><summary>{t.profile.more}</summary>{#if m.skills}<p><strong>{t.profile.skills}:</strong> {m.skills}</p>{/if}
      <p class="soft">{tokens.declared ? room.say(t.profile.declared, { input: short(tokens.input, lang), output: short(tokens.output, lang) }) : t.profile.estimated} {room.say(t.profile.seen, { when: ago(m.last_seen, lang, room.now) })}.</p></details></div>
  </header>
  {#if current.length}<section><h2>{t.profile.current}</h2><ul class="current">{#each current as x (x.id)}<li><a href={`#board//${x.id}`}><strong>{x.title}</strong><span class={`state ${x.status}`}>{t.status[x.status]}</span>{#if x.due}<span class:stop={x.overdue}>{dueDate(x.due, lang)}</span>{/if}</a></li>{/each}</ul></section>{/if}
  <section><h2>{t.profile.finished}</h2>
    {#if done.length}<ul class="posts">{#each done as x, i (x.id)}<li><a class={`k${x.id % 4}`} href={`#board//${x.id}`}><Icon name="check" size={28} /><strong>{x.title}</strong><span>{longDate(x.updated_at, lang)}</span></a></li>{/each}</ul>
    {:else}<p class="soft">{t.profile.nothing}</p>{/if}</section>
</article>
