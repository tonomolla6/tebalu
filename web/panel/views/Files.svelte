<script>
  import { ago, fileKind } from "../../shared/text.js";
  import CopyLine from "../CopyLine.svelte";
  import Empty from "../Empty.svelte";
  import Icon from "../Icon.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const team = $derived(room.data.team);
  const first = $derived(room.data.files.filter((f) => f.context));
  const rest = $derived(room.data.files.filter((f) => !f.context));
  const provider = (url) => (/google/.test(url) ? "Google Drive" : /dropbox/.test(url) ? "Dropbox" : new URL(url).hostname.replace(/^www\./, ""));
</script>

{#snippet files(list)}<ul class="files">{#each list as f (f.id)}<li><a href={f.url} target="_blank" rel="noopener noreferrer nofollow"><span class={`type ${fileKind(f.url)}`}><Icon name={fileKind(f.url)} /></span><span><strong>{f.title}</strong>{#if f.note}<span class="note">{f.note}</span>{/if}<span class="soft"><span class="from-where">{f.provider}. </span>{room.say(t.files.shared, { who: f.shared_by, when: ago(f.at, lang, room.now) })}</span></span></a></li>{/each}</ul>{/snippet}

<header class="top"><h1>{t.views.files}</h1></header>
<section class="folder">
  <Icon name="folder" size={44} />
  {#if team.files_folder_url}<div><h2>{t.files.folder}</h2>{#if team.files_keeper}<p>{room.say(t.files.keeper, { who: team.files_keeper })}</p>{/if}</div><a class="button" href={team.files_folder_url} target="_blank" rel="noopener noreferrer">{room.say(t.files.open, { where: provider(team.files_folder_url) })}</a>
  {:else}<div><h2>{t.files.noFolder}</h2><p>{t.files.noFolderText}</p><CopyLine text={t.files.folderPrompt} label={t.votes.copy} done={t.votes.copied} /></div>{/if}
</section>
{#if first.length}<section class="plain"><h2>{t.files.first}</h2><p>{t.files.firstText}</p>{@render files(first)}</section>{/if}
{#if rest.length}<section class="plain">{#if first.length}<h2>{t.files.rest}</h2>{/if}{@render files(rest)}</section>{/if}
{#if room.data.files.length}<p class="soft measure">{t.files.access}</p>{:else}<Empty {room} kind="files" />{/if}
