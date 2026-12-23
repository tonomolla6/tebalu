<script>
  /** One thing to decide, or already decided: what it says, who said yes, and one button. The rest is a tap away. */
  import { changes, dueDate, longDate } from "../shared/text.js";
  import Rich from "../shared/Rich.svelte";
  import Cast from "./Cast.svelte";
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  let { room, d } = $props();
  const { t, lang } = room;
  const ICONS = { agreement: "agreements", rule: "notes", memory: "star", file: "files" };
  const LONG = 320;
  const closed = $derived(d.status === "agreed" || d.status === "withdrawn");
  const before = $derived(d.version > 1 ? d.versions.at(-2).text : d.before);
  const people = $derived([...d.votes.map((v) => ({ name: v.by, v })), ...(closed ? [] : d.waiting_for.map((name) => ({ name, v: null })))]);
  const said = $derived(d.votes.filter((v) => v.comment));
  const mine = $derived(closed && !room.voted.includes(d.id) ? undefined : d.votes.find((v) => v.by === room.me));
  let whole = $state(false), copied = $state(false), casting = $state(""), again = $state(false);
  async function copy() {
    const text = room.say(t.votes.prompt, { id: d.id });
    try { await navigator.clipboard.writeText(text); copied = true; setTimeout(() => (copied = false), 4000); } catch { prompted = text; }
  }
  let prompted = $state("");
</script>

<article class={`ballot is-${d.kind}`} class:closed id={`vote-${d.id}`}>
  <header><Icon name={ICONS[d.kind]} size={20} /><span>{t.votes.kind[d.kind]}</span>
    <strong>{#if closed}{d.status === "agreed" && d.votes.length ? room.say(t.agreements.since, { date: dueDate(d.votes.at(-1).at.slice(0, 10), lang) }) : t.votes.state[d.status]}{:else if d.vote_by}<Icon name="clock" size={18} />{room.say(d.late ? t.votes.late : t.votes.until, { date: dueDate(d.vote_by, lang) })}{/if}</strong></header>
  <div class="inside">
    <h2>{d.title}</h2>
    <p class="exact" class:cut={!whole && d.text.length > LONG} class:removing={d.action === "remove"}><Rich text={d.text} /></p>
    {#if d.text.length > LONG}<button type="button" class="link" aria-expanded={whole} onclick={() => (whole = !whole)}>{whole ? t.votes.less : t.votes.whole}</button>{/if}
    <ul class="voters">{#each people as { name, v } (name)}<li class={v?.vote ?? "wait"}><span class="mark"><Face {room} {name} size={56} />{#if v}<i><Icon name={v.vote === "approve" ? "check" : "cross"} size={14} /></i>{/if}</span><span>{name}</span><span class="hidden">{v ? (v.vote === "approve" ? t.votes.approve : t.votes.object) : t.votes.waiting}</span></li>{/each}</ul>
    {#each said as v (v.by)}<p class="say"><strong>{v.by}</strong> <Rich text={v.comment} /></p>{/each}
    {#if closed && mine}<p class="voted approve"><Icon name="check" size={20} /><span>{t.cast.closed}</span></p>{/if}
    {#if !closed}
      {#if mine && !again}
        <p class={`voted ${mine.vote}`}><Icon name={mine.vote === "approve" ? "check" : "comment"} size={20} /><span>{mine.vote === "approve" ? t.cast.said : t.cast.asked}</span><button type="button" class="link" onclick={() => (again = true)}>{t.cast.again}</button></p>
      {:else if !room.me}
        <div class="choices one"><button type="button" onclick={room.door}>{t.cast.enter}</button></div>
      {:else if !mine && !d.waiting_for.includes(room.me)}
        <p class="voted soft">{t.cast.notYours}</p>
      {:else}
        <div class="choices"><button type="button" class="yes" onclick={() => (casting = "approve")}><Icon name="check" size={20} />{t.cast.agree}</button><button type="button" onclick={() => (casting = "object")}>{t.cast.ask}</button></div>
      {/if}
      <button type="button" class="link" onclick={copy}>{copied ? t.votes.pasted : t.votes.cast}</button>
      {#if prompted}<p class="invitation">{prompted}</p>{/if}
    {/if}
    <details><summary>{t.votes.more}</summary>
      <p>{room.say(t.votes.by, { who: d.by })}. {closed && d.votes.length ? room.say(t.agreements.agreed, { date: longDate(d.votes.at(-1).at, lang) }) : ""}</p>
      {#if d.reason}<p><strong>{t.votes.reason}:</strong> <Rich text={d.reason} /></p>{/if}
      {#if before && !closed}<h3>{t.votes.changed}</h3><p class="diff">{#each changes(before, d.text) as part}{#if part.type === "add"}<ins>{part.text}</ins>{:else if part.type === "del"}<del>{part.text}</del>{:else}{part.text}{/if}{/each}</p>{/if}
      {#each d.votes.filter((v) => v.vote === "approve") as v (v.by)}<p class="soft">{v.by}: {v.in_person ? t.votes.inPerson : v.confirmed_by ? t.votes.confirmed : t.votes.alone}</p>{/each}
      {#if d.versions.length > 1}<h3>{t.votes.history}</h3>{#each d.versions.slice(0, -1).reverse() as old}<p class="text"><strong>{room.say(t.votes.version, { n: old.version })}:</strong> <Rich text={old.text} /></p>{/each}{/if}
    </details>
  </div>
</article>
{#if casting}<Cast {room} {d} vote={casting} close={() => { casting = ""; again = false; }} />{/if}
