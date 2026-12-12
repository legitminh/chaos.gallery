/**
 * Guess the song: one audio engine for the whole visit (the browser lets it start once, in a gesture),
 * playing the artist's keys live, notes relayed from the artist, and replays of finished songs.
 */
import { AudioEngine } from './audio/engine';
import { instrumentById } from './audio/instruments';
import { keyboard } from './keyboard.svelte';
import type { NoteEvent } from '../game/types';

let engine: AudioEngine | undefined;
/** Whether sound is on (the browser may hold it until the player taps or types). */
export const audio = $state({ running: false, loading: false, failed: false });

function current() {
  if (!engine) { engine = new AudioEngine(instrumentById(keyboard.instrument)); engine.setVolume(keyboard.volume); }
  return engine;
}

function track(promise: Promise<void>) {
  audio.loading = true; audio.failed = false;
  promise.then(() => { audio.loading = false; audio.running = !!engine?.running; }, () => { audio.loading = false; audio.failed = true; });
  return promise;
}

/** Load the samples (no sound yet). */
export function prepareAudio(instrument = keyboard.instrument) {
  const target = current();
  if (target.instrumentId !== instrument) return track(target.selectInstrument(instrumentById(instrument)));
  return track(target.prepare());
}
/** Call inside a tap, click or key press: lets the browser start the sound. */
export function unlockAudio() {
  const target = current();
  return target.unlock().then(() => { audio.running = target.running; }, () => { audio.failed = true; });
}
export function setVolume(value: number) { current().setVolume(value); }
export function noteOn(id: string, midi: number) { current().noteOn(id, midi); }
export function noteOff(id: string) { engine?.noteOff(id); }
export function stopAll() { engine?.stopAll(); clearRemote(); stopReplay(); }

// ------------------------------------------------------------------ notes from the artist
/** Notes arrive with the artist's timing (`at`, ms); a small buffer keeps the rhythm through network jitter. */
const BUFFER_MS = 150;
/** A note never held longer than this (a lost note-off would ring forever on looped instruments). */
const MAX_HOLD_MS = 20_000;
let offset: number | undefined;
let remoteTurn = -1;
const pending = new Set<ReturnType<typeof setTimeout>>();
const safety = new Map<string, ReturnType<typeof setTimeout>>();

function later(run: () => void, delay: number) {
  const timer = setTimeout(() => { pending.delete(timer); run(); }, Math.max(0, delay));
  pending.add(timer);
}

function clearRemote() {
  for (const timer of pending) clearTimeout(timer);
  pending.clear();
  for (const timer of safety.values()) clearTimeout(timer);
  safety.clear();
  offset = undefined;
}

/** Play a note the artist pressed or released. */
export function playRemote(turn: number, event: NoteEvent) {
  const target = current();
  if (turn !== remoteTurn) { clearRemote(); target.stopAll(); remoteTurn = turn; }
  if (event.instrument && event.instrument !== target.instrumentId) void prepareAudio(event.instrument);
  const now = performance.now();
  // Resync when the stream starts, falls behind, or runs too far ahead.
  if (offset === undefined || offset + event.at < now || offset + event.at > now + BUFFER_MS * 8) offset = now + BUFFER_MS - event.at;
  const id = `remote:${event.id}`;
  later(() => {
    if (event.on) {
      target.noteOn(id, event.midi);
      clearTimeout(safety.get(id));
      safety.set(id, setTimeout(() => { safety.delete(id); target.noteOff(id); }, MAX_HOLD_MS));
    } else {
      clearTimeout(safety.get(id)); safety.delete(id);
      target.noteOff(id);
    }
  }, offset + event.at - now);
}

// ------------------------------------------------------------------ replays
export const replay = $state<{ key: string | undefined }>({ key: undefined });
let replayTimers: ReturnType<typeof setTimeout>[] = [];

export function stopReplay() {
  for (const timer of replayTimers) clearTimeout(timer);
  replayTimers = [];
  engine?.stopAll();
  replay.key = undefined;
}

/** Play a recorded song from its first note. `key` names it, so its button can show it playing. */
export function playRecording(key: string, notes: NoteEvent[]) {
  stopReplay();
  if (!notes.length) return;
  const target = current();
  void unlockAudio();
  const instrument = notes.find((note) => note.instrument)?.instrument;
  const ready = instrument && instrument !== target.instrumentId ? prepareAudio(instrument) : prepareAudio(target.instrumentId);
  replay.key = key;
  void ready.then(() => {
    if (replay.key !== key) return;
    const start = notes[0].at, lead = 100;
    for (const note of notes) {
      const id = `replay:${note.id}`;
      replayTimers.push(setTimeout(() => note.on ? target.noteOn(id, note.midi) : target.noteOff(id), note.at - start + lead));
    }
    const end = notes.at(-1)!.at - start + lead + 600;
    replayTimers.push(setTimeout(() => { if (replay.key === key) stopReplay(); }, end));
  }, () => { if (replay.key === key) replay.key = undefined; });
}
