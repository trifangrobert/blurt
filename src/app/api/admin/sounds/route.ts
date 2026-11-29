import { currentUser, sameOrigin } from '@/lib/auth';
import { BadAudio } from '@/lib/convert';
import { addSound } from '@/lib/sounds';

export const runtime = 'nodejs';
export const maxDuration = 300;

const MAX_BYTES = 4 * 1024 * 1024;
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Forbidden', 403);
  const user = await currentUser();
  if (!user) return fail('Sign in first', 401);
  const length = Number(req.headers.get('content-length'));
  if (!length) return fail('Missing content length', 411);
  if (length > MAX_BYTES + 64 * 1024) return fail('Files can be at most 4 MB.', 413);

  const form = await req.formData().catch(() => null);
  const file = form?.get('file'), rawTitle = form?.get('title');
  if (!(file instanceof File) || typeof rawTitle !== 'string') return fail('Choose a file and a title.', 400);
  const title = rawTitle.replace(/\s+/g, ' ').trim();
  if (!title || title.length > 80) return fail('Titles must be 1 to 80 characters.', 400);
  if (!file.size || file.size > MAX_BYTES) return fail('Files can be at most 4 MB.', 413);
  try {
    return Response.json(await addSound(title, Buffer.from(await file.arrayBuffer()), user.name), { status: 201 });
  } catch (e) {
    if (e instanceof BadAudio) return fail(e.message, 422);
    console.error('upload failed', e);
    return fail('Something went wrong while adding the sound.', 500);
  }
}
