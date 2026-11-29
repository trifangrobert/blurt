'use client';
import { useEffect, useState } from 'react';
import { matches } from '@/lib/slug';
import type { Sound } from '@/lib/types';
import { CloseIcon, SearchIcon } from './icons';
import { useLikes } from './Likes';
import { SoundCard } from './SoundCard';

export function SoundBoard({ sounds }: { sounds: Sound[] }) {
  const [query, setQuery] = useState(''), [onlyLiked, setOnly] = useState(false), [author, setAuthor] = useState<string | null>(null);
  const likes = useLikes();
  useEffect(() => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  // The order is fixed when chosen: cards must not jump while someone plays or likes them.
  const [order, setOrder] = useState<Map<string, number> | null>(null);
  function sortBy(by: string) {
    if (by !== 'popular') return setOrder(null);
    // A share or a like says more than a play.
    const score = (s: Sound) => likes.stats(s.id).plays + 3 * (likes.stats(s.id).shares + likes.count(s.id));
    setOrder(new Map([...sounds].sort((a, b) => score(b) - score(a)).map((s, i) => [s.id, i])));
  }
  const sorted = order ? [...sounds].sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1)) : sounds;
  const needle = query.trim();
  const shown = sorted.filter((s) => (!onlyLiked || likes.liked(s.id)) && (!author || s.author === author) && matches(`${s.title} ${s.author ?? ''}`, needle));
  // The tapped card can be far down the list.
  const showAuthor = (name: string) => { setAuthor(name); window.scrollTo({ top: 0 }); };
  return (
    <>
      <div className="tools">
        <label className="search"><SearchIcon /><input type="search" placeholder="Search sounds" aria-label="Search sounds" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <div className="segments" role="group" aria-label="Filter">
          <button aria-pressed={!onlyLiked} onClick={() => setOnly(false)}>All</button>
          <button aria-pressed={onlyLiked} onClick={() => (likes.signedIn ? setOnly(true) : likes.ask())}>Liked</button>
        </div>
        {author && <div className="filters"><button className="chip" aria-label={`Show everyone, not only ${author}`} onClick={() => setAuthor(null)}>{author}<CloseIcon /></button></div>}
      </div>
      {sounds.length > 1 && <div className="sort"><span>{shown.length} {shown.length === 1 ? 'sound' : 'sounds'}</span><select aria-label="Sort" value={order ? 'popular' : 'newest'} onChange={(e) => sortBy(e.target.value)}><option value="newest">Newest</option><option value="popular">Popular</option></select></div>}
      <ul className="list">{shown.map((s) => <SoundCard key={s.id} sound={s} onAuthor={showAuthor} />)}</ul>
      {!shown.length && <p className="empty">{!sounds.length ? 'No sounds yet.' : onlyLiked && !needle && !author ? 'Tap the heart on a sound to keep it here.' : 'No sounds match.'}</p>}
    </>
  );
}
