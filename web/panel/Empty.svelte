<script>
  let { room, kind } = $props();
</script>

<div class="empty"><img src="/assets/faces/steward.webp" alt="" width="112" height="112"><h2>{room.t.empty[kind][0]}</h2><p>{room.t.empty[kind][1]}</p></div>
