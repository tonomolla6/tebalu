<script>
  import { changes, dueDate } from "../shared/text.js";
  import Rich from "../shared/Rich.svelte";
  import CopyLine from "./CopyLine.svelte";
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  let { room, d } = $props();
  const { t, lang } = room;
  const yes = $derived(d.votes.filter((v) => v.vote === "approve").length);
  const before = $derived(d.version > 1 ? d.versions.at(-2).text : d.before);
  const voters = $derived([...d.votes.map((v) => ({ name: v.by, v })), ...d.waiting_for.map((name) => ({ name, v: null }))]);
</script>

<article class="vote" class:objected={d.status === "objected"} id={`vote-${d.id}`}>
  <div class="tally"><strong>{room.say(t.votes.count, { yes, all: voters.length })}</strong><span>{t.votes.agree}</span>
    <span class="pips" aria-hidden="true">{#each voters as { v }}<i class={v?.vote ?? "wait"}></i>{/each}</span></div>
  <div class="what">
    <p class="ref"><span>{t.votes.kind[d.kind]}{#if d.action}, {t.votes.action[d.action]}{/if}</span>{#if d.status === "objected"}<span class="stop">{t.votes.state.objected}</span>{/if}{#if d.vote_by}<span class:stop={d.late}><Icon name="clock" size={16} />{room.say(d.late ? t.votes.late : t.votes.until, { date: dueDate(d.vote_by, lang) })}</span>{/if}</p>
    <h2>{d.title}</h2>
    {#if d.action === "remove"}<p>{t.votes.remove}</p>{/if}
    <blockquote class:removing={d.action === "remove"}><Rich text={d.text} /></blockquote>
    {#if d.reason}<p><strong>{t.votes.reason}:</strong> <Rich text={d.reason} /></p>{/if}
    <p class="soft">{room.say(t.votes.by, { who: d.by })}{#if d.version > 1}. {room.say(t.votes.version, { n: d.version })}{/if}</p>
    {#if before}<details><summary>{t.votes.changed}</summary><p class="diff">{#each changes(before, d.text) as part}{#if part.type === "add"}<ins>{part.text}</ins>{:else if part.type === "del"}<del>{part.text}</del>{:else}{part.text}{/if}{/each}</p></details>{/if}
  </div>
  <ul class="voters">{#each voters as { name, v } (name)}<li class={v?.vote ?? "wait"}><span class="ballot"><Face {room} {name} size={48} />{#if v}<i><Icon name={v.vote === "approve" ? "check" : "cross"} size={14} /></i>{/if}</span><div><strong>{name}</strong><span>{v ? (v.vote === "approve" ? t.votes.approve : t.votes.object) : t.votes.waiting}{#if v?.vote === "approve"}<span class="by">, {v.confirmed_by ? t.votes.confirmed : t.votes.alone}</span>{/if}</span>{#if v?.comment}<q><Rich text={v.comment} /></q>{/if}</div></li>{/each}</ul>
  <div class="how"><p>{t.votes.how}</p><CopyLine text={room.say(t.votes.prompt, { id: d.id })} label={t.votes.mine} done={t.votes.copied} /></div>
</article>
