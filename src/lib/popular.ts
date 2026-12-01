import type { Stats } from './stats';

/** A share or a like says more than a play. */
export const popularity = (s: Stats | undefined, likes: number | undefined) => (s?.plays ?? 0) + 3 * ((s?.shares ?? 0) + (likes ?? 0));
