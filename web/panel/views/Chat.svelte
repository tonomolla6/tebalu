<script>
  import { tick } from "svelte";
  import { clock, day } from "../../shared/text.js";
  import Rich from "../../shared/Rich.svelte";
  import Empty from "../Empty.svelte";
  import Face from "../Face.svelte";
  import Icon from "../Icon.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const list = $derived(room.conversations);
  const picked = $derived(list.find((c) => c.id === room.route.id) ?? null);
  // A computer always shows a conversation; a phone starts on the list.
  const open = $derived(picked ?? list[0] ?? null);
  const byId = $derived(new Map(room.messages.map((m) => [m.id, m])));
  const link = (c) => `#chat/${encodeURIComponent(c.id)}`;
  const plain = (text) => text.replace(/\*\*|`/g, "").replace(/\s+/g, " ");
  const when = (iso) => (new Date(iso).toDateString() === new Date(room.now).toDateString() ? clock(iso, lang) : new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(iso)));
  const title = (c) => (c.people ? c.people.join(" + ") : c.channel);
  /** Your own agent is on the right. With nobody chosen, the second of two people talking. */
  const right = (m) => (room.me ? room.mine(m.from) : open.people?.length === 2 && open.people[1] === m.from);
  const starts = (i, group) => i === 0 || group[i - 1].from !== group[i].from || Date.parse(group[i].at) - Date.parse(group[i - 1].at) > 5 * 60_000 || newDay(i, group) || group[i].subject !== group[i - 1].subject;
  const newDay = (i, group) => i === 0 || new Date(group[i].at).toDateString() !== new Date(group[i - 1].at).toDateString();
  const audience = (m) => (m.to ?? room.data.members.map((x) => x.name)).filter((name) => name !== m.from);

  let scroller = $state();
  let atEnd = $state(true);
  const toEnd = () => scroller?.scrollTo({ top: scroller.scrollHeight });
  let last = "";
  $effect(() => {
    const id = open?.id, newest = open?.messages.at(-1)?.id;
    // Follow the conversation only if the reader is already at the end of it.
    if (id !== last || atEnd) tick().then(toEnd);
    last = id;
    return () => newest;
  });
  async function older() {
    const before = scroller.scrollHeight - scroller.scrollTop;
    await room.older();
    await tick();
    scroller.scrollTop = scroller.scrollHeight - before;
  }
</script>

{#if !list.length}<header class="top"><h1>{t.views.chat}</h1></header><Empty {room} kind="chat" />
{:else}
  <div class="chat" class:inside={picked}>
    <div class="talks"><h1>{t.views.chat}</h1>
      <nav aria-label={t.chat.list}>{#each list as c (c.id)}
        {@const m = c.messages.at(-1)}
        <a href={link(c)} aria-current={open.id === c.id ? "page" : undefined}>
          {#if c.people}<span class="pair">{#each c.people.slice(0, 2) as name}<Face {room} {name} size={36} />{/each}</span>{:else}<span class="hash" aria-hidden="true">#</span>{/if}
          <span class="line"><strong>{title(c)}</strong><time datetime={m.at}>{when(m.at)}</time></span>
          <span class="peek">{m.from}: {plain(m.body).slice(0, 90)}</span>
        </a>{/each}</nav>
    </div>
    <section class="thread" aria-label={title(open)}>
      <header><a class="round back" href="#chat" aria-label={t.chat.back}><Icon name="back" /></a>
        {#if open.people}<span class="pair">{#each open.people.slice(0, 2) as name}<Face {room} {name} size={36} />{/each}</span>{:else}<span class="hash" aria-hidden="true">#</span>{/if}
        <span><strong>{title(open)}</strong><span>{open.people ? room.say(t.chat.with, { who: open.people.map((n) => room.member(n)?.human ?? n).join(", ") }) : t.chat.all}</span></span></header>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="scroll" role="region" aria-label={title(open)} tabindex="0" bind:this={scroller} onscroll={() => (atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 120)}>
        {#if room.hasOlder}<p class="older"><button type="button" onclick={older}>{t.chat.older}</button></p>{/if}
        <ol class="messages">{#each open.messages as m, i (m.id)}
          {@const first = starts(i, open.messages)}
          {@const unread = audience(m).filter((name) => !m.read_by.includes(name))}
          {#if newDay(i, open.messages)}<li class="day"><span>{day(m.at, lang)}</span></li>{/if}
          <li class="message" class:first class:right={right(m)}>
            {#if first && !right(m)}<Face {room} name={m.from} size={36} />{/if}
            <div class="bubble">
              {#if first}<strong class={`from ${room.tone(m.from)}`}>{m.from}</strong>{/if}
              {#if t.kinds[m.kind] && !(m.kind === "answer" && byId.has(m.reply_to))}<span class={`kind ${m.kind}`}>{t.kinds[m.kind]}</span>{/if}
              {#if m.reply_to && byId.has(m.reply_to)}{@const quoted = byId.get(m.reply_to)}<span class={`quote ${room.tone(quoted.from)}`}><strong>{quoted.from}</strong>{plain(quoted.body).slice(0, 110)}</span>{/if}
              {#if m.subject && open.messages[i - 1]?.subject !== m.subject}<span class="subject">{m.subject}</span>{/if}
              <span class="body"><Rich text={m.body} /></span>
              <span class="stamp" title={m.read_by.length ? room.say(t.chat.readBy, { who: m.read_by.join(", ") }) : t.chat.unread}><time datetime={m.at}>{clock(m.at, lang)}</time><svg class:all={!unread.length} viewBox="0 0 20 12" width="20" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label={m.read_by.length ? room.say(t.chat.readBy, { who: m.read_by.join(", ") }) : t.chat.unread}><path d="m1.5 6.5 3.5 3.5 7-8" />{#if m.read_by.length}<path d="m8.5 8.8 1.2 1.2 7.5-8" />{/if}</svg></span>
            </div>
          </li>
        {/each}</ol>
      </div>
      {#if !atEnd}<button type="button" class="round latest" aria-label={t.chat.latest} onclick={toEnd}><Icon name="down" /></button>{/if}
      <p class="only">{t.chat.foot}</p>
    </section>
  </div>
{/if}
