<script lang="ts">
  import { ExitButton, say } from '@legitminh/keyflow';
  import SettingsPanel from './SettingsPanel.svelte';

  let { back }: { back: () => void } = $props();
</script>

<div class="page">
  <div class="toolbar"><ExitButton on_close={back} /><h1>{say({ en: 'settings', vi: 'cài đặt', zh: '设置', 'zh-Hant': '設定' })}</h1></div>
  <SettingsPanel />
</div>
