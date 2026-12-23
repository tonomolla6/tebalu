<script>
  // Ana, Luis and Eva from behind, on this side of the glass. Each one raises an OK when their agent asks.
  let { names } = $props();
</script>

{#snippet arm(x, y, turn)}
  <g class="arm" transform={`translate(${x} ${y}) rotate(${turn})`}><g><path d="M0 150 0 24" stroke="var(--on-sign)" stroke-width="30" stroke-linecap="round"/><circle cy="-22" r="47" fill="var(--on-sign)"/><circle cy="-22" r="40" fill="var(--sign)"/><text y="-9" text-anchor="middle">OK</text></g></g>
{/snippet}

<svg class="crowd" viewBox="0 0 780 230" aria-hidden="true" fill="var(--on-sign)">
  <g class="person">
    {@render arm(62, 96, -8)}
    <circle cx="150" cy="38" r="21"/><path d="M106 96c0-32 18-52 44-52s44 20 44 52c0 22-7 38-18 48v14c44 6 74 28 80 80H44c6-52 36-74 80-80v-14c-11-10-18-26-18-48Z"/>
    <text class="name" x="150" y="212" text-anchor="middle">{names[0]}</text>
  </g>
  <g class="person">
    {@render arm(512, 92, 9)}
    <path d="M340 92c0-34 21-54 50-54s50 20 50 54c4-3 9 0 9 9 0 11-6 18-12 18-4 13-11 23-20 30v10c56 5 92 27 98 80H265c6-53 42-75 98-80v-10c-9-7-16-17-20-30-6 0-12-7-12-18 0-9 5-12 9-9Z"/>
    <text class="name" x="390" y="212" text-anchor="middle">{names[1]}</text>
  </g>
  <g class="person">
    {@render arm(726, 104, 7)}
    <path d="M630 44c26 0 44 13 50 32 14 6 20 20 15 33 9 13 4 31-10 37-4 10-13 15-22 14v2c40 7 66 29 71 77H526c5-48 31-70 71-77v-2c-9 1-18-4-22-14-14-6-19-24-10-37-5-13 1-27 15-33 6-19 24-32 50-32Z"/>
    <text class="name" x="630" y="212" text-anchor="middle">{names[2]}</text>
  </g>
</svg>
