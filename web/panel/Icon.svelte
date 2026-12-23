<script module>
  // One stroke family on a 24-unit grid.
  const PATHS = {
    today: "M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z", board: "M4 5h4.5v14H4zM10 5h4.5v9H10zM16 5h4v6h-4z", chat: "M4 5h16v11h-8l-4.5 4v-4H4z", votes: "M5 12.5 9.5 17 19 7", agreements: "M7 3.5h7l4 4V20.5H7zM14 3.5v4h4M10 13l2 2 3.5-4",
    notes: "M12 6.5C10 5 7 4.8 4 5.3v13c3-.5 6-.3 8 1.2 2-1.5 5-1.7 8-1.2v-13c-3-.5-6-.3-8 1.2zM12 6.5v13", files: "M3.5 6h6l2 2.5h9V19h-17z", team: "M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.4-3.8 3-6 6.5-6s6.1 2.2 6.5 6M16 5a3.2 3.2 0 0 1 0 6.2M18 14.5c2 .8 3.2 2.7 3.5 5.5",
    metrics: "M4 20V4M4 20h16M8.5 16v-4M13 16V8M17.5 16v-6", more: "M5 7h14M5 12h14M5 17h14", invite: "M9.5 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c.4-3.8 3-6 6.5-6 1.6 0 3 .4 4.1 1.3M18 13v7M14.5 16.5h7",
    back: "M14.5 5.5 8 12l6.5 6.5", close: "M6 6l12 12M18 6 6 18", lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3", star: "m12 4 2.4 5.2 5.6.7-4.2 3.9 1.1 5.7L12 16.7l-4.9 2.8 1.1-5.7L4 9.9l5.6-.7z",
    up: "m6 14 6-6 6 6", low: "m6 10 6 6 6-6", clock: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2", alert: "M12 4 21 19.5H3zM12 10v4M12 16.7v.1", comment: "M5 5.5h14v10h-7L8 19v-3.5H5z", check: "M5 12.5 9.5 17 19 7", cross: "M7 7l10 10M17 7 7 17", down: "M12 5v13M6.5 12.5 12 18l5.5-5.5",
    doc: "M7 3.5h7l4 4V20.5H7zM10 12h5M10 15.5h5", sheet: "M5 4.5h14v15H5zM5 9.5h14M5 14.5h14M11 9.5v10", slides: "M4 5h16v11H4zM12 16v4M8.5 20h7", pdf: "M7 3.5h7l4 4V20.5H7zM10 16.5c3-1 4-4 3-6-1.5 1-.5 5 3 5", image: "M4 5h16v14H4zM4 16l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9.2v.1", folder: "M3.5 6h6l2 2.5h9V19h-17z", link: "M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1", grid: "M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z", sun: "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4", moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z", globe: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM3.5 12h17M12 3.5c5 5 5 12 0 17-5-5-5-12 0-17z",
  };
</script>
<script>
  let { name, size = 24 } = $props();
</script>

<svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
