<script>
  /** Who came in from this browser, and the way out. Whoever is only looking gets the way in. */
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  import Sheet from "./Sheet.svelte";
  let { room } = $props();
  const { t } = room;
  let open = $state(false), problem = $state("");
  async function leave() { problem = (await room.leave()) ? t.door.problems.offline : ""; }
</script>

{#if room.me}
  <button type="button" class="me" aria-haspopup="dialog" onclick={() => (open = true)}><Face {room} name={room.me} size={32} /><span class="label">{room.me}</span></button>
{:else}
  <button type="button" class="me" onclick={room.door}><Icon name="team" size={22} /><span class="label">{t.door.enter}</span></button>
{/if}
{#if open}
  <Sheet small title={room.me} closeLabel={t.invite.close} close={() => (open = false)}>
    <p>{t.door.here}</p>
    {#if problem}<p class="problem" role="alert"><Icon name="alert" size={20} />{problem}</p>{/if}
    <button type="button" class="main" onclick={leave}>{t.door.leave}</button>
  </Sheet>
{/if}
