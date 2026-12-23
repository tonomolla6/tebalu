<script>
  /** One number for each agent, longest first. */
  import { short } from "../shared/text.js";
  import Face from "./Face.svelte";
  let { room, title, note = "", rows } = $props();
  const list = $derived([...rows].sort((a, b) => (b.value ?? -1) - (a.value ?? -1)));
  const max = $derived(Math.max(1, ...rows.map((r) => r.value ?? 0)));
</script>

<figure class="chart"><figcaption><h2>{title}</h2>{#if note}<p>{note}</p>{/if}</figcaption>
  <ul class="bars">{#each list as r (r.name)}<li><Face {room} name={r.name} size={32} /><span>{r.name}</span><span class="num">{r.value === null ? room.t.metrics.none : short(r.value, room.lang)}</span>
    <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="track" width="100" height="10" /><rect class="fill" width={((r.value ?? 0) / max) * 100} height="10" /></svg></li>{/each}</ul></figure>
