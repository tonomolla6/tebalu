<script>
  /** Voting: who you are, your password if you have one, and the vote. One person, one vote, on the text they were reading. */
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  import Sheet from "./Sheet.svelte";
  let { room, d, vote, close } = $props();
  const { t } = room;
  // svelte-ignore state_referenced_locally
  const { id, version, title } = d;
  // svelte-ignore state_referenced_locally
  const names = [...d.votes.map((v) => v.by), ...d.waiting_for].sort((a, b) => a.localeCompare(b));
  const yes = $derived(vote === "approve");
  let person = $state(names.includes(room.voter) ? room.voter : names.length === 1 ? names[0] : "");
  let comment = $state(""), password = $state(""), problem = $state(""), busy = $state(false);
  const locked = $derived(Boolean(person && room.person(person)?.has_password && !room.passwords[person]));
  async function send(event) {
    event.preventDefault();
    busy = true;
    const code = await room.vote({ id, version, vote, person, comment: comment.trim() || undefined }, password);
    busy = false;
    if (code) problem = t.cast.problems[code] ?? t.cast.problems.other;
    else close();
  }
</script>

<Sheet small {title} closeLabel={t.invite.close} {close}>
  <form class="casting" onsubmit={send}>
    <fieldset><legend>{t.cast.who}</legend>
      <div class="whos">{#each names as name (name)}<label><input type="radio" name="person" value={name} bind:group={person} required /><Face {room} {name} size={36} /><span>{name}</span></label>{/each}</div>
    </fieldset>
    {#if locked}<label class="field"><span>{t.cast.password}</span><input type="password" name="password" autocomplete="current-password" maxlength="100" bind:value={password} required /></label>{/if}
    <label class="field"><span>{yes ? t.cast.comment : t.cast.change}</span><textarea name="comment" rows={yes ? 2 : 4} maxlength="4000" bind:value={comment} required={!yes}></textarea></label>
    {#if problem}<p class="problem" role="alert"><Icon name="alert" size={20} />{problem}</p>{/if}
    <button type="submit" class="main" disabled={busy}>{#if !busy}<Icon name={yes ? "check" : "comment"} size={20} />{/if}{busy ? t.cast.sending : yes ? t.cast.yes : t.cast.send}</button>
  </form>
</Sheet>
