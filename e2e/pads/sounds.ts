import type { Tone } from '../tone.ts';

/** Most popular first, so the first twelve are on the pads in this order. */
export const SOUNDS: ({ title: string } & Tone)[] = [
  { title: 'Low', seconds: 0.5, from: 400 },
  { title: 'High', seconds: 0.5, from: 800 },
  { title: 'Sweep', seconds: 2, from: 200, to: 1600 },
  { title: 'A name that is so long that it needs many lines', seconds: 0.5, from: 300 },
  { title: 'Long', seconds: 4, from: 500 },
  ...['Ant', 'Bee', 'Cat', 'Dog', 'Elk', 'Fox', 'Gnu', 'Hen', 'Ibis'].map((title, i) => ({ title, seconds: 0.5, from: 600 + i * 50 })),
];
/** Every set with at least one sound is shown. Drums has all twelve. */
export const PRESET_SOUNDS = ['drums-kick', 'drums-snare', 'drums-clap', 'drums-hi-hat', 'drums-open-hat', 'drums-high-tom', 'drums-low-tom', 'drums-crash', 'drums-rim', 'drums-cowbell', 'drums-shaker', 'drums-808', 'party-pop', 'arcade-coin', 'arcade-jump'];
