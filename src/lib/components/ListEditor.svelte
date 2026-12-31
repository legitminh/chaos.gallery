<script lang="ts">
  import { tick } from 'svelte';
  import { ExitButton, TextBox, SubKeyframe, localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import Overlay from './Overlay.svelte';
  import { session } from '../game/session.svelte';
  import { LIST_SOURCES, MAX_CUSTOM, answersFor, customList, downloadList, parseList } from '../game/lists';
  import type { Settings } from '../game/types';

  /**
   * The turn modes' list: where answers come from, the host's custom list (one entry per line), and,
   * for everyone, saving the list as a text file.
   */
  let { settings, host }: { settings: Settings; host: boolean } = $props();
  const songs = $derived(settings.type === 'songs');
  /** File names stay in English. */
  const noun = $derived(songs ? 'songs' : 'words');
  const t = $derived(localized({
    en: { from: '{noun} from', fromMenu: '{noun} from: {name}', songs: 'songs', words: 'words', edit: 'edit custom list ({n})', customCount: 'custom list: {n}', exportAll: 'export list ({n})', exportCustom: 'export custom ({n})',
      emptyCustom: 'the custom list is empty, so the built-in one plays.', title: 'custom {noun}', perLine: 'one per line.', songRule: 'special characters are dropped: letters (any language), digits and spaces stay, and case doesn’t matter.',
      wordRule: 'case and accents don’t matter when guessing.', upTo: 'up to {n}.', boxLabel: 'custom {noun}, one per line', entry: '1 entry', entries: '{n} entries', save: 'save', addFile: 'add from file', export: 'export', clear: 'clear', cancel: 'cancel',
      tooBig: 'that file is too big (512 KB at most).', added: 'added lines from {file}.' },
    vi: { from: '{noun} lấy từ', fromMenu: '{noun} lấy từ: {name}', songs: 'bài hát', words: 'từ', edit: 'sửa danh sách riêng ({n})', customCount: 'danh sách riêng: {n}', exportAll: 'xuất danh sách ({n})', exportCustom: 'xuất danh sách riêng ({n})',
      emptyCustom: 'danh sách riêng đang trống, nên dùng danh sách có sẵn.', title: '{noun} riêng', perLine: 'mỗi dòng một mục.', songRule: 'ký tự đặc biệt bị bỏ: giữ chữ cái (mọi ngôn ngữ), chữ số và dấu cách, không phân biệt hoa thường.',
      wordRule: 'khi đoán, không phân biệt hoa thường và dấu.', upTo: 'tối đa {n}.', boxLabel: '{noun} riêng, mỗi dòng một mục', entry: '1 mục', entries: '{n} mục', save: 'lưu', addFile: 'thêm từ tệp', export: 'xuất', clear: 'xóa hết', cancel: 'hủy',
      tooBig: 'tệp đó quá lớn (tối đa 512 KB).', added: 'đã thêm các dòng từ {file}.' },
    zh: { from: '{noun}来源', fromMenu: '{noun}来源：{name}', songs: '歌曲', words: '词语', edit: '编辑自定义列表（{n}）', customCount: '自定义列表：{n}', exportAll: '导出列表（{n}）', exportCustom: '导出自定义（{n}）',
      emptyCustom: '自定义列表是空的，所以使用内置列表。', title: '自定义{noun}', perLine: '每行一个。', songRule: '特殊字符会被去掉：保留字母（任何语言）、数字和空格，不区分大小写。',
      wordRule: '猜的时候不区分大小写和声调符号。', upTo: '最多 {n} 个。', boxLabel: '自定义{noun}，每行一个', entry: '1 项', entries: '{n} 项', save: '保存', addFile: '从文件添加', export: '导出', clear: '清空', cancel: '取消',
      tooBig: '文件太大（最多 512 KB）。', added: '已添加 {file} 中的行。' },
    'zh-Hant': { from: '{noun}來源', fromMenu: '{noun}來源：{name}', songs: '歌曲', words: '詞語', edit: '編輯自訂清單（{n}）', customCount: '自訂清單：{n}', exportAll: '匯出清單（{n}）', exportCustom: '匯出自訂（{n}）',
      emptyCustom: '自訂清單是空的，所以使用內建清單。', title: '自訂{noun}', perLine: '每行一個。', songRule: '特殊字元會被去掉：保留字母（任何語言）、數字和空格，不區分大小寫。',
      wordRule: '猜的時候不區分大小寫和聲調符號。', upTo: '最多 {n} 個。', boxLabel: '自訂{noun}，每行一個', entry: '1 項', entries: '{n} 項', save: '儲存', addFile: '從檔案新增', export: '匯出', clear: '清空', cancel: '取消',
      tooBig: '檔案太大（最多 512 KB）。', added: '已新增 {file} 中的行。' }
  }));
  const nounText = $derived(songs ? t.songs : t.words);
  const custom = $derived(customList(settings));
  const answers = $derived(answersFor(settings));
  const source = $derived(settings.listSource ?? 'bank');
  const sourceLabel = $derived(say(LIST_SOURCES.find((item) => item.id === source)?.label ?? source));
  let editing = $state(false), draft = $state(''), message = $state<{ big: true } | { file: string } | null>(null), box = $state<ReturnType<typeof TextBox>>(), file = $state<HTMLInputElement>();
  const parsed = $derived(parseList(settings.type, draft));

  function edit() { draft = custom.join('\n'); message = null; editing = true; void tick().then(() => box?.enter()); }
  function save() {
    const list = parseList(settings.type, draft);
    session.updateSettings(songs ? { customSongs: list } : { customWords: list });
    // A new list is meant to be played.
    if (list.length && source === 'bank') session.updateSettings({ listSource: 'both' });
    editing = false;
  }
  async function load(event: Event) {
    const input = event.currentTarget as HTMLInputElement, picked = input.files?.[0];
    input.value = '';
    if (!picked) return;
    if (picked.size > 512 * 1024) { message = { big: true }; return; }
    const text = await picked.text();
    draft = draft.trim() ? `${draft.trimEnd()}\n${text}` : text;
    message = { file: picked.name };
  }
  function exportList(which: 'all' | 'custom') {
    const list = which === 'custom' ? custom : answers;
    downloadList(list, `chaos-gallery-${noun}${which === 'custom' ? '-custom' : ''}`);
  }
</script>

<div class="row">
  <span class="stream-label">{say(t.from, { noun: nounText })}</span>
  {#if host}
    <SubKeyframe label={say(t.fromMenu, { noun: nounText, name: sourceLabel })} items={LIST_SOURCES.map((item) => ({ id: item.id, label: item.id === source ? `${say(item.label)} ✓` : say(item.label), on_select: () => session.updateSettings({ listSource: item.id }) }))} />
    <Control onclick={edit}>{say(t.edit, { n: custom.length })}</Control>
  {:else}<strong>{sourceLabel}</strong> <span class="muted">{say(t.customCount, { n: custom.length })}</span>{/if}
  <Control onclick={() => exportList('all')}>{say(t.exportAll, { n: answers.length })}</Control>
  {#if custom.length}<Control onclick={() => exportList('custom')}>{say(t.exportCustom, { n: custom.length })}</Control>{/if}
  {#if source === 'custom' && !custom.length}<span class="muted">{t.emptyCustom}</span>{/if}
</div>

<Overlay bind:open={editing} label={say(t.title, { noun: nounText })} wide>
  <h2>{say(t.title, { noun: nounText })}</h2>
  <p class="muted">{t.perLine} {songs ? t.songRule : t.wordRule} {say(t.upTo, { n: MAX_CUSTOM })}</p>
  <div class="draft"><TextBox bind:this={box} bind:value={draft} label={say(t.boxLabel, { noun: nounText })} placeholder={songs ? 'Fur Elise\nHappy Birthday' : 'banana\nhot dog'} rows={6} exitOnShiftEnter={false} exitOnClickOutside /></div>
  <p class="muted" role="status">{say(parsed.length === 1 ? t.entry : t.entries, { n: parsed.length })}{message ? ` · ${'big' in message ? t.tooBig : say(t.added, { file: message.file })}` : ''}</p>
  <input bind:this={file} type="file" accept=".txt,text/plain,.csv" hidden onchange={load} />
  <div class="row">
    <Control onclick={save}>{t.save}</Control>
    <Control onclick={() => file?.click()}>{t.addFile}</Control>
    <Control onclick={() => downloadList(parsed, `chaos-gallery-${noun}-custom`)}>{t.export}</Control>
    <Control onclick={() => { draft = ''; }}>{t.clear}</Control>
    <ExitButton label={t.cancel} on_close={() => editing = false} />
  </div>
</Overlay>

<style>
  .draft :global(textarea), .draft :global(.keyflow-textbox) { width: 100%; box-sizing: border-box; min-height: calc(var(--min-box) * 4); max-height: 45dvh; }
</style>
