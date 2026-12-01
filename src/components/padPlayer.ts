// Plays decoded sounds at once and on top of each other, which audio elements
// cannot do on phones.
type Session = { type: string };
type Playing = { source: AudioBufferSourceNode; gain: GainNode };

// Enough to drum fast, without slowing a phone down. The oldest one gives way.
const MOST = 32;

const session = () => (navigator as Navigator & { audioSession?: Session }).audioSession;

/** From memory, before any tap: decoding needs no permission to play. */
export async function decode(url: string): Promise<AudioBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return new OfflineAudioContext(2, 1, 44_100).decodeAudioData(await res.arrayBuffer());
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
      // Several sounds together would be louder than full volume.
      const limit = this.context.createDynamicsCompressor();
      limit.threshold.value = -4; limit.knee.value = 0; limit.ratio.value = 20; limit.attack.value = 0.002; limit.release.value = 0.1;
      const room = this.context.createGain();
      room.gain.value = 0.8;
      room.connect(limit).connect(this.context.destination);
      this.out = room;
    }
    // Also after a call or another app took the sound away.
    if (this.context.state !== 'running') this.context.resume().catch(() => {});
  }
  /** Every tap is a sound of its own. `onEnd` is also called when it has to give way. */
  play(id: number, buffer: AudioBuffer, onEnd: () => void) {
    this.wake();
    if (this.playing.size >= MOST) this.stop(this.playing.keys().next().value!);
    const source = this.context!.createBufferSource(), gain = this.context!.createGain();
    source.buffer = buffer;
    source.connect(gain).connect(this.out!);
    source.onended = () => { gain.disconnect(); this.playing.delete(id); onEnd(); };
    this.playing.set(id, { source, gain });
    source.start();
  }
  private stop(id: number) {
    const p = this.playing.get(id);
    if (!p) return;
    this.playing.delete(id);
    // A very short fade, so it does not click.
    const now = this.context!.currentTime;
    p.gain.gain.setValueAtTime(1, now);
    p.gain.gain.linearRampToValueAtTime(0, now + 0.015);
    p.source.stop(now + 0.02);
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
