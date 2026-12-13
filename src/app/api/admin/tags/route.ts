import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';
import { MAX_STICKER_BYTES } from '@/lib/limits';
import { BAD_TAG_NAME, cleanTagName, isSticker, saveTag } from '@/lib/tags';

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await guard(req, 'admin');
  if (user instanceof Response) return user;
  const length = Number(req.headers.get('content-length'));
  if (!length || length > MAX_STICKER_BYTES + 16 * 1024) return fail('That picture is too large.', 413);
  const form = await req.formData().catch(() => null), file = form?.get('file'), name = cleanTagName(form?.get('name'));
  if (!name) return fail(BAD_TAG_NAME, 400);
  const sticker = file instanceof File ? Buffer.from(await file.arrayBuffer()) : null;
  if (!sticker || !isSticker(sticker)) return fail('That is not a picture.', 400);
  await saveTag(name, sticker);
  changed();
  return new Response(null, { status: 204 });
}
