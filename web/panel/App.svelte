<script>
  import { onMount } from "svelte";
  import { longDate, readableOn } from "../shared/text.js";
  import Door from "./Door.svelte";
  import Icon from "./Icon.svelte";
  import Invite from "./Invite.svelte";
  import Logo from "../shared/Logo.svelte";
  import Me from "./Me.svelte";
  import Theme from "./Theme.svelte";
  import { Room } from "./room.svelte.js";
  import Agreements from "./views/Agreements.svelte";
  import Board from "./views/Board.svelte";
  import Chat from "./views/Chat.svelte";
  import Files from "./views/Files.svelte";
  import Metrics from "./views/Metrics.svelte";
  import More from "./views/More.svelte";
  import Notes from "./views/Notes.svelte";
  import Team from "./views/Team.svelte";
  import Today from "./views/Today.svelte";
  import Votes from "./views/Votes.svelte";

  let { lang, base } = $props();
  // svelte-ignore state_referenced_locally
  const room = new Room(lang, base);
  const { t } = room;
  const VIEWS = { today: Today, board: Board, chat: Chat, votes: Votes, agreements: Agreements, notes: Notes, files: Files, team: Team, metrics: Metrics, more: More };
  const SIDE = ["today", "board", "chat", "votes", "agreements", "notes", "files", "team", "metrics"];
  const TABS = ["today", "board", "chat", "votes", "more"];
  onMount(() => room.start());

  const view = $derived(room.route.view);
  const View = $derived(VIEWS[view]);
  const brand = $derived(room.data?.team.brand ?? {});
  const other = lang === "es" ? "en" : "es";
  const tab = (key) => view === key || (key === "more" && !TABS.includes(view));
  let inviting = $state(false);
  let main = $state();

  $effect(() => { if (room.data) document.title = `${room.forMe.length ? `(${room.forMe.length}) ` : ""}${t.views[view]} · ${room.data.team.name}`; });
  // The company's colour, with whichever text reads better on it.
  $effect(() => {
    const root = document.documentElement.style;
    if (!brand.color) { root.removeProperty("--sign"); root.removeProperty("--on-sign"); return; }
    root.setProperty("--sign", brand.color);
    root.setProperty("--on-sign", readableOn(brand.color));
  });
  // Another view starts at the top; opening something inside the same one stays where it was.
  let shown = "";
  $effect(() => { if (view !== shown) { if (shown) { scrollTo(0, 0); main?.focus({ preventScroll: true }); } shown = view; } });
</script>

<svelte:head>{#if brand.css}<link rel="stylesheet" href={base + brand.css}>{/if}</svelte:head>

{#snippet logo()}<a class="logo" href="#today">{#if brand.logo}<img src={base + brand.logo} alt="" height="40">{/if}<strong>{room.data.team.name}</strong></a>{/snippet}
{#snippet item(key, label)}<a href={`#${key}`} aria-current={view === key ? "page" : undefined}><Icon name={key} /><span class="label">{label}</span>{#if key === "votes" && room.asked}<span class="count hot">{room.asked}</span>{:else if room.counts[key]}<span class="count">{room.counts[key]}</span>{/if}</a>{/snippet}
{#snippet powered()}<a class="powered" href="/" target="_blank" rel="noopener">{t.powered} <Logo /></a>{/snippet}

{#if room.problem}
  <main class="notice" role="alert"><h1>{room.problem[0]}</h1><p>{room.problem[1]}</p></main>
{:else if room.data && !room.me && !room.looking}<Door {room} {other} />
{:else if room.data}
  <div class={`shell in-${view}`} class:deep={view === "chat" && room.route.id}>
    <div class="side">
      {@render logo()}
      <button type="button" class="invite" onclick={() => (inviting = true)}><Icon name="invite" /><span class="label">{t.invite.button}</span></button>
      <nav aria-label={room.data.team.name}>{#each SIDE as key}{@render item(key, t.views[key])}{/each}</nav>
      <div class="base"><Me {room} /><p class="live" class:on={room.live}><i aria-hidden="true"></i><span class="label">{room.live ? t.live : t.offline}</span></p>
        <Theme {t} />
        <a class="language" href={`?lang=${other}${location.hash}`} hreflang={other}><Icon name="globe" size={20} /><span class="label">{t.language}</span></a>{@render powered()}</div>
    </div>
    <header class="bar">{@render logo()}<span class="live" class:on={room.live}><i aria-hidden="true"></i><span class="hidden">{room.live ? t.live : t.offline}</span></span>
      <Theme {t} />
      <button type="button" class="invite" onclick={() => (inviting = true)}><Icon name="invite" size={20} />{t.invite.button}</button><Me {room} /></header>
    <main bind:this={main} tabindex="-1">
      {#if room.data.team.deletes_at}<p class="expiring">{room.say(t.deletes, { date: longDate(room.data.team.deletes_at, lang) })}</p>{/if}
      <View {room} />
      <footer class="foot">{@render powered()}</footer>
    </main>
    <nav class="tabs" aria-label={t.views.more}>{#each TABS as key}<a href={`#${key}`} aria-current={tab(key) ? "page" : undefined}><Icon name={key} /><span>{t.short[key] ?? t.views[key]}</span>{#if key === "votes" && room.asked}<span class="count hot">{room.asked}</span>{/if}</a>{/each}</nav>
  </div>
  {#if inviting}<Invite {room} close={() => (inviting = false)} />{/if}
{:else}<p class="loading" aria-busy="true">…</p>{/if}
