'use client';
import { useEffect, useRef, useState } from 'react';
import { popularity } from '@/lib/popular';
import { matches } from '@/lib/slug';
import type { Sound, Tag } from '@/lib/types';
import { ChevronIcon, CloseIcon, SearchIcon } from './icons';
import { useLikes } from './Likes';
import { SoundCard } from './SoundCard';

export function SoundBoard({ sounds }: { sounds: Sound[] }) {
  const [query, setQuery] = useState(''), [onlyLiked, setOnly] = useState(false), [author, setAuthor] = useState<string | null>(null), [tag, setTag] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false), opener = useRef<HTMLButtonElement>(null);
  const likes = useLikes();
  useEffect(() => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); }, []);
  // The order is fixed when chosen: cards must not jump while someone plays or likes them.
  const [order, setOrder] = useState<Map<string, number> | null>(null);
  function sortBy(by: string) {
    if (by !== 'popular') return setOrder(null);
    const score = (s: Sound) => popularity(likes.stats(s.id), likes.count(s.id));
    setOrder(new Map([...sounds].sort((a, b) => score(b) - score(a)).map((s, i) => [s.id, i])));
  }
  const sorted = order ? [...sounds].sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1)) : sounds;
  // Most used first, and only those that show something.
  const uses = new Map<string, { tag: Tag; n: number }>();
  for (const t of sounds.flatMap((s) => s.tags)) uses.set(t.id, { tag: t, n: (uses.get(t.id)?.n ?? 0) + 1 });
  const tags = [...uses.values()].sort((a, b) => b.n - a.n || a.tag.name.localeCompare(b.tag.name)).map((u) => u.tag);
  // Gone when its last sound lost it.
  const only = tags.find((t) => t.id === tag);
  const needle = query.trim();
  const shown = sorted.filter((s) => (!onlyLiked || likes.liked(s.id)) && (!author || s.author === author) && (!only || s.tags.some((t) => t.id === only.id)) && matches(`${s.title} ${s.author ?? ''} ${s.tags.map((t) => t.name).join(' ')}`, needle));
  // The tapped card can be far down the list.
  const showAuthor = (name: string) => { setAuthor(name); window.scrollTo({ top: 0 }); };
  const showTag = (id: string) => { setTag(id); window.scrollTo({ top: 0 }); };
  // The tapped button goes away, so the keyboard continues from the one that stays.
  const choose = (id: string | null) => { setTag(id); setChoosing(false); opener.current?.focus({ preventScroll: true }); };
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
      {(tags.length > 0 || sounds.length > 1) && <div className="sort">
        {tags.length > 0 && <button ref={opener} className="by-tag" aria-expanded={choosing} aria-label={only && `Tags, now only ${only.name}`} onClick={() => setChoosing(!choosing)}>{only ? <><img src={only.imageUrl} alt="" /><span>{only.name}</span></> : 'Tags'}<ChevronIcon /></button>}
        {only && <button className="any-tag" aria-label={`Show everything, not only ${only.name}`} onClick={() => choose(null)}><CloseIcon /></button>}
        {sounds.length > 1 && <span className="order"><select aria-label="Sort" value={order ? 'popular' : 'newest'} onChange={(e) => sortBy(e.target.value)}><option value="newest">Newest</option><option value="popular">Popular</option></select><ChevronIcon /></span>}
      </div>}
      {choosing && tags.length > 0 && <div className="tag-picker by-tags" role="group" aria-label="Tags">{tags.map((t) => (
        <button key={t.id} className="chip" aria-pressed={only?.id === t.id} onClick={() => choose(only?.id === t.id ? null : t.id)}><img src={t.imageUrl} alt="" />{t.name}</button>
      ))}</div>}
      <ul className="list">{shown.map((s) => <SoundCard key={s.id} sound={s} onAuthor={showAuthor} onTag={showTag} />)}</ul>
      {!shown.length && <p className="empty">{!sounds.length ? 'No sounds yet.' : onlyLiked && !needle && !author && !only ? 'Tap the heart on a sound to keep it here.' : 'No sounds match.'}</p>}
    </>
  );
}
