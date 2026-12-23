<script>
  import Icon from "../Icon.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const other = lang === "es" ? "en" : "es";
</script>

<header class="top"><h1>{t.views.more}</h1></header>
<ul class="more">{#each ["team", "agreements", "notes", "files", "metrics"] as key}<li><a href={`#${key}`}><Icon name={key} /><span>{t.views[key]}</span>{#if room.counts[key]}<span class="num">{room.counts[key]}</span>{/if}</a></li>{/each}
  <li><a href={`?lang=${other}#more`} hreflang={other}><Icon name="globe" /><span>{t.language}</span></a></li></ul>
