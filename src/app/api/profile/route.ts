import { changed } from '@/lib/catalog';
import { guard } from '@/lib/guard';
import { cleanName, MAX_NAME } from '@/lib/names';
import { clearPublicName, setPublicName } from '@/lib/profiles';

export async function PUT(req: Request) {
  const user = await guard(req, 'uploader');
  if (user instanceof Response) return user;
  const { name: raw } = (await req.json().catch(() => ({}))) as { name?: unknown };
  if (typeof raw === 'string' && !raw.trim()) await clearPublicName(user);
  else {
    const name = cleanName(raw);
    if (!name) return Response.json({ error: `Use letters and numbers, up to ${MAX_NAME} characters.` }, { status: 400 });
    await setPublicName(user, name);
  }
  changed();
  return new Response(null, { status: 204 });
}
