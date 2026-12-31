<script lang="ts">
  import { LineTextBox, localized } from '@legitminh/keyflow';
  import { Control } from 'visual.editor/keyflow';
  import Avatar from './Avatar.svelte';
  import { profile, saveProfile, avatarFromFile } from '../profile.svelte';
  import { session } from '../game/session.svelte';
  import { syncProfile } from '../account.svelte';

  /** The player's name and avatar. Changes save in this browser, reach the lobby at once, and sync to the account. */
  let picker = $state<HTMLInputElement>(), error = $state(false);
  const t = $derived(localized({
    en: { profile: 'profile', name: 'name', username: 'username', anonymous: 'anonymous', change: 'change avatar', upload: 'upload avatar', remove: 'remove avatar', unreadable: 'that file is not an image this browser can read.', image: 'avatar image' },
    vi: { profile: 'hồ sơ', name: 'tên', username: 'tên người dùng', anonymous: 'vô danh', change: 'đổi ảnh đại diện', upload: 'tải ảnh đại diện', remove: 'gỡ ảnh đại diện', unreadable: 'trình duyệt này không đọc được tệp đó như một hình ảnh.', image: 'ảnh đại diện' },
    zh: { profile: '资料', name: '名字', username: '用户名', anonymous: '匿名', change: '更换头像', upload: '上传头像', remove: '移除头像', unreadable: '此浏览器无法读取这个文件中的图像。', image: '头像图片' },
    'zh-Hant': { profile: '資料', name: '名字', username: '使用者名稱', anonymous: '匿名', change: '更換頭像', upload: '上傳頭像', remove: '移除頭像', unreadable: '此瀏覽器無法讀取這個檔案中的圖像。', image: '頭像圖片' }
  }));

  function changed() { saveProfile(); session.updateProfile(); syncProfile(); }
  async function pick(file: File) {
    error = false;
    try { profile.avatar = await avatarFromFile(file); changed(); } catch { error = true; }
  }
</script>

<section class="card profile" aria-label={t.profile}>
  <Avatar id={profile.name || 'you'} name={profile.name || '?'} src={profile.avatar} size={2} />
  <div class="stack">
    <span class="pair"><span class="stream-label">{t.name}</span>
      <LineTextBox bind:value={profile.name} label={t.username} placeholder={t.anonymous} maxlength={24} oninput={changed} onexit={changed} />
    </span>
    <div class="row">
      <Control onclick={() => picker?.click()}>{profile.avatar ? t.change : t.upload}</Control>
      {#if profile.avatar}<Control onclick={() => { profile.avatar = undefined; changed(); }}>{t.remove}</Control>{/if}
    </div>
    {#if error}<p class="notice" role="alert">{t.unreadable}</p>{/if}
  </div>
</section>
<input class="visually-hidden" type="file" accept="image/*" tabindex="-1" aria-label={t.image} bind:this={picker}
  onchange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void pick(file); }} />

<style>
  .profile { display: flex; flex-wrap: wrap; gap: calc(var(--min-box) / 3); align-items: center; margin: calc(var(--min-box) / 2) 0; }
</style>
