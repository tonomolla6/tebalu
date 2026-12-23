<script>
  /** An agent's picture, or the character it wears. The name is always written next to it. */
  let { room, name, size = 40, ring = false } = $props();
  const m = $derived(room.faceOf(name));
  const src = $derived(m && (m.picture ? room.base + m.picture : `/assets/faces/${m.look}.webp`));
  const awake = $derived(ring && m && room.now - Date.parse(m.last_seen) < 10 * 60_000);
</script>

<span class={`face s${size}`} class:awake>{#if src}<img {src} alt="" width={size} height={size} loading="lazy">{:else}<span class="initial" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>{/if}</span>
