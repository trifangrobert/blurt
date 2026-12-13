import { canClip, clip, NoClip } from '@/lib/clip';
import { guard } from '@/lib/guard';
import { MAX_WHOLE_SECONDS } from '@/lib/limits';
import { DAILY_CLIPS, endClip, takeClipSlot } from '@/lib/users';
import { isVideoId } from '@/lib/youtube';

export const runtime = 'nodejs';
export const maxDuration = 120;

const fail = (error: string, status: number) => Response.json({ error }, { status });
const REFUSED: Record<'busy' | 'person' | 'everyone', [string, number]> = {
  busy: ['Someone else is getting a sound. Try again in a few seconds.', 409],
  person: [`You can get ${DAILY_CLIPS} sounds from YouTube a day. Try again tomorrow, or upload a file.`, 429],
  everyone: ['Blurt has used up its YouTube sounds for today. Try again tomorrow, or upload a file.', 429],
};

/** A part of a YouTube video's sound. Nothing is added to Blurt yet. */
export async function POST(req: Request) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  const body = await req.json().catch(() => null) as { video?: unknown; start?: unknown; end?: unknown } | null, video = body?.video, start = body?.start, end = body?.end;
  if (!isVideoId(video) || typeof start !== 'number' || typeof end !== 'number' || !(start >= 0 && end < 86_400 && end - start >= 1 && end - start <= MAX_WHOLE_SECONDS + 1)) return fail('Choose a YouTube video and a part of it.', 400);
  if (!canClip()) return fail('YouTube links are not available right now. You can upload a file.', 503);
  const turn = await takeClipSlot(user.id, user.role === 'admin');
  if ('refused' in turn) return fail(...REFUSED[turn.refused]);
  try {
    return new Response(new Uint8Array(await clip(video, start, end)), { headers: { 'Content-Type': 'audio/mp4', 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof NoClip) return fail(e.message, 422);
    console.error('clip failed', e);
    return fail('Could not get the sound from that video. Try another one, or upload a file.', 502);
  } finally { await endClip(turn.slot).catch(() => {}); }
}
