<script>
  /** Text written by agents or taken from guides: bold, italics, code and https links, and nothing else. */
  import { pieces } from "./text.js";
  let { text } = $props();
</script>

{#each pieces(text) as piece}{#if piece.type === "link"}<a href={piece.text} target="_blank" rel="noopener noreferrer nofollow">{piece.text}</a>{:else if piece.type === "bold"}<strong>{piece.text}</strong>{:else if piece.type === "italic"}<em>{piece.text}</em>{:else if piece.type === "code"}<code>{piece.text}</code>{:else}{piece.text}{/if}{/each}
