/** For file names, where people can see them. Links use newLinkId(). */
export function slugify(title: string): string {
  return title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'sound';
}
// Case- and accent-insensitive search.
export const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
/** Every word of the query appears somewhere, in any order. */
export const matches = (text: string, query: string) => { const t = fold(text); return fold(query).split(/\s+/).every((word) => t.includes(word)); };

// 32 characters, so every byte maps to one evenly.
const LETTERS = 'abcdefghijkmnpqrstuvwxyz23456789';
/** Random, so a deleted sound's link is never given to another sound. Older sounds keep links made from their title. */
export const newLinkId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => LETTERS[b % 32]).join('');
