import { MAX_TAGS } from '@/lib/limits';
import type { Tag } from '@/lib/types';

/** Tap to add or take off, at most three. Nothing while the admin has made no tags. */
export function TagPicker({ tags, value, onChange, disabled }: { tags: Tag[]; value: string[]; onChange: (ids: string[]) => void; disabled?: boolean }) {
  if (!tags.length) return null;
  return (
    <fieldset className="tag-picker" disabled={disabled}>
      <legend>Tags, up to {MAX_TAGS}</legend>
      {tags.map((t) => {
        const on = value.includes(t.id);
        return <button key={t.id} type="button" className="chip" aria-pressed={on} disabled={!on && value.length >= MAX_TAGS} onClick={() => onChange(on ? value.filter((id) => id !== t.id) : [...value, t.id])}><img src={t.imageUrl} alt="" />{t.name}</button>;
      })}
    </fieldset>
  );
}
