<script lang="ts">
  import { KeyboardKeyDisplay, bucket_hue, hue_color, say, type InteractionEvent } from '@legitminh/keyflow';
  import type { PianoNote } from '../notes';

  /** One key of the grid keyboard (from nha.code): pointer, touch and its keyboard key all play it. */
  let { note, pressed, disabled, mouseDown, onpress, onrelease, onactivate }: {
    note: PianoNote;
    pressed: boolean;
    disabled: boolean;
    mouseDown: boolean;
    onpress: (source: string, note: PianoNote) => void;
    onrelease: (source: string) => void;
    onactivate: () => void;
  } = $props();
  /** Each octave has its own color (its keys' text and border). */
  const color = $derived(hue_color(bucket_hue(12, 3, note.octave % 12) ?? 0, 'ink'));
  const pointerSource = (event: InteractionEvent) => `${event.pointer_type === 'touch' ? 'touch' : 'mouse'}:${note.id}`;
  const keyboardSource = (event: InteractionEvent) => `keyboard:${note.id}:${event.code ?? ''}`;

  function down(event: InteractionEvent) {
    if (event.source === 'pointer') onpress(pointerSource(event), note);
    else onpress(keyboardSource(event), note);
  }
  function up(event: InteractionEvent) {
    if (!event.cancelled) onactivate();
    // Touch contact exit handles lift, including multiple contacts on one key.
    if (event.source !== 'pointer') onrelease(keyboardSource(event));
    else if (event.pointer_type !== 'touch') onrelease(pointerSource(event));
  }
  function enter(event: InteractionEvent) {
    if (event.pointer_type === 'touch' || mouseDown) onpress(pointerSource(event), note);
  }
  function exit(event: InteractionEvent) { onrelease(pointerSource(event)); }
</script>

<div class="piano-cell" class:sounding={pressed} style:--octave-color={color} data-note={note.id} data-midi={note.midi}>
  <KeyboardKeyDisplay key={note.hex} label={say({ en: '{name}, octave {octave}, key {key}', vi: '{name}, quãng tám {octave}, phím {key}', zh: '{name}，第 {octave} 八度，按键 {key}', 'zh-Hant': '{name}，第 {octave} 八度，按鍵 {key}' }, { name: note.name, octave: note.octave, key: note.hex })}
    {pressed} {disabled} {color} on_pressed_down={down} on_pressed_up={up}
    on_cursor_enter={enter} on_cursor_exit={exit}
    onkey={(event) => { if (event.type === 'keydown') onactivate(); }}>
    <span aria-hidden="true">{note.hex}</span>
  </KeyboardKeyDisplay>
</div>
