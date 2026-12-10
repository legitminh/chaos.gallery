<script lang="ts">
  /** A brush slot on the toolbar: a circle filled with the slot's color, outlined in the text color so white and dark inks both show. */
  let { color }: { color: string } = $props();
</script>

<!-- Decorative: the button carries the accessible name and tooltip. -->
<svg class="slot-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill={color} stroke="currentColor" stroke-width="2" /></svg>

<style>
  .slot-icon { display: inline-block; width: 1.15em; height: 1.15em; vertical-align: -.2em; flex: none; }
</style>
