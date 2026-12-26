<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { KeyboardDisplay, interaction, say, type InteractionEvent } from '@legitminh/keyflow';
  import PianoKey from './PianoKey.svelte';
  import { NOTE_NAMES, noteAt, parseOctaveRange, type PianoNote } from '../notes';
  import { keyboard } from '../keyboard.svelte';

  /**
   * The grid keyboard from nha.code: one column per octave and one row per note (or transposed), keys
   * numbered 0–b. Reports each press and release with a source id, so one key can be held twice.
   */
  let { disabled = false, onpress, onrelease, onactivate }: {
    disabled?: boolean;
    onpress: (source: string, note: PianoNote) => void;
    onrelease: (source: string) => void;
    onactivate: () => void;
  } = $props();

  let held = $state(new Map<string, PianoNote>());
  let mouseDown = $state(false);
  const octaves = $derived.by(() => { try { return parseOctaveRange(keyboard.range); } catch { return [2, 3, 4, 5]; } });
  const noteRows = $derived(NOTE_NAMES.map((_, row) => octaves.map((octave) => noteAt(octave, row))));
  const displayRows = $derived(keyboard.transposed ? octaves.map((_, index) => noteRows.map((row) => row[index])) : noteRows);
  const sounding = $derived(new Set([...held.values()].map((note) => note.id)));

  function press(source: string, note: PianoNote) {
    if (disabled || held.has(source)) return;
    held = new Map(held).set(source, note);
    onpress(source, note);
  }
  function release(source: string) {
    if (!held.has(source)) return;
    const next = new Map(held); next.delete(source); held = next;
    onrelease(source);
  }
  function releaseMouse() { for (const source of held.keys()) if (source.startsWith('mouse:')) release(source); }
  /** Let go of every key (the settings opened, the view changed, the turn ended). */
  export function releaseAll() { for (const source of [...held.keys()]) release(source); mouseDown = false; }
  $effect(() => { if (disabled) untrack(releaseAll); });
  $effect(() => { void keyboard.range; void keyboard.transposed; untrack(releaseAll); });
  onDestroy(releaseAll);

  function pointerDown(event: InteractionEvent) { if (event.source === 'pointer' && event.pointer_type !== 'touch') mouseDown = true; }
  function pointerUp(event: InteractionEvent) {
    if (!event.cancelled) onactivate();
    if (event.source === 'pointer' && event.pointer_type !== 'touch') { mouseDown = false; releaseMouse(); }
  }
</script>

<section class="keyboard-view" aria-label={say({ en: 'keyboard', vi: 'bàn phím', zh: '键盘', 'zh-Hant': '鍵盤' })}
  use:interaction={{ on_pressed_down: pointerDown, on_pressed_up: pointerUp, on_cursor_exit: (event) => { if (event.pointer_type !== 'touch') releaseMouse(); } }}
  style:padding={(['top', 'right', 'bottom', 'left'] as const).map((side) => `calc(var(--min-box) * ${keyboard.margins[side]})`).join(' ')}
  style:--key-border={keyboard.keyBorder} style:--key-size={`calc(var(--min-box) * ${keyboard.keySize})`}
  style:--rows={keyboard.transposed ? octaves.length : 12} style:--columns={keyboard.transposed ? 12 : octaves.length}>
  <KeyboardDisplay class="piano-matrix">
    {#each displayRows as row, index (index)}
      <div class="piano-row">
        {#each row as note (note.id)}
          <PianoKey {note} pressed={sounding.has(note.id)} {mouseDown} {disabled} onpress={press} onrelease={release} {onactivate} />
        {/each}
      </div>
    {/each}
  </KeyboardDisplay>
</section>

<style>
  .keyboard-view { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; container-type: size; touch-action: none; }
  .keyboard-view :global(.piano-matrix.keyflow-keyboard) {
    flex: 1; min-height: 0; display: grid; grid-template-rows: repeat(var(--rows), minmax(0, 1fr)); gap: .3rem;
    --keyboard-key-height: 0;
    --min-box: min(var(--key-size),
      calc((100cqw - 1rem - (var(--columns) - 1) * .3rem) / var(--columns) - 2px),
      calc((100cqh - 1rem - (var(--rows) - 1) * .3rem) / var(--rows) - 2px));
    --keyboard-font-size: var(--min-box);
    --keyboard-pressed-color: var(--background);
  }
  .keyboard-view :global(.piano-row) { display: grid; grid-template-columns: repeat(var(--columns), minmax(0, 1fr)); gap: var(--keyboard-gap, .3rem); min-height: 0; }
  .keyboard-view :global(.piano-cell) { min-width: 0; min-height: 0; }
  .keyboard-view :global(.piano-cell .keyflow-key) {
    border-color: var(--octave-color, var(--key-color));
    border-width: calc(var(--key-size) * var(--key-border, .04));
    box-sizing: border-box; width: 100%; height: 100%;
    display: flex; align-items: center; justify-content: center;
    padding: 0; text-align: center; line-height: 1; font-size: var(--min-box);
    touch-action: none; user-select: none; -webkit-user-select: none;
  }
</style>
