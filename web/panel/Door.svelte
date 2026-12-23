<script>
  /** The door: who you are, and your password if you have one. It is asked here so that nothing inside asks again. */
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  import Logo from "../shared/Logo.svelte";
  import Theme from "./Theme.svelte";
  let { room, other } = $props();
  const { t } = room;
  const people = $derived([...room.data.people].sort((a, b) => a.name.localeCompare(b.name)));
  const brand = $derived(room.data.team.brand ?? {});
  let person = $state(""), password = $state(""), problem = $state(""), busy = $state("");
  const say = (code) => t.door.problems[code] ?? t.door.problems.other;
  async function enter(name) {
    busy = name;
    const code = await room.enter(name, password);
    busy = "";
    if (code === "password_required") person = name; // they have just set one
    else if (code) { problem = say(code); password = ""; field?.focus(); }
  }
  function choose(p) {
    problem = "";
    if (p.has_password) person = p.name; else enter(p.name);
  }
  const back = () => { person = ""; password = ""; problem = ""; };
  let field = $state();
  $effect(() => field?.focus());
</script>

<div class="door">
  <header>{#if brand.logo}<img src={room.base + brand.logo} alt="" height="44">{/if}<strong>{room.data.team.name}</strong></header>
  <main>
    {#if person}
      <form onsubmit={(event) => { event.preventDefault(); enter(person); }}>
        <Face {room} name={person} size={160} />
        <h1>{room.say(t.door.hello, { name: person })}</h1>
        <input class="hidden" type="text" name="username" autocomplete="username" value={person} readonly tabindex="-1" aria-hidden="true" />
        <label class="field"><span>{t.door.password}</span><input type="password" name="password" autocomplete="current-password" maxlength="100" bind:value={password} bind:this={field} required /></label>
        {#if problem}<p class="problem" role="alert"><Icon name="alert" size={20} />{problem}</p>{/if}
        <button type="submit" class="main" disabled={Boolean(busy)}>{busy ? t.door.entering : t.door.enter}</button>
        <button type="button" class="link" onclick={back}>{room.say(t.door.other, { name: person })}</button>
      </form>
    {:else}
      <h1>{t.door.who}</h1>
      <ul class="guests">{#each people as p (p.name)}<li><button type="button" disabled={Boolean(busy)} onclick={() => choose(p)}><Face {room} name={p.name} size={160} /><span class="named">{p.name}{#if p.has_password}<Icon name="lock" size={18} /><span class="hidden">{t.team.locked}</span>{/if}</span></button></li>{/each}</ul>
      {#if problem}<p class="problem" role="alert"><Icon name="alert" size={20} />{problem}</p>{/if}
      <button type="button" class="link" onclick={room.look}>{t.door.look}</button>
    {/if}
  </main>
  <footer><Theme {t} /><a class="language" href={`?lang=${other}${location.hash}`} hreflang={other}><Icon name="globe" size={20} />{t.language}</a><a class="powered" href="/" target="_blank" rel="noopener">{t.powered} <Logo /></a></footer>
</div>
