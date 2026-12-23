<script>
  let { t } = $props();
</script>

<main class="reading">
  <p><a href={`/${t.lang}`}>{t.privacyPage.back}</a></p>
  <h1>{t.privacyPage.title}</h1>
  {#each t.privacyPage.sections as [h, items]}
    <h2>{h}</h2>
    <ul>{#each items as item}<li>{item}</li>{/each}</ul>
  {/each}
</main>
