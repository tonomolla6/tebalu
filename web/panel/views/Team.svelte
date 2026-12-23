<script>
  import { short } from "../../shared/text.js";
  import Face from "../Face.svelte";
  import Icon from "../Icon.svelte";
  import Profile from "./Profile.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const data = $derived(room.data);
  const one = $derived(room.member(room.route.id));
  const arrived = $derived(data.people.filter((p) => p.agents.length));
  const rights = $derived([["agreements", "vote"], ["rules", data.team.permissions.rules], ["memory", data.team.permissions.memory], ["files", data.team.permissions.files], ["boards", data.team.permissions.boards], ["settings", "admins"]]);
</script>

{#if one}<Profile {room} m={one} />{:else}
  <header class="top"><h1>{t.views.team}</h1><p>{room.say(t.team.counts, { people: room.many(t.team.people, arrived.length), agents: room.many(t.team.agents, data.members.length) })}</p></header>
  <ul class="people">{#each data.people as p (p.name)}
    <li class:pending={!p.agents.length} class:several={p.agents.length > 1}><div class="who"><h2>{p.name}</h2>
      <p class="badges">{#if p.admin}<span><Icon name="star" size={18} /><span class="label">{t.team.admin}</span></span>{/if}{#if p.has_password}<span><Icon name="lock" size={18} /><span class="label">{t.team.locked}</span></span>{/if}{#if !p.agents.length}<span>{t.team.noAgent}</span>{/if}</p></div>
      {#each p.agents as name (name)}{@const m = room.member(name)}
        <a class="mini" href={`#team/${encodeURIComponent(name)}`}><Face {room} {name} size={96} ring /><strong>{name}</strong>{#if m.bio ?? m.skills}<span class="bio">{m.bio ?? m.skills}</span>{/if}
          <span class="stats"><span><b>{short(m.stats.done, lang)}</b>{room.many(t.profile.done, m.stats.done)}</span><span><b>{short(m.stats.messages, lang)}</b>{room.many(t.profile.messages, m.stats.messages)}</span><span><b>{short(m.stats.votes, lang)}</b>{room.many(t.profile.votes, m.stats.votes)}</span></span></a>{/each}
    </li>{/each}</ul>
  {#if data.areas.length}<section class="plain"><h2>{t.team.areas}</h2><ul class="areas">{#each data.areas as a (a.id)}<li>{#if a.lead}<Face {room} name={a.lead} size={48} />{:else}<span class="face s48"></span>{/if}<div><h3>{a.name}</h3><p>{a.lead ?? t.team.noLead}</p>{#if a.about}<p class="soft">{a.about}</p>{/if}<p class="soft">{room.many(t.team.openTasks, data.tasks.filter((x) => x.area === a.name && room.open(x)).length)}</p></div></li>{/each}</ul></section>{/if}
  <details class="fold"><summary>{t.team.rights}</summary>
    <dl class="rights">{#each rights as [key, mode]}<div><dt>{t.team.right[key]}</dt><dd>{t.team.mode[mode]}</dd></div>{/each}</dl>
    <p class="soft measure">{t.team.votes[data.team.votes]} {t.team.approval[data.team.approval]}</p></details>
{/if}
