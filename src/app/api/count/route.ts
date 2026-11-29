import { sameOrigin } from '@/lib/auth';
import { SOUND_ID } from '@/lib/likes';
import { limiter } from '@/lib/limiter';
import { addCount, isKind, statsChanged } from '@/lib/stats';

const allowed = limiter(40, 60_000);

/** Anyone may be counted, also without an account. Nothing about the person is stored. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  // Vercel sets this header itself; visitors cannot choose it there.
  if (!allowed(req.headers.get('x-real-ip') ?? 'local')) return new Response(null, { status: 429 });
  if (Number(req.headers.get('content-length')) > 300) return new Response(null, { status: 413 });
  const { id, kind } = (await req.json().catch(() => null) ?? {}) as { id?: unknown; kind?: unknown };
  if (typeof id !== 'string' || !SOUND_ID.test(id) || !isKind(kind)) return new Response(null, { status: 400 });
  await addCount(id, kind);
  statsChanged();
  return new Response(null, { status: 204 });
}
