<script>
  import { ago, fileKind } from "../../shared/text.js";
  import CopyLine from "../CopyLine.svelte";
  import Empty from "../Empty.svelte";
  import Face from "../Face.svelte";
  import Icon from "../Icon.svelte";
  import Thumb from "../Thumb.svelte";
  let { room } = $props();
  const { t, lang } = room;
  const team = $derived(room.data.team);
  // What everyone must read goes first, as if it were pinned.
  const files = $derived([...room.data.files].sort((a, b) => Number(Boolean(b.context)) - Number(Boolean(a.context))));
  const provider = (url) => { const host = new URL(url).hostname.replace(/^www\./, ""); return /(^|\.)google\.com$/.test(host) ? "Google Drive" : /(^|\.)dropbox\.com$/.test(host) ? "Dropbox" : host; };
  let list = $state(false);
</script>

<header class="top drive"><h1>{t.views.files}</h1>
  <div class="as-grid" role="group" aria-label={t.files.view}><button type="button" aria-pressed={!list} aria-label={t.files.grid} onclick={() => (list = false)}><Icon name="grid" /></button><button type="button" aria-pressed={list} aria-label={t.files.list} onclick={() => (list = true)}><Icon name="more" /></button></div></header>

{#if team.files_folder_url}
  <a class="folder" href={team.files_folder_url} target="_blank" rel="noopener noreferrer"><Icon name="folder" size={28} /><span><strong>{t.files.folder}</strong><span>{room.say(t.files.open, { where: provider(team.files_folder_url) })}</span></span>{#if team.files_keeper}<Face {room} name={team.files_keeper} size={36} />{/if}</a>
{:else}<div class="folder none"><Icon name="folder" size={28} /><div><strong>{t.files.noFolder}</strong><p>{t.files.noFolderText}</p><CopyLine text={t.files.folderPrompt} label={t.votes.copy} done={t.votes.copied} /></div></div>{/if}

{#if files.length}
  <ul class="files" class:list>{#each files as f (f.id)}{@const kind = fileKind(f.url)}<li><a href={f.url} target="_blank" rel="noopener noreferrer nofollow" title={f.note}>
    <span class="preview"><Thumb {kind} />{#if f.context}<span class="pinned"><Icon name="star" size={16} />{t.files.first}</span>{/if}</span>
    <span class="caption"><span class={`type is-${kind}`}><Icon name={kind} size={20} /></span><strong>{f.title}</strong></span>
    <span class="who-when"><Face {room} name={f.shared_by} size={28} /><span>{ago(f.at, lang, room.now)}</span></span>
  </a></li>{/each}</ul>
{:else}<Empty {room} kind="files" />{/if}
