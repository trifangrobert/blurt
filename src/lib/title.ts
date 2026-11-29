export const MAX_TITLE = 80;
export const BAD_TITLE = `Titles must be 1 to ${MAX_TITLE} characters.`;
export function cleanTitle(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const title = raw.replace(/\s+/g, ' ').trim();
  return title && title.length <= MAX_TITLE ? title : null;
}
