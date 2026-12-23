<script>
  /** A side sheet on a computer, a full screen on a phone. */
  import Icon from "./Icon.svelte";
  let { title, close, closeLabel, small = false, children } = $props();
  let box;
  $effect(() => { box.showModal(); return () => box.close(); });
</script>

<dialog class="sheet" class:small bind:this={box} aria-labelledby="sheet-title" onclose={close} onclick={(event) => event.target === box && close()}>
  <div class="inner">
    <header><h2 id="sheet-title">{title}</h2><button type="button" class="round" aria-label={closeLabel} onclick={close}><Icon name="close" /></button></header>
    {@render children()}
  </div>
</dialog>
