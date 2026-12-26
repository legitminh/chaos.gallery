<script lang="ts">
  import { ExitButton } from '@legitminh/keyflow';
  import SettingsPanel from './SettingsPanel.svelte';

  let { back }: { back: () => void } = $props();
</script>

<div class="page">
  <div class="toolbar"><ExitButton on_close={back} /><h1>settings</h1></div>
  <SettingsPanel />
</div>
