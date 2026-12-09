<script lang="ts">
  import type { Snippet } from 'svelte';
  import '@legitminh/keyflow/styles.css';
  import '../app.css';
  let { children }: { children: Snippet } = $props();
</script>

{@render children()}
