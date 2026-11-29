'use client';
import { useEffect, useState } from 'react';
import { fold } from '@/lib/slug';
import type { Sound } from '@/lib/types';
import { useFavorites } from './favorites';
import { SearchIcon } from './icons';
import { SoundCard } from './SoundCard';

export function SoundBoard({ sounds }: { sounds: Sound[] }) {
  const [query, setQuery] = useState(''), [onlyFavorites, setOnly] = useState(false);
  const favorites = useFavorites();
  useEffect(() => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  const needle = fold(query.trim());
  const shown = sounds.filter((s) => (!onlyFavorites || favorites.includes(s.id)) && fold(`${s.title} ${s.author ?? ''}`).includes(needle));
  return (
    <>
      <div className="tools">
        <label className="search"><SearchIcon /><input type="search" placeholder="Search sounds" aria-label="Search sounds" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="segments" role="group" aria-label="Filter">
          <button aria-pressed={!onlyFavorites} onClick={() => setOnly(false)}>All</button>
          <button aria-pressed={onlyFavorites} onClick={() => setOnly(true)}>Favorites</button>
        </div>
      </div>
      <ul className="list">{shown.map((s) => <SoundCard key={s.id} sound={s} />)}</ul>
      {!shown.length && <p className="empty">{!sounds.length ? 'No sounds yet.' : onlyFavorites && !needle ? 'Tap the heart on a sound to keep it here.' : 'No sounds match.'}</p>}
    </>
  );
}
