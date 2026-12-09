<script lang="ts">
  import { playerHue } from '../profile.svelte';
  let { id, name, src, size = 1 }: { id: string; name: string; src?: string; size?: number } = $props();
</script>

<span class="avatar" style:--size={size} style:--hue={playerHue(id)} aria-hidden="true">
  {#if src}<img {src} alt="" />{:else}{name.trim().charAt(0).toUpperCase() || '?'}{/if}
</span>

<style>
  .avatar { display: inline-grid; place-items: center; flex: none; width: calc(var(--min-box) * var(--size)); height: calc(var(--min-box) * var(--size));
    border-radius: 50%; overflow: hidden; font-weight: 700; font-size: calc(var(--min-box) * var(--size) * .45);
    background: hsl(var(--hue) 70% 60%); color: #111; }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
