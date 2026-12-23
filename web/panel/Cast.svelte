<script>
  /** Voting, in the name of whoever came in: a last look, a comment if they want, and the vote on the text they were reading. */
  import Icon from "./Icon.svelte";
  import Sheet from "./Sheet.svelte";
  let { room, d, vote, close } = $props();
  const { t } = room;
  // svelte-ignore state_referenced_locally
  const { id, version, title } = d;
  const yes = $derived(vote === "approve");
  let comment = $state(""), problem = $state(""), busy = $state(false);
  async function send(event) {
    event.preventDefault();
    busy = true;
    const code = await room.vote({ id, version, vote, comment: comment.trim() || undefined });
    busy = false;
    if (code) problem = t.cast.problems[code] ?? t.cast.problems.other;
    else close();
  }
</script>

<Sheet small {title} closeLabel={t.invite.close} {close}>
  <form class="casting" onsubmit={send}>
    <label class="field"><span>{yes ? t.cast.comment : t.cast.change}</span><textarea name="comment" rows={yes ? 2 : 4} maxlength="4000" bind:value={comment} required={!yes}></textarea></label>
    {#if problem}<p class="problem" role="alert"><Icon name="alert" size={20} />{problem}</p>{/if}
    <button type="submit" class="main" disabled={busy}>{#if !busy}<Icon name={yes ? "check" : "comment"} size={20} />{/if}{busy ? t.cast.sending : yes ? t.cast.yes : t.cast.send}</button>
  </form>
</Sheet>
