<script>
  import Ballot from "../Ballot.svelte";
  import Empty from "../Empty.svelte";
  let { room } = $props();
  const { t } = room;
  // What waits for whoever votes here goes first, and does not move while they go through it.
  const first = (d) => Number(d.waiting_for.includes(room.voter) || room.voted.includes(d.id));
  const list = $derived(room.data.decisions.filter((d) => room.pending.includes(d) || room.voted.includes(d.id)).sort((a, b) => first(b) - first(a) || b.id - a.id));
  $effect(() => () => { room.voted = []; });
  $effect(() => { if (room.route.id) document.getElementById(`vote-${room.route.id}`)?.scrollIntoView({ block: "start" }); });
</script>

<header class="top"><h1>{t.views.votes}</h1></header>
{#if list.length}<div class="ballots">{#each list as d (d.id)}<Ballot {room} {d} />{/each}</div>{:else}<Empty {room} kind="votes" />{/if}
