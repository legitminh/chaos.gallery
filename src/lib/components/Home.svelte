<script lang="ts">
  import { localized } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import Profile from './Profile.svelte';
  import Account from './Account.svelte';
  import { accountsEnabled } from '../account.svelte';

  let { go }: { go: (hash: string) => void } = $props();
  const t = $derived(localized({
    en: { tagline: 'write a prompt, sketch the one you get, describe the sketch you get, pass it on. watch it fall apart.', play: 'play', settings: 'settings' },
    vi: { tagline: 'viết một đề bài, vẽ đề bài bạn nhận được, tả bức vẽ bạn nhận được, rồi chuyền tiếp. xem mọi thứ rối tung lên.', play: 'chơi', settings: 'cài đặt' },
    zh: { tagline: '写一个题目，画出你拿到的题目，描述你拿到的画，再传下去。看着它一路走样。', play: '开始玩', settings: '设置' },
    'zh-Hant': { tagline: '寫一個題目，畫出你拿到的題目，描述你拿到的畫，再傳下去。看著它一路走樣。', play: '開始玩', settings: '設定' }
  }));
</script>

<div class="page home">
  <h1 class="title"><span>chaos</span> <span>gallery</span></h1>
  <p class="muted">{t.tagline}</p>

  <Profile />
  {#if accountsEnabled}<Account />{/if}

  <div class="row menu">
    <Control onclick={() => go('#lobby')}>{t.play}</Control>
    <Control onclick={() => go('#settings')}>{t.settings}</Control>
  </div>
</div>

<style>
  .title { font-size: calc(var(--min-box) * 1.6) !important; letter-spacing: -.02em; margin-top: var(--min-box) !important; }
  .title span:first-child { color: var(--accent-2); display: inline-block; transform: rotate(-4deg); }
  .title span:last-child { display: inline-block; transform: rotate(2deg); }
</style>
