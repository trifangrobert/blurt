/** 16-bit WAV from one or two channels of samples between -1 and 1. */
export function wav(channels: Float32Array[], rate: number): Uint8Array<ArrayBuffer> {
  const n = channels[0].length, c = channels.length, bytes = n * c * 2, out = new DataView(new ArrayBuffer(44 + bytes));
  const text = (at: number, s: string) => [...s].forEach((ch, i) => out.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + bytes, true); text(8, 'WAVEfmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, c, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * c * 2, true); out.setUint16(32, c * 2, true); out.setUint16(34, 16, true);
  text(36, 'data'); out.setUint32(40, bytes, true);
  for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) out.setInt16(44 + (i * c + k) * 2, Math.round(Math.max(-1, Math.min(1, channels[k][i])) * 32767), true);
  return new Uint8Array(out.buffer);
}
