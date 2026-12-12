import { asset } from '$app/paths';
import { SampledInstrument } from './sampled-instrument';
import type { InstrumentDefinition } from './types';

/** A bank of recordings under static/audio (from nha.code), one file per sampled pitch, named by MIDI number. */
interface Bank { id: string; name: string; folder: string; first: number; step: number; count: number; sustain?: boolean }

const BANKS: Bank[] = [
  { id: 'grand-piano', name: 'grand piano', folder: 'piano', first: 21, step: 1, count: 88 },
  { id: 'violin', name: 'violin', folder: 'violin', first: 21, step: 3, count: 30, sustain: true },
  { id: 'cello', name: 'cello', folder: 'cello', first: 21, step: 3, count: 30, sustain: true },
  { id: 'flute', name: 'flute', folder: 'flute', first: 21, step: 3, count: 30, sustain: true }
];

export const instruments: readonly InstrumentDefinition[] = BANKS.map((bank) => ({
  id: bank.id,
  name: bank.name,
  // Pitches between samples are shifted from the nearest.
  create: () => new SampledInstrument(bank.id, bank.name,
    Array.from({ length: bank.count }, (_, i) => bank.first + i * bank.step).map((midi) => ({ midi, url: asset(`audio/${bank.folder}/${midi}.mp3` as Parameters<typeof asset>[0]) })),
    { sustain: bank.sustain })
}));

export const instrumentById = (id: string | undefined) => instruments.find((item) => item.id === id) ?? instruments[0];
