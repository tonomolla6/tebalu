<script>
  import Ballot from "../Ballot.svelte";
  import Empty from "../Empty.svelte";
  let { room } = $props();
  const { t } = room;
  // What waits for whoever is looking goes first.
  const list = $derived([...room.pending].sort((a, b) => Number(b.waiting_for.includes(room.me)) - Number(a.waiting_for.includes(room.me)) || b.id - a.id));
  $effect(() => { if (room.route.id) document.getElementById(`vote-${room.route.id}`)?.scrollIntoView({ block: "start" }); });
</script>

<header class="top"><h1>{t.views.votes}</h1></header>
{#if list.length}<div class="ballots">{#each list as d (d.id)}<Ballot {room} {d} />{/each}</div>{:else}<Empty {room} kind="votes" />{/if}
