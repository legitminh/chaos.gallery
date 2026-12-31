<script lang="ts">
  import { localized } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import { exportAnimation, exportGif, exportZip } from '../game/export';
  import { session } from '../game/session.svelte';
  import type { Entry } from '../game/types';

  let { entries }: { entries: Entry[] } = $props();
  let busy = $state(''), error = $state(false);
  const t = $derived(localized({
    en: { flipbook: 'export flipbook', makingFlipbook: 'making flipbook…', gif: 'export gif', makingGif: 'making gif…', zip: 'export zip', zipping: 'zipping…', failed: 'export failed.' },
    vi: { flipbook: 'xuất sách lật', makingFlipbook: 'đang làm sách lật…', gif: 'xuất gif', makingGif: 'đang làm gif…', zip: 'xuất zip', zipping: 'đang nén…', failed: 'xuất không thành công.' },
    zh: { flipbook: '导出翻页动画', makingFlipbook: '正在制作翻页动画…', gif: '导出 gif', makingGif: '正在制作 gif…', zip: '导出 zip', zipping: '正在压缩…', failed: '导出失败。' },
    'zh-Hant': { flipbook: '匯出翻頁動畫', makingFlipbook: '正在製作翻頁動畫…', gif: '匯出 gif', makingGif: '正在製作 gif…', zip: '匯出 zip', zipping: '正在壓縮…', failed: '匯出失敗。' }
  }));
  const animation = $derived(!!session.shared?.settings.animation);
  async function run(kind: 'gif' | 'zip' | 'animation') {
    busy = kind; error = false;
    try {
      if (kind === 'animation') await exportAnimation(entries, session.shared?.settings.frameMs ?? 250);
      else await (kind === 'gif' ? exportGif : exportZip)(entries, $state.snapshot(session.avatars));
    }
    catch (cause) { console.error(cause); error = true; }
    finally { busy = ''; }
  }
</script>

<span class="pair">
  {#if animation}<Control onclick={() => void run('animation')} disabled={!!busy}>{busy === 'animation' ? t.makingFlipbook : t.flipbook}</Control>{/if}
  <Control onclick={() => void run('gif')} disabled={!!busy}>{busy === 'gif' ? t.makingGif : t.gif}</Control>
  <Control onclick={() => void run('zip')} disabled={!!busy}>{busy === 'zip' ? t.zipping : t.zip}</Control>
  {#if error}<span class="notice" role="alert">{t.failed}</span>{/if}
</span>
