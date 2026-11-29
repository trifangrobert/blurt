'use client';
import { useSyncExternalStore } from 'react';

const KEY = 'blurt.favorites', EMPTY: string[] = [];
let raw: string | null = null, value: string[] = EMPTY;
const listeners = new Set<() => void>();

function read(): string[] {
  let next: string | null = null;
  try { next = localStorage.getItem(KEY); } catch { return value; }
  if (next !== raw) {
    raw = next;
    try { const p: unknown = JSON.parse(next ?? '[]'); value = Array.isArray(p) ? p.filter((x) => typeof x === 'string') : EMPTY; } catch { value = EMPTY; }
  }
  return value;
}
function subscribe(fn: () => void) {
  listeners.add(fn); addEventListener('storage', fn);
  return () => { listeners.delete(fn); removeEventListener('storage', fn); };
}
export const useFavorites = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export function toggleFavorite(id: string) {
  const now = read(), next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { value = next; }
  listeners.forEach((fn) => fn());
}
