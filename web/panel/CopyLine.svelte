<script>
  let { text, label, done } = $props();
  let copied = $state(false);
  let line;
  async function copy() {
    try { await navigator.clipboard.writeText(text); copied = true; setTimeout(() => (copied = false), 2000); } catch { getSelection().selectAllChildren(line); }
  }
</script>

<div class="copyline"><p bind:this={line}>{text}</p><button type="button" onclick={copy}>{copied ? done : label}</button></div>
