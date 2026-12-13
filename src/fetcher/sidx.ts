/** Which bytes of a DASH audio file hold a stretch of time, read from the index at its start. */
export type Part = { /** Where the file's own headers end. */ header: number; from: number; to: number; /** When the first of these bytes plays. */ starts: number };

/** Null when the stretch is past the end. Throws when the index is not there or not whole. */
export function findPart(head: Buffer, start: number, end: number): Part | null {
  let at = 0;
  while (head.toString('latin1', at + 4, at + 8) !== 'sidx') {
    const size = head.readUInt32BE(at);
    if (size < 8) throw new Error('no index');
    at += size;
  }
  const after = at + head.readUInt32BE(at), wide = head[at + 8] === 1, scale = head.readUInt32BE(at + 16);
  const gap = wide ? Number(head.readBigUInt64BE(at + 28)) : head.readUInt32BE(at + 24);
  let entry = at + (wide ? 36 : 28), left = head.readUInt16BE(entry + 2), byte = after + gap, time = 0;
  const part: Part = { header: at, from: -1, to: -1, starts: 0 };
  for (entry += 4; left--; entry += 12) {
    const size = head.readUInt32BE(entry) & 0x7fffffff, seconds = head.readUInt32BE(entry + 4) / scale;
    if (time + seconds > start && time < end) {
      if (part.from < 0) { part.from = byte; part.starts = time; }
      part.to = byte + size;
    }
    byte += size; time += seconds;
  }
  return part.from < 0 ? null : part;
}
