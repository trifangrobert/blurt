export function slugify(title: string): string {
  return title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'sound';
}
// Case- and accent-insensitive search.
export const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
/** Every word of the query appears somewhere, in any order. */
export const matches = (text: string, query: string) => { const t = fold(text); return fold(query).split(/\s+/).every((word) => t.includes(word)); };
