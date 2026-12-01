// Plays decoded sounds at once and on top of each other, which audio elements
// cannot do on phones.
type Session = { type: string };
type Playing = { source: AudioBufferSourceNode; gain: GainNode; tap: Tap };
/** One sound as it was heard, on the player's clock. `end` is when it was cut off, or null. */
export type Tap = { buffer: AudioBuffer; at: number; end: number | null };

// Enough to drum fast, without slowing a phone down. The oldest one gives way.
const MOST = 32, FADE = 0.015;
const RATE = 32_000;

const session = () => (navigator as Navigator & { audioSession?: Session }).audioSession;

/** From memory, before any tap: decoding needs no permission to play. */
export async function decode(url: string): Promise<AudioBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return new OfflineAudioContext(2, 1, 44_100).decodeAudioData(await res.arrayBuffer());
}

/** Several sounds together would be louder than full volume. */
function mixer(context: BaseAudioContext): AudioNode {
  const limit = context.createDynamicsCompressor(), room = context.createGain();
  limit.threshold.value = -4; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.1;
  room.gain.value = 0.8;
  room.connect(limit).connect(context.destination);
  return room;
}
function start(context: BaseAudioContext, out: AudioNode, buffer: AudioBuffer, at: number) {
  const source = context.createBufferSource(), gain = context.createGain();
  source.buffer = buffer;
  source.connect(gain).connect(out);
  source.start(at);
  return { source, gain };
}
// A very short fade, so it does not click.
function cut({ source, gain }: { source: AudioBufferSourceNode; gain: GainNode }, at: number) {
  gain.gain.setValueAtTime(1, at);
  gain.gain.linearRampToValueAtTime(0, at + FADE);
  source.stop(at + FADE + 0.005);
}

/** The same taps again as one sound, through the same mixer, from the first tap to `seconds` later. */
export async function mix(taps: Tap[], from: number, seconds: number): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(2, Math.max(1, Math.ceil(seconds * RATE)), RATE), out = mixer(context);
  for (const t of taps) {
    const at = Math.max(0, t.at - from), stop = Math.min(t.end === null ? Infinity : t.end - from, seconds - FADE);
    const voice = start(context, out, t.buffer, at);
    // A tap in the very last moment has nothing left to play.
    if (stop <= at) voice.source.disconnect();
    else if (stop < at + t.buffer.duration) cut(voice, stop);
  }
  const done = await context.startRendering();
  // The limiter delays the sound a little, so the end is faded here too.
  const fade = Math.min(done.length, Math.round(FADE * RATE));
  for (let c = 0; c < done.numberOfChannels; c++) {
    const data = done.getChannelData(c);
    for (let i = 0; i < fade; i++) data[data.length - 1 - i] *= i / fade;
  }
  return done;
}

export class PadPlayer {
  private context: AudioContext | null = null;
  private out: AudioNode | null = null;
  private playing = new Map<number, Playing>();

  /** Phones allow sound only from a tap, some only when the finger lifts. So this is called for both. */
  wake() {
    if (!this.context) {
      // Otherwise the iPhone's silent switch mutes it.
      const s = session();
      if (s) try { s.type = 'playback'; } catch {}
      this.context = new AudioContext({ latencyHint: 'interactive' });
      this.out = mixer(this.context);
    }
    // Also after a call or another app took the sound away.
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }
  /** Stands still while the sound is off, so it matches what was heard. */
  now() { return this.context?.currentTime ?? 0; }
  /** Every tap is a sound of its own. `onEnd` is also called when it has to give way. */
  play(id: number, buffer: AudioBuffer, onEnd: () => void): Tap {
    this.wake();
    if (this.playing.size >= MOST) this.stop(this.playing.keys().next().value!);
    const at = this.now(), tap: Tap = { buffer, at, end: null };
    const voice = start(this.context!, this.out!, buffer, at);
    voice.source.onended = () => { voice.gain.disconnect(); this.playing.delete(id); onEnd(); };
    this.playing.set(id, { ...voice, tap });
    return tap;
  }
  private stop(id: number) {
    const p = this.playing.get(id);
    if (!p) return;
    this.playing.delete(id);
    p.tap.end = this.now();
    cut(p, p.tap.end);
  }
  stopAll() { for (const id of [...this.playing.keys()]) this.stop(id); }
  close() {
    this.stopAll();
    this.context?.close().catch(() => {});
    this.context = this.out = null;
    const s = session();
    if (s) try { s.type = 'auto'; } catch {}
  }
}
