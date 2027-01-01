import { isTikTok } from '../fetcher/part.ts';
import { linksIn } from './youtube.ts';

/** The post in a link, also when the link sits in other text. The Share button gives short links, which only TikTok can look up. */
export function parseTikTok(text: string): string | null {
  for (const url of linksIn(text)) {
    const host = url.hostname.replace(/^(www|m)\./, ''), path = url.pathname.split('/').filter(Boolean);
    let post: string | undefined;
    if (host === 'vm.tiktok.com' || host === 'vt.tiktok.com') post = `${host.slice(0, 2)}/${path[0] ?? ''}`;
    else if (host !== 'tiktok.com') continue;
    else if (path[0] === 't') post = `t/${path[1] ?? ''}`;
    else if (path[0] === 'v') post = path[1]?.replace(/\.html$/, '');
    else if (path[0]?.startsWith('@') && ['video', 'photo'].includes(path[1])) post = path[2];
    if (isTikTok(post)) return post;
  }
  return null;
}
