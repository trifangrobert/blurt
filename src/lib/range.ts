export type Range = { start: number; end: number };
/** Parses a single-range header. null = serve everything, 'invalid' = 416. */
export function parseRange(header: string | null, size: number): Range | null | 'invalid' {
  const m = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return null;
  let start: number, end = size - 1;
  if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(Number(m[2]), end); }
  else start = Math.max(0, size - Number(m[2]));
  return start > end ? 'invalid' : { start, end };
}
