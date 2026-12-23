<script>
  import { longDate } from "../../shared/text.js";
  import Ballot from "../Ballot.svelte";
  import Empty from "../Empty.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const agreed = $derived(room.data.decisions.filter((d) => d.status === "agreed"));
  const agreements = $derived(agreed.filter((d) => d.kind === "agreement"));
  const others = $derived([[t.agreements.changes, agreed.filter((d) => d.kind !== "agreement")], [t.agreements.withdrawn, room.data.decisions.filter((d) => d.status === "withdrawn")]]);
</script>

<header class="top"><h1>{t.views.agreements}</h1></header>
{#if agreements.length}<div class="ballots">{#each agreements as d (d.id)}<Ballot {room} {d} />{/each}</div>{:else}<Empty {room} kind="agreements" />{/if}
{#each others as [label, list]}{#if list.length}<details class="fold"><summary>{label} <span class="num">{list.length}</span></summary><ul class="rows">{#each list as d (d.id)}<li><strong>{d.title}</strong><span class="soft">{t.votes.kind[d.kind]}, {longDate(d.votes.at(-1)?.at ?? d.at, lang)}</span></li>{/each}</ul></details>{/if}{/each}
