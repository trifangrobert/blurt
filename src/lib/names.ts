export const MAX_NAME = 24;
/** A tidy public name, or null if it is not usable. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  // Letters, digits and simple punctuation only: no invisible or direction-changing characters.
  if (!name || [...name].length > MAX_NAME || !/^[\p{L}\p{M}\p{N} ._'’-]+$/u.test(name) || !/[\p{L}\p{N}]/u.test(name)) return null;
  return name;
}
