'use client';
import { useEffect, useState } from 'react';
import { matches } from '@/lib/slug';
import type { Sound } from '@/lib/types';
import { useFavorites } from './favorites';
import { CloseIcon, SearchIcon } from './icons';
import { SoundCard } from './SoundCard';

export function SoundBoard({ sounds }: { sounds: Sound[] }) {
  const [query, setQuery] = useState(''), [onlyFavorites, setOnly] = useState(false), [author, setAuthor] = useState<string | null>(null);
  const favorites = useFavorites();
  useEffect(() => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  const needle = query.trim();
  const shown = sounds.filter((s) => (!onlyFavorites || favorites.includes(s.id)) && (!author || s.author === author) && matches(`${s.title} ${s.author ?? ''}`, needle));
  // The tapped card can be far down the list.
  const showAuthor = (name: string) => { setAuthor(name); window.scrollTo({ top: 0 }); };
  return (
    <>
      <div className="tools">
        <label className="search"><SearchIcon /><input type="search" placeholder="Search sounds" aria-label="Search sounds" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="segments" role="group" aria-label="Filter">
          <button aria-pressed={!onlyFavorites} onClick={() => setOnly(false)}>All</button>
          <button aria-pressed={onlyFavorites} onClick={() => setOnly(true)}>Favorites</button>
        </div>
        {author && <div className="filters"><button className="chip" aria-label={`Show everyone, not only ${author}`} onClick={() => setAuthor(null)}>{author}<CloseIcon /></button></div>}
      </div>
      <ul className="list">{shown.map((s) => <SoundCard key={s.id} sound={s} onAuthor={showAuthor} />)}</ul>
      {!shown.length && <p className="empty">{!sounds.length ? 'No sounds yet.' : onlyFavorites && !needle && !author ? 'Tap the heart on a sound to keep it here.' : 'No sounds match.'}</p>}
    </>
  );
}
