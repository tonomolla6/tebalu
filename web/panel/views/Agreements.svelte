<script>
  import { longDate } from "../../shared/text.js";
  import Rich from "../../shared/Rich.svelte";
  import Empty from "../Empty.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const closed = $derived(room.data.decisions.filter((d) => d.status === "agreed"));
  const agreements = $derived(closed.filter((d) => d.kind === "agreement"));
  const applied = $derived(closed.filter((d) => d.kind !== "agreement"));
  const withdrawn = $derived(room.data.decisions.filter((d) => d.status === "withdrawn"));
  const on = (d) => longDate(d.votes.at(-1)?.at ?? d.at, lang);
</script>

<header class="top"><h1>{t.views.agreements}</h1><p>{t.agreements.lead}</p></header>
{#if agreements.length}<div class="papers">{#each agreements as d (d.id)}
  <article class="paper"><h2>{d.title}</h2><blockquote><Rich text={d.text} /></blockquote>
    <ul class="stamps">{#each d.votes as v, i (v.by)}<li class={`stamp k${i % 3}`} title={v.confirmed_by ? t.votes.confirmed : t.votes.alone}><b>OK</b><span>{v.by}</span></li>{/each}</ul>
    <p class="soft">{room.say(t.agreements.agreed, { date: on(d) })}</p>
    {#if d.versions.length > 1}<details><summary>{t.votes.history}</summary>{#each d.versions.slice(0, -1).reverse() as v}<div class="past"><strong>{room.say(t.votes.version, { n: v.version })}</strong><p class="text"><Rich text={v.text} /></p>{#each v.votes.filter((x) => x.comment) as x}<p class="soft">{x.by}: <Rich text={x.comment} /></p>{/each}</div>{/each}</details>{/if}
  </article>{/each}</div>
{:else}<Empty {room} kind="agreements" />{/if}
{#each [[t.agreements.changes, applied], [t.agreements.withdrawn, withdrawn]] as [label, list]}
  {#if list.length}<section class="plain"><h2>{label}</h2><ul>{#each list as d (d.id)}<li><strong>{d.title}</strong><span class="soft">{t.votes.kind[d.kind]}{#if d.action}, {t.votes.action[d.action]}{/if}. {on(d)}</span></li>{/each}</ul></section>{/if}
{/each}
