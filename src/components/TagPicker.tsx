import { MAX_TAGS } from '@/lib/limits';
import type { Tag } from '@/lib/types';
import { ChevronIcon } from './icons';

/** One row with the chosen tags, that opens to add or take off, at most three. Nothing while the admin has made no tags. */
export function TagPicker({ tags, value, onChange, disabled, className = '' }: { tags: Tag[]; value: string[]; onChange: (ids: string[]) => void; disabled?: boolean; className?: string }) {
  if (!tags.length) return null;
  // In the order they were chosen, as on the card.
  const picked = value.flatMap((id) => tags.find((t) => t.id === id) ?? []);
  return (
    <details className={`tags ${className}`}>
      <summary><span>Tags<small>up to {MAX_TAGS}</small></span>{picked.length ? <span className="picked">{picked.map((t) => <img key={t.id} src={t.imageUrl} alt={t.name} title={t.name} />)}</span> : <span className="none">None</span>}<ChevronIcon /></summary>
      <fieldset className="tag-picker" aria-label="Tags" disabled={disabled}>
        {tags.map((t) => {
          const on = value.includes(t.id);
          return <button key={t.id} type="button" className="chip" aria-pressed={on} disabled={!on && value.length >= MAX_TAGS} onClick={() => onChange(on ? value.filter((id) => id !== t.id) : [...value, t.id])}><img src={t.imageUrl} alt="" />{t.name}</button>;
        })}
      </fieldset>
    </details>
  );
}
