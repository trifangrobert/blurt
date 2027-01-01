import { isInstagram } from '../fetcher/part.ts';
import { linksIn } from './youtube.ts';

const KINDS = ['reel', 'reels', 'p', 'tv'];

/** The code of the reel or post in a link, also when the link sits in other text. */
export function parseInstagram(text: string): string | null {
  for (const url of linksIn(text)) {
    if (url.hostname.replace(/^(www|m)\./, '') !== 'instagram.com') continue;
    // Some links have the person's name first. /share/ links have another code.
    const path = url.pathname.split('/').filter(Boolean), at = KINDS.includes(path[0]) ? 1 : path[0] !== 'share' && KINDS.includes(path[1]) ? 2 : 0;
    if (at && isInstagram(path[at])) return path[at];
  }
  return null;
}
