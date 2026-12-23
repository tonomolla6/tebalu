<script>
  import { ago } from "../../shared/text.js";
  import Rich from "../../shared/Rich.svelte";
  import Empty from "../Empty.svelte";
  import Face from "../Face.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const of = (kind) => room.data.notes.filter((n) => n.kind === kind);
  const voting = (kind) => room.pending.filter((d) => d.kind === kind).length;
</script>

{#snippet change(kind)}{#if voting(kind)}<p class="pending"><a href="#votes">{room.many(t.notes.pending, voting(kind))}</a></p>{/if}{/snippet}

<header class="top"><h1>{t.views.notes}</h1></header>
{#if !room.data.notes.length && !voting("rule") && !voting("memory")}<Empty {room} kind="notes" />{:else}
  <div class="book">
    <section class="rules"><h2>{t.notes.rules}</h2><p>{t.notes.rulesLead}</p>{@render change("rule")}
      <ol>{#each of("rule").reverse() as n (n.id)}<li><h3>{n.title}</h3><p class="text"><Rich text={n.body} /></p></li>{/each}</ol></section>
    <section class="memory"><h2>{t.notes.memory}</h2><p>{t.notes.memoryLead}</p>{@render change("memory")}
      <ul>{#each of("memory") as n (n.id)}<li><h3>{n.title}</h3><p class="text"><Rich text={n.body} /></p><p class="foot"><Face {room} name={n.by} size={28} /><span>{n.by}. {room.say(t.notes.updated, { when: ago(n.updated_at, lang, room.now) })}</span></p></li>{/each}</ul></section>
  </div>
{/if}
