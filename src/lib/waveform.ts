/** Peak level (0..1) per bar from interleaved 16-bit little-endian PCM. */
export function peaks(pcm: Buffer, bars: number): number[] {
  const samples = Math.floor(pcm.length / 2);
  const out: number[] = [];
  for (let b = 0; b < bars; b++) {
    const from = Math.floor((b * samples) / bars), to = Math.floor(((b + 1) * samples) / bars);
    let max = 0;
    for (let i = from; i < to; i++) max = Math.max(max, Math.abs(pcm.readInt16LE(i * 2)));
    out.push(max / 32768);
  }
  const top = Math.max(...out, 0.01);
  return out.map((v) => v / top);
}
