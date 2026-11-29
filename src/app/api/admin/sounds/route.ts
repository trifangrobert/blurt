import { after } from 'next/server';
import { changed } from '@/lib/catalog';
import { BadAudio } from '@/lib/convert';
import { parseCrop } from '@/lib/crop';
import { guard } from '@/lib/guard';
import { MAX_BYTES } from '@/lib/limits';
import { addSound } from '@/lib/sounds';
import { DAILY_UPLOADS, takeUploadSlot } from '@/lib/users';

export const runtime = 'nodejs';
export const maxDuration = 300;

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  const length = Number(req.headers.get('content-length'));
  if (!length) return fail('Missing content length', 411);
  if (length > MAX_BYTES + 64 * 1024) return fail('Files can be at most 4 MB.', 413);

  const form = await req.formData().catch(() => null);
  const file = form?.get('file'), rawTitle = form?.get('title');
  if (!(file instanceof File) || typeof rawTitle !== 'string') return fail('Choose a file and a title.', 400);
  const title = rawTitle.replace(/\s+/g, ' ').trim();
  if (!title || title.length > 80) return fail('Titles must be 1 to 80 characters.', 400);
  if (!file.size || file.size > MAX_BYTES) return fail('Files can be at most 4 MB.', 413);
  const crop = parseCrop(form!.get('start'), form!.get('end'));
  if (crop === 'invalid') return fail('Choose between 0.2 and 30 seconds to keep.', 400);
  if (user.role !== 'admin' && !(await takeUploadSlot(user.id))) return fail(`You can add ${DAILY_UPLOADS} sounds a day. Try again tomorrow.`, 429);
  const original = Buffer.from(await file.arrayBuffer());

  // One JSON object per line: {step} while working, then {sound} or {error}.
  const lines = new TextEncoder();
  // Also refresh from here, in case the page is closed before it asks for it.
  let finish = () => {};
  const finished = new Promise<void>((resolve) => { finish = resolve; });
  after(async () => { await finished; changed(); });
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // If the browser goes away, keep working so storage and database stay consistent.
      const send = (o: unknown) => { try { controller.enqueue(lines.encode(JSON.stringify(o) + '\n')); } catch {} };
      try {
        send({ sound: await addSound(title, original, crop, user, (step) => send({ step })) });
      } catch (e) {
        if (!(e instanceof BadAudio)) console.error('upload failed', e);
        send({ error: e instanceof BadAudio ? e.message : 'Something went wrong while adding the sound.' });
      }
      finish();
      try { controller.close(); } catch {}
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' } });
}
