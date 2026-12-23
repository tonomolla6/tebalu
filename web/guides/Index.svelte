<script>
  import { GROUPS, guidesPath, inGroup, nameOf, words } from "../../src/guides/index.ts";
  import Copy from "./Copy.svelte";
  import Frame from "./Frame.svelte";
  let { lang, url } = $props();
  const t = words[lang];
</script>

<Frame {lang}>
  <section class="intro">
    <h1>{t.title}</h1>
    <p class="lead">{t.lead}</p>
    <p>{t.address}</p>
    <Copy id="address" text={`${url}/mcp`} {lang} label={t.address} />
    <p class="find" hidden><label for="find">{t.search}</label><input id="find" type="search" autocomplete="off"></p>
  </section>
  <section class="proven" data-proven hidden><h2>{t.proven}</h2><ul></ul></section>
  {#each GROUPS.filter((g) => inGroup(g).length) as group}
    <details class="group" data-group open>
      <summary><h2>{t.groups[group]}</h2><span class="many">{inGroup(group).length}</span></summary>
      <ul>
        {#each inGroup(group) as c (c.id)}
          <li data-find={`${c.name} ${c.company}`.toLowerCase()}><a href={`${guidesPath(lang)}/${c.id}`}><strong>{nameOf(c, lang)}</strong><span class={c.support}>{t.support[c.support]}</span><span class="ok" data-tested={c.id} hidden>{t.tested}</span></a></li>
        {/each}
      </ul>
    </details>
  {/each}
  <p class="nothing" data-nothing>{t.nothing}</p>
</Frame>
