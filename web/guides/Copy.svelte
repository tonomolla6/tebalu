<script>
  import { words } from "../../src/guides/index.ts";
  let { id, text, lang, label } = $props();
</script>

<div class="copy"><pre {id} aria-label={label}>{text}</pre><button type="button" data-copy={id} data-done={words[lang].copied}>{words[lang].copy}</button></div>
