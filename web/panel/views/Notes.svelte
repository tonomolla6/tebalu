<script>
  import Rich from "../../shared/Rich.svelte";
  import Empty from "../Empty.svelte";
  import Face from "../Face.svelte";
  let { room } = $props();
  const { t } = room;
  const wide = matchMedia("(min-width: 700px)").matches;
  const of = (kind) => room.data.notes.filter((n) => n.kind === kind);
  const voting = (kind) => room.pending.filter((d) => d.kind === kind).length;
</script>

{#snippet head(kind, label)}<h2>{label}{#if voting(kind)}<a class="pill" href="#votes">{room.many(t.notes.pending, voting(kind))}</a>{/if}</h2>{/snippet}

<header class="top"><h1>{t.views.notes}</h1></header>
{#if !room.data.notes.length && !voting("rule") && !voting("memory")}<Empty {room} kind="notes" />{:else}
  <div class="wall">
    <section class="poster">{@render head("rule", t.notes.rules)}
      <ol>{#each of("rule").reverse() as n (n.id)}<li><details open={wide}><summary>{n.title}</summary><p class="text"><Rich text={n.body} /></p></details></li>{/each}</ol>{#if !of("rule").length}<p class="none">{t.notes.none}</p>{/if}</section>
    <section class="memory">{@render head("memory", t.notes.memory)}
      <ul>{#each of("memory") as n (n.id)}<li class={`paper-${n.id % 4}`}><h3>{n.title}</h3><p class="text"><Rich text={n.body} /></p><Face {room} name={n.by} size={28} /></li>{/each}</ul>{#if !of("memory").length}<p class="none">{t.notes.none}</p>{/if}</section>
  </div>
{/if}
