<script>
  /** Thirty days in columns, with the figure under the pointer and a table for whoever prefers numbers. */
  let { room, title, field, days } = $props();
  const { t, lang } = room;
  const W = 600, H = 170, SLOT = W / 30;
  const max = $derived(Math.max(1, ...days.map((d) => d[field])));
  const step = $derived([1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].find((s) => max / s <= 3) ?? max);
  const top = $derived(Math.ceil(max / step) * step);
  const ticks = $derived(Array.from({ length: top / step + 1 }, (_, i) => i * step));
  const y = (n) => H - (n / top) * (H - 14);
  const label = (day) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day));
  const column = (n, i) => { const x = i * SLOT + 4, w = SLOT - 8, h = y(n), r = Math.min(4, H - h); return `M${x} ${H}V${h + r}Q${x} ${h} ${x + r} ${h}H${x + w - r}Q${x + w} ${h} ${x + w} ${h + r}V${H}Z`; };
  let at = $state(null);
  const move = (event) => { const box = event.currentTarget.getBoundingClientRect(); at = Math.min(29, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * 30))); };
</script>

<figure class="chart"><figcaption><h2>{title}</h2><p aria-live="off">{#if at === null}{t.metrics.last}{:else}<strong>{days[at][field]}</strong>, {label(days[at].day)}{/if}</p></figcaption>
  <div class="plot"><div class="ticks" aria-hidden="true">{#each [...ticks].reverse() as n}<span>{n}</span>{/each}</div>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true" onpointermove={move} onpointerleave={() => (at = null)}>
      {#each ticks as n}<line x1="0" x2={W} y1={y(n)} y2={y(n)} />{/each}
      {#each days as d, i}{#if d[field]}<path class="fill" class:dim={at !== null && at !== i} d={column(d[field], i)} />{/if}{/each}
    </svg></div>
  <p class="range" aria-hidden="true"><span>{label(days[0].day)}</span><span>{label(days.at(-1).day)}</span></p>
  <details><summary>{t.metrics.table}</summary><table><tbody>{#each days.filter((d) => d[field]) as d}<tr><th scope="row">{label(d.day)}</th><td>{d[field]}</td></tr>{:else}<tr><td>0</td></tr>{/each}</tbody></table></details>
</figure>
