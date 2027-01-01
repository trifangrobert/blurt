import { readWant } from '@/fetcher/part';
import { canClip, getClip } from '@/lib/clips';
import { guard } from '@/lib/guard';
import { DAILY_CLIPS, endClip, takeClipSlot } from '@/lib/users';

export const runtime = 'nodejs';
export const maxDuration = 120;

const fail = (error: string, status: number) => Response.json({ error }, { status });
const REFUSED: Record<'busy' | 'person' | 'everyone', [string, number]> = {
  busy: ['Someone else is getting a sound. Try again in a few seconds.', 409],
  person: [`You can get ${DAILY_CLIPS} sounds from links a day. Try again tomorrow, or upload a file.`, 429],
  everyone: ['Blurt has used up its sounds from links for today. Try again tomorrow, or upload a file.', 429],
};

/** A part of a YouTube video's sound, or the whole sound of a TikTok or a reel. Nothing is added to Blurt yet. */
export async function POST(req: Request) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  const want = readWant(await req.json().catch(() => null));
  if (!want) return fail('That link does not work here.', 400);
  if (!canClip()) return fail('Links are not available right now. You can upload a file.', 503);
  const turn = await takeClipSlot(user.id, user.role === 'admin');
  if ('refused' in turn) return fail(...REFUSED[turn.refused]);
  try {
    const got = await getClip(want);
    return 'error' in got ? fail(got.error, got.status) : new Response(got.sound, { headers: { 'Content-Type': 'audio/mp4', 'Cache-Control': 'no-store' } });
  } finally { await endClip(turn.slot).catch(() => {}); }
}
