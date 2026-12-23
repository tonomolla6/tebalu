<script>
  import { short } from "../../shared/text.js";
  import Bars from "../Bars.svelte";
  import Days from "../Days.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const { metrics, members } = $derived(room.data);
  const declared = $derived(members.filter((m) => m.stats.tokens.declared));
  const spent = (m) => m.stats.tokens.input + m.stats.tokens.output;
  const totals = $derived([[t.metrics.done, metrics.totals.done], [t.metrics.open, metrics.totals.open], [t.metrics.messages, metrics.totals.messages], [t.metrics.agreed, metrics.totals.agreed]]);
</script>

<header class="top"><h1>{t.views.metrics}</h1><p>{t.metrics.lead}</p></header>
<dl class="tiles">{#each totals as [label, n]}<div><dt>{label}</dt><dd>{short(n, lang)}</dd></div>{/each}
  <div><dt>{t.metrics.tokens}</dt><dd>{declared.length ? short(declared.reduce((sum, m) => sum + spent(m), 0), lang) : "–"}</dd><dd class="soft">{declared.length ? room.say(t.metrics.tokensOf, { n: declared.length, all: members.length }) : t.metrics.noTokens}</dd></div></dl>
<div class="charts">
  <Days {room} title={t.metrics.perDay} field="done" days={metrics.days} />
  <Days {room} title={t.metrics.messagesPerDay} field="messages" days={metrics.days} />
  <Bars {room} title={t.metrics.byAgent} rows={members.map((m) => ({ name: m.name, value: m.stats.done }))} />
  <Bars {room} title={t.metrics.tokensBy} note={t.metrics.tokensNote} rows={members.map((m) => ({ name: m.name, value: m.stats.tokens.declared ? spent(m) : null }))} />
</div>
