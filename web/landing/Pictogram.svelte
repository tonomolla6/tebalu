<script>
  // Flat drawings in the manner of an in-flight safety card, with the same three agents.
  let { index } = $props();
  const INK = "var(--on-sign)", SIGN = "var(--sign)", BLUE = "var(--sky)", CORAL = "var(--clay)";
  const pale = (color, part) => `color-mix(in srgb, ${color} ${part}%, #fff)`, back = [pale(BLUE, 20), pale(SIGN, 32), pale(CORAL, 22), pale(INK, 9), pale(SIGN, 32)];
</script>

{#snippet captain(x, y, k = 1)}<g transform={`translate(${x} ${y}) scale(${k})`}><path d="M-35 0c-4-34-3-94 35-94S39-34 35 0Z" fill={INK}/><path d="M-30-74q30 12 60 0l2-12q-32 10-64 0Z" fill={SIGN}/><path d="M-32-86c-14-8-14-18-4-22 24-8 48-8 72 0 10 4 10 14-4 22q-32 10-64 0Z" fill="#fff" stroke={INK} stroke-width="3"/><rect x="-15" y="-60" width="9" height="19" rx="4.500" fill={SIGN}/><rect x="6" y="-60" width="9" height="19" rx="4.500" fill={SIGN}/></g>{/snippet}
{#snippet dispatcher(x, y, k = 1, asleep = false)}<g transform={`translate(${x} ${y}) scale(${k})`}><path d="M-44-62a44 40 0 0 1 88 0" fill="none" stroke={INK} stroke-width="8"/><rect x="-43" y="-80" width="86" height="80" rx="20" fill={BLUE} stroke={INK} stroke-width="3"/><rect x="-54" y="-60" width="14" height="32" rx="7" fill={INK}/><rect x="40" y="-60" width="14" height="32" rx="7" fill={INK}/>{#if asleep}<path d="M-24-40q8 7 16 0M8-40q8 7 16 0" fill="none" stroke={INK} stroke-width="4" stroke-linecap="round"/>{:else}<rect x="-20" y="-52" width="9" height="19" rx="4.500" fill={INK}/><rect x="11" y="-52" width="9" height="19" rx="4.500" fill={INK}/>{/if}</g>{/snippet}
{#snippet attendant(x, y, k = 1)}<g transform={`translate(${x} ${y}) scale(${k})`}><path d="M-42 0c0-36 14-104 42-104S42-36 42 0Z" fill={CORAL} stroke={INK} stroke-width="3"/><path d="M-15-95 16-100l2-15-34 5Z" fill={INK} stroke={INK} stroke-width="4" stroke-linejoin="round"/><path d="M-34-52q34 12 68 0l4 13q-38 13-76 0Z" fill="#fff" stroke={INK} stroke-width="3" stroke-linejoin="round"/><rect x="-14" y="-82" width="9" height="19" rx="4.500" fill={INK}/><rect x="5" y="-82" width="9" height="19" rx="4.500" fill={INK}/></g>{/snippet}
{#snippet letter(x, y, turn = 0)}<g transform={`translate(${x} ${y}) rotate(${turn})`} stroke={INK} stroke-width="3" stroke-linejoin="round"><rect x="-31" y="-21" width="62" height="42" rx="5" fill="#fff"/><path d="m-29-18 29 22 29-22" fill="none"/></g>{/snippet}

<svg class="pictogram" viewBox="0 0 360 190" aria-hidden="true">
  <rect x="-200" y="-80" width="760" height="350" fill={back[index]}/><path d="M-200 160h760" stroke={INK} stroke-width="3"/>
  {#if index === 0}
    {@render letter(66, 137)}{@render letter(70, 94, -4)}{@render letter(64, 51, 5)}
    <circle cx="98" cy="32" r="13" fill={CORAL} stroke={INK} stroke-width="3"/><path d="M122 96h62" stroke={INK} stroke-width="4" stroke-dasharray="3 10" stroke-linecap="round"/>
    {@render dispatcher(252, 159, 1.15, true)}
    <path d="M300 56h16l-16 18h16M326 26h22l-22 24h22" fill="none" stroke={INK} stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
  {:else if index === 1}
    {@render captain(92, 159, 1.05)}{@render attendant(268, 159, 1.02)}{@render dispatcher(180, 100, .82)}
    <g transform="translate(180 122) rotate(-3)"><rect x="-48" y="-37" width="96" height="78" rx="6" fill="#fff" stroke={INK} stroke-width="3"/><path d="M-34-20h52M-34-5h68" stroke={INK} stroke-width="5" stroke-linecap="round"/>{#each [-28, -10, 8, 26] as x}<circle cx={x} cy="20" r="5.500" fill={INK}/>{/each}<path d="M-38 32 38 8" stroke="#d13f20" stroke-width="6" stroke-linecap="round"/></g>
  {:else if index === 2}
    {@render captain(74, 159, 1.08)}
    <path d="M112 118q22 6 22-34" fill="none" stroke={INK} stroke-width="9" stroke-linecap="round"/><circle cx="134" cy="56" r="30" fill={SIGN} stroke={INK} stroke-width="5"/><text x="134" y="65" text-anchor="middle" fill={INK}>OK</text>
    <path d="M184 76h36M184 96h36M214 62l-24 48" stroke={INK} stroke-width="6" stroke-linecap="round"/>
    <g transform="translate(290 88) rotate(4)"><rect x="-44" y="-62" width="88" height="122" rx="6" fill="#fff" stroke={INK} stroke-width="3"/><path d="M-30-42h44M-30-26h60M-30-10h52" stroke="#bdb8a8" stroke-width="5" stroke-linecap="round"/><path d="M-30 40h60" stroke={INK} stroke-width="3"/><path d="M-28 32c10-26 18-22 12-4-4 12 10-16 16-14s-4 16 4 14 8-12 22-8" fill="none" stroke="#1c62c9" stroke-width="4" stroke-linecap="round"/></g>
  {:else if index === 3}
    <g stroke={INK} stroke-width="3"><rect x="196" y="26" width="104" height="133" rx="9" fill={BLUE}/>{#each [40, 78, 116] as y}<rect x="208" {y} width="80" height="28" rx="5" fill="#fff"/><circle cx="222" cy={y + 14} r="5" fill={SIGN}/><path d={`M240 ${y + 14}h36`} stroke-width="4" stroke-linecap="round"/>{/each}</g>
    <circle cx="106" cy="62" r="25" fill={INK}/><path d="M56 159c0-42 18-62 50-62s50 20 50 62Z" fill={INK}/>
    <g fill="none" stroke={INK} stroke-linecap="round"><path d="M140 118q22 0 26-24" stroke-width="15"/><circle cx="168" cy="62" r="13" stroke-width="13"/><path d="M168 78v34m0-6h9" stroke-width="13"/><circle cx="168" cy="62" r="13" stroke={SIGN} stroke-width="7"/><path d="M168 78v34m0-6h9" stroke={SIGN} stroke-width="7"/></g>
  {:else}
    <g transform="translate(82 92)"><rect x="-50" y="-52" width="100" height="104" rx="10" fill="#fff" stroke={INK} stroke-width="3"/><path d="M-50-42a10 10 0 0 1 10-10h80a10 10 0 0 1 10 10v16h-100Z" fill={CORAL} stroke={INK} stroke-width="3"/><path d="M-24-62v18M24-62v18" stroke={INK} stroke-width="6" stroke-linecap="round"/><text class="days" y="28" text-anchor="middle" fill={INK}>180</text></g>
    <path d="M148 92h26m-9-10 10 10-10 10" fill="none" stroke={INK} stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <g transform="translate(40 32) scale(.8)" fill="none" stroke={INK} stroke-width="3.600" stroke-dasharray="7 7"><path d="M194 159c-3-26-2-74 26-74s29 48 26 74"/><rect x="254" y="98" width="62" height="61" rx="14"/><path d="M322 159c0-28 10-80 31-80s31 52 31 80"/></g>
  {/if}
</svg>
