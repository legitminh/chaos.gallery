<script lang="ts">
  import { ExitButton, localized } from '@legitminh/keyflow';
  import Overlay from './Overlay.svelte';
  import { Control } from 'visual.editor/keyflow';
  import { session } from '../game/session.svelte';
  let { open = $bindable(false), message, onconfirm }: { open?: boolean; message?: string; onconfirm: () => void } = $props();
  /** The host can end the game and keep the lobby, with everyone in it. */
  const host = $derived(session.isHost);
  const others = $derived((session.shared?.players.length ?? 1) > 1);
  const t = $derived(localized({
    en: { label: 'leave game', exit: 'exit game?', alone: 'return to the lobby, or exit the lobby.', together: 'return to the lobby with everyone, or exit the lobby and let the next player host.',
      back: 'return to lobby', exitLobby: 'exit lobby', cancel: 'cancel', leave: 'leave?', skipped: 'leave the game? your seat will be skipped from now on.', leaveButton: 'leave' },
    vi: { label: 'rời ván chơi', exit: 'thoát ván chơi?', alone: 'quay về phòng chờ, hoặc rời phòng.', together: 'quay về phòng chờ cùng mọi người, hoặc rời phòng và để người chơi tiếp theo làm chủ phòng.',
      back: 'về phòng chờ', exitLobby: 'rời phòng', cancel: 'hủy', leave: 'rời đi?', skipped: 'rời ván chơi? từ giờ lượt của bạn sẽ bị bỏ qua.', leaveButton: 'rời đi' },
    zh: { label: '离开游戏', exit: '退出游戏？', alone: '返回房间，或离开房间。', together: '和大家一起返回房间，或离开房间并让下一位玩家当房主。',
      back: '返回房间', exitLobby: '离开房间', cancel: '取消', leave: '要离开吗？', skipped: '离开游戏？从现在起会跳过你的位置。', leaveButton: '离开' },
    'zh-Hant': { label: '離開遊戲', exit: '退出遊戲？', alone: '返回房間，或離開房間。', together: '和大家一起返回房間，或離開房間並讓下一位玩家當房主。',
      back: '返回房間', exitLobby: '離開房間', cancel: '取消', leave: '要離開嗎？', skipped: '離開遊戲？從現在起會跳過你的位置。', leaveButton: '離開' }
  }));
</script>

<Overlay bind:open label={t.label}>
  {#if host}
    <h2>{t.exit}</h2>
    <p>{others ? t.together : t.alone}</p>
    <div class="row">
      <Control onclick={() => { open = false; session.backToLobby(); }}>{t.back}</Control>
      <Control onclick={() => { open = false; onconfirm(); }}>{t.exitLobby}</Control>
      <ExitButton label={t.cancel} on_close={() => open = false} />
    </div>
  {:else}
    <h2>{t.leave}</h2>
    <p>{message ?? t.skipped}</p>
    <div class="row">
      <Control onclick={() => { open = false; onconfirm(); }}>{t.leaveButton}</Control>
      <ExitButton label={t.cancel} on_close={() => open = false} />
    </div>
  {/if}
</Overlay>
