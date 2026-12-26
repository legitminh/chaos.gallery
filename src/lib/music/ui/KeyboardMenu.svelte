<script lang="ts">
  import { NumberBox, SubKeyframe, localized, parse_number, say } from '@legitminh/keyflow';
  import Control from '../../sketch/Control.svelte';
  import { instruments, instrumentById } from '../audio/instruments';
  import { parseOctaveRange } from '../notes';
  import { keyboard, setKeyboard, DEFAULT_KEYBOARD, KEY_SIZE, KEY_BORDER_MAX, MARGIN_MAX, SIDES } from '../keyboard.svelte';

  /** The keyboard's settings on the artist's top bar, as in nha.code's keyboard pane. Saved in this browser. */
  let { open = $bindable(false), oninstrument }: { open?: boolean; oninstrument: (id: string) => void } = $props();
  let lower = $state(2), upper = $state(6), rangeError = $state(false);
  const t = $derived(localized({
    en: { keyboard: 'keyboard', instrument: 'instrument: {name}', from: 'octaves from', first: 'first octave', toBefore: 'to before', last: 'last octave (excluded)', rangeError: 'the first octave must come before the last (0 to 8).',
      transpose: 'transpose', on: 'on', off: 'off', rowPer: 'a row per octave', columnPer: 'a column per octave', boxSize: 'box size', boxAbout: 'key label size; keys fill the space inside the margins', border: 'key border',
      margins: 'margins', sides: { top: 'top', right: 'right', bottom: 'bottom', left: 'left' } as Record<string, string>, margin: '{side} margin', reset: 'reset keyboard' },
    vi: { keyboard: 'bàn phím', instrument: 'nhạc cụ: {name}', from: 'quãng tám từ', first: 'quãng tám đầu', toBefore: 'đến trước', last: 'quãng tám cuối (không tính)', rangeError: 'quãng tám đầu phải đứng trước quãng tám cuối (0 đến 8).',
      transpose: 'xoay bàn phím', on: 'bật', off: 'tắt', rowPer: 'mỗi hàng một quãng tám', columnPer: 'mỗi cột một quãng tám', boxSize: 'cỡ ô', boxAbout: 'cỡ nhãn phím; phím lấp đầy chỗ trống bên trong lề', border: 'viền phím',
      margins: 'lề', sides: { top: 'trên', right: 'phải', bottom: 'dưới', left: 'trái' } as Record<string, string>, margin: 'lề {side}', reset: 'đặt lại bàn phím' },
    zh: { keyboard: '键盘', instrument: '乐器：{name}', from: '八度从', first: '第一个八度', toBefore: '到（不含）', last: '最后一个八度（不含）', rangeError: '第一个八度必须在最后一个之前（0 到 8）。',
      transpose: '转置', on: '开', off: '关', rowPer: '每行一个八度', columnPer: '每列一个八度', boxSize: '格子大小', boxAbout: '按键标签大小；按键填满边距以内的空间', border: '按键边框',
      margins: '边距', sides: { top: '上', right: '右', bottom: '下', left: '左' } as Record<string, string>, margin: '{side}边距', reset: '重置键盘' },
    'zh-Hant': { keyboard: '鍵盤', instrument: '樂器：{name}', from: '八度從', first: '第一個八度', toBefore: '到（不含）', last: '最後一個八度（不含）', rangeError: '第一個八度必須在最後一個之前（0 到 8）。',
      transpose: '轉置', on: '開', off: '關', rowPer: '每列一個八度', columnPer: '每欄一個八度', boxSize: '格子大小', boxAbout: '按鍵標籤大小；按鍵填滿邊距以內的空間', border: '按鍵邊框',
      margins: '邊距', sides: { top: '上', right: '右', bottom: '下', left: '左' } as Record<string, string>, margin: '{side}邊距', reset: '重設鍵盤' }
  }));
  const instrument = $derived(instrumentById(keyboard.instrument));
  const choices = $derived(instruments.map((option) => ({ id: option.id, label: option.id === keyboard.instrument ? `${option.name} ✓` : option.name, on_select: () => oninstrument(option.id) })));

  function syncRange() {
    try { const octaves = parseOctaveRange(keyboard.range); [lower, upper] = [octaves[0] ?? 0, (octaves.at(-1) ?? 7) + 1]; } catch { /* keep */ }
    rangeError = false;
  }
  /** The octave range [first, last): applied when both ends make a range. */
  function applyRange() {
    try {
      const value = `[${lower},${upper})`;
      parseOctaveRange(value);
      if (value !== keyboard.range) setKeyboard({ range: value });
      rangeError = false;
    } catch { rangeError = true; }
  }
</script>

<SubKeyframe label={t.keyboard} class="keyboard-menu" bind:open onopen={syncRange}>
  {#snippet children()}
    <div class="keyboard-settings">
      <SubKeyframe label={say(t.instrument, { name: instrument.name })} items={choices} />
      <div class="row"><span>{t.from}</span>
        <NumberBox label={t.first} value={lower} min={0} max={8} step={1} width="3ch" onchange={(value) => { lower = value; applyRange(); }} />
        <span>{t.toBefore}</span>
        <NumberBox label={t.last} value={upper} min={1} max={9} step={1} width="3ch" onchange={(value) => { upper = value; applyRange(); }} />
      </div>
      {#if rangeError}<p class="notice" role="alert">{t.rangeError}</p>{/if}
      <div class="row"><Control onclick={() => setKeyboard({ transposed: !keyboard.transposed })} aria-pressed={keyboard.transposed}>{t.transpose}: {keyboard.transposed ? t.on : t.off}</Control>
        <span class="muted">{keyboard.transposed ? t.rowPer : t.columnPer}</span></div>
      <div class="row"><span>{t.boxSize}</span>
        <NumberBox label={t.boxSize} value={keyboard.keySize} min={KEY_SIZE.min} max={KEY_SIZE.max} step={KEY_SIZE.step} width="5ch" format={(value) => `× ${value.toFixed(1)}`} parse={(text) => parse_number(text.replace(/^\s*[×x*]\s*/i, ''))}
          onchange={(value) => setKeyboard({ keySize: Math.round(value * 10) / 10 })} />
        <span class="muted">{t.boxAbout}</span>
      </div>
      <div class="row"><span>{t.border}</span>
        <NumberBox label={t.border} value={keyboard.keyBorder} min={0} max={KEY_BORDER_MAX} step={0.01} width="5ch" onchange={(value) => setKeyboard({ keyBorder: Math.round(value * 100) / 100 })} />
      </div>
      <SubKeyframe label={t.margins}>
        {#snippet children()}
          {#each SIDES as side (side)}
            <div class="row"><span class="side">{t.sides[side] ?? side}</span>
              <NumberBox label={say(t.margin, { side: t.sides[side] ?? side })} value={keyboard.margins[side]} min={0} max={MARGIN_MAX} step={0.25} width="5ch"
                onchange={(value) => setKeyboard({ margins: { ...keyboard.margins, [side]: Math.round(value * 100) / 100 } })} />
            </div>
          {/each}
        {/snippet}
      </SubKeyframe>
      <div class="row"><Control onclick={() => { const { volume, instrument: kept } = keyboard; setKeyboard({ ...structuredClone(DEFAULT_KEYBOARD), volume, instrument: kept }); syncRange(); }}>{t.reset}</Control></div>
    </div>
  {/snippet}
</SubKeyframe>

<style>
  .keyboard-settings { display: flex; flex-direction: column; gap: calc(var(--min-box) / 6); }
  .side { min-width: 7ch; }
</style>
