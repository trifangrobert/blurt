// Stands in for Google, YouTube's files and TikTok's short links, inside the server. The code says who signs in, and carries the
// challenge from the first step, so a wrong verifier is refused like the real one would.
import { createHash } from 'node:crypto';
import { GOOGLE } from './site.ts';
import { answer } from './video.mjs';

const real = globalThis.fetch, people = new Map();
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input?.url ?? input);
  if (url.hostname === '127.0.0.1' || url.protocol === 'data:') return real(input, init);
  if (url.href === 'https://oauth2.googleapis.com/token') {
    const form = new URLSearchParams(init.body), { person, challenge, redirect } = JSON.parse(Buffer.from(form.get('code'), 'base64url'));
    const ok = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url') === challenge
      && form.get('client_id') === GOOGLE.id && form.get('client_secret') === GOOGLE.secret && form.get('redirect_uri') === redirect && form.get('grant_type') === 'authorization_code';
    if (!ok) return Response.json({ error: 'invalid_grant' }, { status: 400 });
    const token = `token-${people.size}`;
    people.set(token, person);
    return Response.json({ access_token: token });
  }
  if (url.href === 'https://openidconnect.googleapis.com/v1/userinfo') {
    const person = people.get(new Headers(init.headers).get('authorization')?.replace('Bearer ', ''));
    return person ? Response.json(person) : Response.json({}, { status: 401 });
  }
  if (url.hostname === 'checks.googlevideo.com') return answer(url.pathname.slice(1), new Headers(init.headers));
  if (/^(vm|vt|www)\.tiktok\.com$/.test(url.hostname)) {
    const code = url.pathname.split('/').filter(Boolean).at(-1), POST = '7725882316635098300';
    const to = { ZMabc123: `https://www.tiktok.com/@some.one/video/${POST}?_r=1`, ZTabc123: `https://www.tiktok.com/@some.one/video/${POST}`, ZMphotos: `https://www.tiktok.com/@some.one/photo/${POST}?_r=1`, ZMtwice: 'https://vm.tiktok.com/ZMphotos/',
      ZMaway: `https://example.com/@some.one/video/${POST}`, ZMlive: 'https://www.tiktok.com/@some.one/live' }[code];
    if (code === 'ZMrefused') return new Response(null, { status: 403 });
    return code === undefined || code === 'live' ? new Response('') : new Response(null, { status: 301, headers: { Location: to ?? 'https://www.tiktok.com/?_r=1' } });
  }
  throw new Error(`the checks do not use the internet: ${url.hostname}`);
};
