<script>
  import { ago, dueDate } from "../../shared/text.js";
  import Rich from "../../shared/Rich.svelte";
  import Empty from "../Empty.svelte";
  import Face from "../Face.svelte";
  import Icon from "../Icon.svelte";
  import Sheet from "../Sheet.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const COLUMNS = { todo: ["todo"], doing: ["doing", "blocked"], review: ["review"], done: ["done"] };
  const data = $derived(room.data);
  // #board/<board>/<task>
  const [wanted, taskId] = $derived(((i) => (i < 0 ? [room.route.id, ""] : [room.route.id.slice(0, i), room.route.id.slice(i + 1)]))(room.route.id.lastIndexOf("/")));
  const opened = $derived(taskId ? data.tasks.find((x) => String(x.id) === taskId) : null);
  const has = (name) => data.tasks.some((x) => (x.board ?? "") === name);
  // The general board is there from the start: while it is empty it stays out of the way.
  const names = $derived([...(has("") || !data.boards.length ? [""] : []), ...data.boards.map((b) => b.name)]);
  const here = $derived(opened ? (opened.board ?? "") : names.includes(wanted) && room.route.id ? wanted : (names.find(has) ?? names[0]));
  const board = $derived(data.boards.find((b) => b.name === here) ?? null);
  const all = $derived(data.tasks.filter((x) => (x.board ?? "") === here));
  let choosing = $state(false);
  // Every board starts unfiltered: what hides work in one would leave the next looking empty.
  const fresh = (value) => (here, value);
  let area = $derived(fresh("*")), person = $derived(fresh("*")), chosen = $derived(fresh("")), whole = $derived(fresh({}));
  const shown = $derived(all.filter((x) => (area === "*" || (x.area ?? "") === area) && (person === "*" || (x.assignee ?? "") === person)));
  // A phone shows every state one after another, a few tasks of each. Pressing a state leaves only that one.
  const FEW = 5;
  const areas = $derived([...new Set(all.map((x) => x.area).filter(Boolean))]);
  const people = $derived([...new Set(all.map((x) => x.assignee ?? ""))].sort((a, b) => Number(!a) - Number(!b)));
  const link = (name) => `#board/${encodeURIComponent(name)}`;
  // A sheet also says it has closed when the person has already gone elsewhere: then it must not bring them back.
  const shut = () => { if (/^#board\/.*\/\d+$/.test(location.hash)) location.hash = link(board?.name ?? ""); };
  const said = (task) => task.history.filter((h) => h.comment).length;
  const progress = (name) => { const list = data.tasks.filter((x) => (x.board ?? "") === name && x.status !== "cancelled"); return [list.filter((x) => x.status === "done").length, list.length]; };
</script>

<header class="top" class:quiet={data.boards.length}><h1>{t.views.board}</h1></header>
{#if data.boards.length}
  {@const [done, total] = progress(here)}
  <button type="button" class="picker" aria-haspopup="dialog" onclick={() => (choosing = true)}><strong>{here || t.board.main}</strong><span class="num">{done}/{total}</span><Icon name="low" /></button>
  <nav class="boards" aria-label={t.views.board}>{#each names.map((n) => [n, n || t.board.main]) as [name, label] (name)}{@const [done, total] = progress(name)}<a href={link(name)} aria-current={here === name ? "page" : undefined}>{label}<span class="num">{done}/{total}</span></a>{/each}</nav>
  {#if board?.about}<p class="purpose">{board.about}</p>{/if}
{/if}
{#if all.length}
  <div class="filters">
    <div class="pick" role="group" aria-label={t.task.assignee}>
      <button type="button" aria-pressed={person === "*"} onclick={() => (person = "*")}>{t.board.all}</button>
      {#each people as name (name)}<button type="button" class:withface={name} aria-pressed={person === name} onclick={() => (person = person === name ? "*" : name)}>{#if name}<Face {room} {name} size={28} />{/if}<span class:label={name}>{name || t.board.nobody}</span></button>{/each}
    </div>
    {#if areas.length > 1}<div class="pick areas-pick" role="group" aria-label={t.task.area}>{#each [["*", t.board.allAreas], ...areas.map((a) => [a, a])] as [key, label]}<button type="button" aria-pressed={area === key} onclick={() => (area = key)}>{label}</button>{/each}</div>{/if}
  </div>
  <div class="switch" role="group" aria-label={t.views.board}>{#each Object.entries(COLUMNS) as [key, states]}<button type="button" aria-pressed={chosen === key} onclick={() => (chosen = chosen === key ? "" : key)}><span class="num">{shown.filter((x) => states.includes(x.status)).length}</span> <span>{key === "review" ? t.reviewShort : t.columns[key]}</span></button>{/each}</div>
  <div class="columns">
    {#each Object.entries(COLUMNS) as [key, states]}
      {@const list = shown.filter((x) => states.includes(x.status))}
      <section class={`column ${key}`} class:away={chosen ? chosen !== key : !list.length} class:whole={whole[key] || chosen === key}><h2>{t.columns[key]} <span class="num">{list.length}</span></h2>
        {#each list as x (x.id)}
          <a class="card" class:blocked={x.status === "blocked"} href={`${link(board?.name ?? "")}/${x.id}`}>
            <span class="ref"><span>#{x.id}</span>{#if x.area}<span>{x.area}</span>{/if}{#if t.priority[x.priority]}<span class={x.priority}><Icon name={x.priority === "high" ? "up" : "low"} size={18} /><span class="hidden">{t.priority[x.priority]}</span><span aria-hidden="true">{t.rank[x.priority]}</span></span>{/if}</span>
            <strong>{x.title}</strong>
            {#if x.status === "blocked"}<span class="why"><Icon name="alert" size={18} /><span>{x.note}</span></span>{/if}
            <span class="foot">{#if x.assignee}<Face {room} name={x.assignee} size={28} /><span>{x.assignee}</span>{:else}<span class="soft">{t.board.nobody}</span>{/if}
              {#if x.due && room.open(x)}<span class="due" class:stop={x.overdue}><Icon name="clock" size={16} />{dueDate(x.due, lang)}</span>{/if}
              {#if said(x)}<span class="due" title={room.many(t.board.comments, said(x))}><Icon name="comment" size={16} />{said(x)}</span>{/if}</span>
          </a>
        {:else}<p class="soft">{t.board.none}</p>{/each}
        {#if list.length > FEW}<button type="button" class="rest" onclick={() => (whole = { ...whole, [key]: true })}>{room.say(t.board.rest, { n: list.length - FEW })}</button>{/if}
      </section>
    {/each}
  </div>
  {#if all.some((x) => x.status === "cancelled")}<p class="soft">{room.many(t.board.cancelled, all.filter((x) => x.status === "cancelled").length)}</p>{/if}
{:else}<Empty {room} kind="board" />{/if}

{#if choosing}
  <Sheet small title={t.views.board} closeLabel={t.task.close} close={() => (choosing = false)}>
    <ul class="choose">{#each names as name (name)}{@const [done, total] = progress(name)}<li><a href={link(name)} aria-current={here === name ? "page" : undefined} onclick={() => (choosing = false)}><strong>{name || t.board.main}</strong><span class="num">{room.say(t.today.of, { done, all: total })}</span><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="track" width="100" height="8" /><rect class="fill" width={total ? (done / total) * 100 : 0} height="8" /></svg></a></li>{/each}</ul>
  </Sheet>
{/if}
{#if opened}
  <Sheet title={opened.title} closeLabel={t.task.close} close={shut}>
    <p class="ref"><span>#{opened.id}</span><span class={`state ${opened.status}`}>{t.status[opened.status]}</span>{#if t.priority[opened.priority]}<span class={opened.priority}><Icon name={opened.priority === "high" ? "up" : "low"} size={18} />{t.priority[opened.priority]}</span>{/if}</p>
    {#if opened.status === "blocked"}<p class="why"><Icon name="alert" size={20} /><span>{opened.note}</span></p>{/if}
    <dl class="facts">
      {#each [[t.task.assignee, opened.assignee], [t.task.reviewer, opened.reviewer]] as [label, name]}{#if name}<div><dt>{label}</dt><dd><Face {room} {name} size={32} />{name}</dd></div>{/if}{/each}
      {#if opened.due}<div><dt>{t.task.date}</dt><dd class:stop={opened.overdue}>{room.say(opened.overdue ? t.task.overdue : t.task.due, { date: dueDate(opened.due, lang) })}</dd></div>{/if}
      {#if opened.area}<div><dt>{t.task.area}</dt><dd>{opened.area}</dd></div>{/if}
      <div><dt>{t.task.board}</dt><dd>{opened.board ?? t.board.main}</dd></div>
    </dl>
    {#if opened.detail}<h3>{t.task.detail}</h3><p class="text"><Rich text={opened.detail} /></p>{/if}
    {#if opened.result}<h3>{t.task.result}</h3><p class="text"><Rich text={opened.result} /></p>{/if}
    <h3>{t.task.history}</h3>
    <ol class="trail">{#each opened.history as h}<li><Face {room} name={h.by} size={32} /><p><strong>{h.by}</strong> {h.comment ? "" : t.trail[h.from ? h.to : "created"]}{#if h.comment ?? h.note}<q><Rich text={h.comment ?? h.note} /></q>{/if}<time datetime={h.at}>{ago(h.at, lang, room.now)}</time></p></li>{/each}</ol>
  </Sheet>
{/if}
