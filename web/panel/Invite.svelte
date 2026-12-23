<script>
  import { onMount } from "svelte";
  import Icon from "./Icon.svelte";
  import Sheet from "./Sheet.svelte";
  let { room, close } = $props();
  const { t } = room;
  const text = room.say(t.invite.message, { url: location.origin + room.base });
  let copied = $state(null);
  let line;
  async function copy() {
    try { await navigator.clipboard.writeText(text); copied = true; } catch { copied = false; getSelection().selectAllChildren(line); }
  }
  // Pressing "invite" already copies it: the sheet only says what to do next.
  onMount(copy);
</script>

<Sheet small title={copied ? t.invite.done : t.invite.manual} closeLabel={t.invite.close} {close}>
  <p>{t.invite.text}</p>
  <p class="invitation" bind:this={line}>{text}</p>
  <button type="button" class="main" onclick={copy}><Icon name={copied ? "check" : "doc"} size={20} />{copied ? t.invite.again : t.votes.copy}</button>
  <p class="soft">{t.invite.warn}</p>
</Sheet>
