<script lang="ts">
  import { NumberBox, SubKeyframe, parse_number } from '@legitminh/keyflow';
  import Control from '../../sketch/Control.svelte';
  import { instruments, instrumentById } from '../audio/instruments';
  import { parseOctaveRange } from '../notes';
  import { keyboard, setKeyboard, DEFAULT_KEYBOARD, KEY_SIZE, KEY_BORDER_MAX, MARGIN_MAX, SIDES } from '../keyboard.svelte';

  /** The keyboard's settings on the artist's top bar, as in nha.code's keyboard pane. Saved in this browser. */
  let { open = $bindable(false), oninstrument }: { open?: boolean; oninstrument: (id: string) => void } = $props();
  let lower = $state(2), upper = $state(6), rangeError = $state('');
  const instrument = $derived(instrumentById(keyboard.instrument));
  const choices = $derived(instruments.map((option) => ({ id: option.id, label: option.id === keyboard.instrument ? `${option.name} ✓` : option.name, on_select: () => oninstrument(option.id) })));

  function syncRange() {
    try { const octaves = parseOctaveRange(keyboard.range); [lower, upper] = [octaves[0] ?? 0, (octaves.at(-1) ?? 7) + 1]; } catch { /* keep */ }
    rangeError = '';
  }
  /** The octave range [first, last): applied when both ends make a range. */
  function applyRange() {
    try {
      const value = `[${lower},${upper})`;
      parseOctaveRange(value);
      if (value !== keyboard.range) setKeyboard({ range: value });
      rangeError = '';
    } catch { rangeError = 'the first octave must come before the last (0 to 8).'; }
  }
</script>

<SubKeyframe label="keyboard" class="keyboard-menu" bind:open onopen={syncRange}>
  {#snippet children()}
    <div class="keyboard-settings">
      <SubKeyframe label={`instrument: ${instrument.name}`} items={choices} />
      <div class="row"><span>octaves from</span>
        <NumberBox label="first octave" value={lower} min={0} max={8} step={1} width="3ch" onchange={(value) => { lower = value; applyRange(); }} />
        <span>to before</span>
        <NumberBox label="last octave (excluded)" value={upper} min={1} max={9} step={1} width="3ch" onchange={(value) => { upper = value; applyRange(); }} />
      </div>
      {#if rangeError}<p class="notice" role="alert">{rangeError}</p>{/if}
      <div class="row"><Control onclick={() => setKeyboard({ transposed: !keyboard.transposed })} aria-pressed={keyboard.transposed}>transpose: {keyboard.transposed ? 'on' : 'off'}</Control>
        <span class="muted">{keyboard.transposed ? 'a row per octave' : 'a column per octave'}</span></div>
      <div class="row"><span>box size</span>
        <NumberBox label="box size" value={keyboard.keySize} min={KEY_SIZE.min} max={KEY_SIZE.max} step={KEY_SIZE.step} width="5ch" format={(value) => `× ${value.toFixed(1)}`} parse={(text) => parse_number(text.replace(/^\s*[×x*]\s*/i, ''))}
          onchange={(value) => setKeyboard({ keySize: Math.round(value * 10) / 10 })} />
        <span class="muted">key label size; keys fill the space inside the margins</span>
      </div>
      <div class="row"><span>key border</span>
        <NumberBox label="key border" value={keyboard.keyBorder} min={0} max={KEY_BORDER_MAX} step={0.01} width="5ch" onchange={(value) => setKeyboard({ keyBorder: Math.round(value * 100) / 100 })} />
      </div>
      <SubKeyframe label="margins">
        {#snippet children()}
          {#each SIDES as side (side)}
            <div class="row"><span class="side">{side}</span>
              <NumberBox label={`${side} margin`} value={keyboard.margins[side]} min={0} max={MARGIN_MAX} step={0.25} width="5ch"
                onchange={(value) => setKeyboard({ margins: { ...keyboard.margins, [side]: Math.round(value * 100) / 100 } })} />
            </div>
          {/each}
        {/snippet}
      </SubKeyframe>
      <div class="row"><Control onclick={() => { const { volume, instrument: kept } = keyboard; setKeyboard({ ...structuredClone(DEFAULT_KEYBOARD), volume, instrument: kept }); syncRange(); }}>reset keyboard</Control></div>
    </div>
  {/snippet}
</SubKeyframe>

<style>
  .keyboard-settings { display: flex; flex-direction: column; gap: calc(var(--min-box) / 6); }
  .side { min-width: 7ch; }
</style>
