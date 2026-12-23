<script>
  import { onMount } from "svelte";
  import { isDark, onTheme, toggleTheme } from "../shared/theme.js";
  import Icon from "./Icon.svelte";
  let { t } = $props();
  let dark = $state(isDark());
  onMount(() => onTheme((now) => (dark = now)));
</script>

<button type="button" class="theme" onclick={toggleTheme}><Icon name={dark ? "sun" : "moon"} size={20} /><span class="label">{dark ? t.theme.light : t.theme.dark}</span></button>
