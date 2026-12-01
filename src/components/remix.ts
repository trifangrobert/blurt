import { echoed, reversed, SPEED, type Effect } from '@/lib/effects';

const made = new WeakMap<AudioBuffer, Map<Effect, AudioBuffer>>();

/** A copy of the sound with the effect in it, so it plays and records like any other. */
export function remixed(buffer: AudioBuffer, effect: Effect): AudioBuffer {
  if (effect === 'normal') return buffer;
  let copies = made.get(buffer);
  if (!copies) made.set(buffer, copies = new Map());
  let copy = copies.get(effect);
  if (!copy) {
    const { sampleRate: rate, numberOfChannels } = buffer;
    const channels = Array.from({ length: numberOfChannels }, (_, c) => {
      const data = buffer.getChannelData(c);
      return effect === 'reverse' ? reversed(data) : effect === 'echo' ? echoed(data, rate) : data;
    });
    // The same samples at another rate play faster or slower.
    copy = new AudioBuffer({ length: channels[0].length, numberOfChannels, sampleRate: Math.round(rate * (SPEED[effect] ?? 1)) });
    channels.forEach((data, c) => copy!.copyToChannel(data as Float32Array<ArrayBuffer>, c));
    copies.set(effect, copy);
  }
  return copy;
}
/** Forgets the copies that are not on a pad: all of them would be a lot of memory. */
export function keepOnly(buffer: AudioBuffer, effects: Effect[]) {
  const copies = made.get(buffer);
  if (copies) for (const e of [...copies.keys()]) if (!effects.includes(e)) copies.delete(e);
}
