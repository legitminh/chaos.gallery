<script lang="ts">
  import { LineTextBox, localized, say } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import { account, sendEmailCode, signInWithGoogle, signOut, verifyEmailCode } from '../account.svelte';
  import { session } from '../game/session.svelte';

  let step = $state<'choose' | 'email' | 'code'>('choose'), email = $state(''), code = $state(''), busy = $state(false);
  const validEmail = $derived(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));

  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    busy = true;
    try { await action(); } finally { busy = false; }
  }
  const send = () => run(async () => { if (validEmail && await sendEmailCode(email)) { code = ''; step = 'code'; } });
  const verify = () => run(async () => { if (code.trim() && await verifyEmailCode(email, code)) step = 'choose'; });
  /** In a lobby, Google sign-in leaves the page, so it comes back to the same lobby code. */
  const lobby = $derived(session.status === 'joined' ? session.shared?.code : undefined);
  const reset = () => { step = 'choose'; code = ''; account.error = ''; };
  const others = $derived((session.shared?.players.length ?? 0) > 1);
  const t = $derived(localized({
    en: { account: 'account', checking: 'checking sign-in…', signedIn: 'signed in', signedInAs: 'signed in as {email}', signOut: 'sign out',
      saved: 'your name, avatar and preferences are saved to your account. signing out clears them from this browser.',
      why: 'sign in to keep your name, avatar and preferences on every device. you can play without it.',
      rejoin: 'google reloads the page and rejoins lobby {code}.', handOver: 'google reloads the page and rejoins lobby {code} (another player takes over as host).',
      closes: 'google reloads the page and rejoins lobby {code}, but you are alone, so the lobby closes.', stays: 'email keeps you here.',
      google: 'sign in with google', email: 'sign in with email', emailLabel: 'email', send: 'send code', sending: 'sending…', cancel: 'cancel',
      sent: 'we emailed a code to {email}. enter it here.', code: 'code', codeLabel: 'sign-in code', signIn: 'sign in', checkingCode: 'checking…', resend: 'resend', another: 'use another email' },
    vi: { account: 'tài khoản', checking: 'đang kiểm tra đăng nhập…', signedIn: 'đã đăng nhập', signedInAs: 'đã đăng nhập bằng {email}', signOut: 'đăng xuất',
      saved: 'tên, ảnh đại diện và tùy chọn của bạn được lưu vào tài khoản. đăng xuất sẽ xóa chúng khỏi trình duyệt này.',
      why: 'đăng nhập để giữ tên, ảnh đại diện và tùy chọn trên mọi thiết bị. bạn vẫn chơi được mà không cần đăng nhập.',
      rejoin: 'google tải lại trang rồi vào lại phòng {code}.', handOver: 'google tải lại trang rồi vào lại phòng {code} (một người chơi khác làm chủ phòng).',
      closes: 'google tải lại trang rồi vào lại phòng {code}, nhưng bạn đang ở một mình nên phòng sẽ đóng.', stays: 'đăng nhập bằng email giữ bạn ở lại đây.',
      google: 'đăng nhập bằng google', email: 'đăng nhập bằng email', emailLabel: 'email', send: 'gửi mã', sending: 'đang gửi…', cancel: 'hủy',
      sent: 'chúng tôi đã gửi mã đến {email}. nhập mã vào đây.', code: 'mã', codeLabel: 'mã đăng nhập', signIn: 'đăng nhập', checkingCode: 'đang kiểm tra…', resend: 'gửi lại', another: 'dùng email khác' },
    zh: { account: '账户', checking: '正在检查登录…', signedIn: '已登录', signedInAs: '已用 {email} 登录', signOut: '退出登录',
      saved: '你的名字、头像和偏好设置已保存到账户。退出登录会从此浏览器中清除它们。',
      why: '登录后，你的名字、头像和偏好设置会在所有设备上保留。不登录也可以玩。',
      rejoin: 'google 会重新加载页面，并重新加入房间 {code}。', handOver: 'google 会重新加载页面，并重新加入房间 {code}（由另一位玩家接任房主）。',
      closes: 'google 会重新加载页面，并重新加入房间 {code}，但房间里只有你，所以房间会关闭。', stays: '用邮箱登录会留在这里。',
      google: '用 google 登录', email: '用邮箱登录', emailLabel: '邮箱', send: '发送验证码', sending: '正在发送…', cancel: '取消',
      sent: '我们已将验证码发送到 {email}，请在这里输入。', code: '验证码', codeLabel: '登录验证码', signIn: '登录', checkingCode: '正在验证…', resend: '重新发送', another: '使用其他邮箱' },
    'zh-Hant': { account: '帳戶', checking: '正在檢查登入…', signedIn: '已登入', signedInAs: '已用 {email} 登入', signOut: '登出',
      saved: '你的名字、頭像和偏好設定已儲存到帳戶。登出會從此瀏覽器中清除它們。',
      why: '登入後，你的名字、頭像和偏好設定會在所有裝置上保留。不登入也可以玩。',
      rejoin: 'google 會重新載入頁面，並重新加入房間 {code}。', handOver: 'google 會重新載入頁面，並重新加入房間 {code}（由另一位玩家接任房主）。',
      closes: 'google 會重新載入頁面，並重新加入房間 {code}，但房間裡只有你，所以房間會關閉。', stays: '用電子郵件登入會留在這裡。',
      google: '用 google 登入', email: '用電子郵件登入', emailLabel: '電子郵件', send: '傳送驗證碼', sending: '正在傳送…', cancel: '取消',
      sent: '我們已將驗證碼傳送到 {email}，請在這裡輸入。', code: '驗證碼', codeLabel: '登入驗證碼', signIn: '登入', checkingCode: '正在驗證…', resend: '重新傳送', another: '使用其他電子郵件' }
  }));
</script>

<section class="card account" aria-label={t.account}>
  {#if !account.ready}
    <p class="muted">{t.checking}</p>
  {:else if account.id}
    <div class="row">
      <span>{account.email ? say(t.signedInAs, { email: account.email }) : t.signedIn}</span>
      <Control onclick={() => run(signOut)} disabled={busy}>{t.signOut}</Control>
    </div>
    <p class="muted">{t.saved}</p>
  {:else if step === 'choose'}
    <p class="muted">{t.why}</p>
    {#if lobby}<p class="muted">{say(!session.isHost ? t.rejoin : others ? t.handOver : t.closes, { code: lobby })} {t.stays}</p>{/if}
    <div class="row">
      <Control onclick={() => run(() => signInWithGoogle(lobby))} disabled={busy}>{t.google}</Control>
      <Control onclick={() => { account.error = ''; step = 'email'; }} disabled={busy}>{t.email}</Control>
    </div>
  {:else if step === 'email'}
    <div class="row">
      <span class="pair"><span class="stream-label">{t.emailLabel}</span>
        <LineTextBox bind:value={email} label={t.emailLabel} placeholder="you@example.com" maxlength={254} inputmode="email" autocomplete="email" onexit={(_, reason) => { if (reason !== 'outside' && validEmail) void send(); }} />
      </span>
      <Control onclick={send} disabled={busy || !validEmail}>{busy ? t.sending : t.send}</Control>
      <Control onclick={reset} disabled={busy}>{t.cancel}</Control>
    </div>
  {:else}
    <p class="muted">{say(t.sent, { email: email.trim() })}</p>
    <div class="row">
      <span class="pair"><span class="stream-label">{t.code}</span>
        <LineTextBox bind:value={code} label={t.codeLabel} placeholder="123456" maxlength={12} inputmode="numeric" autocomplete="one-time-code" onexit={(_, reason) => { if (reason !== 'outside' && code.trim()) void verify(); }} />
      </span>
      <Control onclick={verify} disabled={busy || !code.trim()}>{busy ? t.checkingCode : t.signIn}</Control>
      <Control onclick={send} disabled={busy}>{t.resend}</Control>
      <Control onclick={reset} disabled={busy}>{t.another}</Control>
    </div>
  {/if}
  {#if account.error}<p class="notice" role="alert">{account.error}</p>{/if}
</section>

<style>
  .account { margin: calc(var(--min-box) / 2) 0; }
</style>
