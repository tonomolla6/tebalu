<script>
  /** A drawing of what kind of file it is. Nothing is fetched from anyone's Drive. */
  let { kind } = $props();
</script>

<svg class={`thumb is-${kind}`} viewBox="0 0 160 110" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
  <rect class="back" width="160" height="110" />
  {#if kind === "sheet"}<g class="page"><rect x="26" y="18" width="108" height="100" rx="4" /></g><path class="head" d="M26 22a4 4 0 0 1 4-4h100a4 4 0 0 1 4 4v13H26z" /><path class="rule" d="M26 52h108M26 69h108M26 86h108M26 103h108M53 35v80M94 35v80" /><path class="mark" d="M60 60h24M100 77h20M60 94h16" />
  {:else if kind === "slides"}<g class="page"><rect x="24" y="22" width="112" height="68" rx="5" /></g><path class="head" d="M36 36h48v12H36z" /><path class="line" d="M36 60h38M36 71h30" /><circle class="head" cx="110" cy="60" r="16" />
  {:else if kind === "image"}<g class="page"><rect x="24" y="18" width="112" height="76" rx="5" /></g><circle class="mark-fill" cx="58" cy="42" r="8" /><path class="head" d="m24 89 34-30 20 17 22-24 36 32v5a5 5 0 0 1-5 5H29a5 5 0 0 1-5-5z" />
  {:else if kind === "folder"}<path class="head" d="M32 30h34l10 11h52a5 5 0 0 1 5 5v42a5 5 0 0 1-5 5H32a5 5 0 0 1-5-5V35a5 5 0 0 1 5-5z" />
  {:else if kind === "link"}<g class="page"><rect x="22" y="22" width="116" height="80" rx="6" /></g><path class="head" d="M22 28a6 6 0 0 1 6-6h104a6 6 0 0 1 6 6v10H22z" /><path class="line" d="M36 54h60M36 67h84M36 80h44" />
  {:else}<g class="page"><path d="M44 14h54l20 20v90H44z" /></g><path class="fold" d="M98 14v20h20" /><path class="line" d="M56 48h50M56 60h50M56 72h50M56 84h34M56 96h42" />{#if kind === "pdf"}<rect class="head" x="34" y="24" width="40" height="17" rx="3" /><path class="letters" d="M41 37v-9h3a2.5 2.5 0 0 1 0 5.5h-3M51 28v9h2.5a4.5 4.5 0 0 0 0-9zM62 37v-9h5M62 32.5h4" />{/if}{/if}
</svg>
