// Local development only. In production media is served by Vercel Blob.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { onVercel } from '@/lib/env';
import { parseRange } from '@/lib/range';
import { LOCAL_PUBLIC } from '@/lib/storage';

const TYPES: Record<string, string> = { '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png' };

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const root = LOCAL_PUBLIC();
  const file = path.resolve(root, ...(await params).path);
  const type = TYPES[path.extname(file)];
  if (onVercel() || !type || !file.startsWith(root + path.sep)) return new Response('Not found', { status: 404 });
  const body = await readFile(file).catch(() => null);
  if (!body) return new Response('Not found', { status: 404 });
  const headers: Record<string, string> = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable' };
  const range = parseRange(req.headers.get('range'), body.length);
  if (range === 'invalid') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.length}` } });
  if (!range) return new Response(new Uint8Array(body), { headers });
  return new Response(new Uint8Array(body.subarray(range.start, range.end + 1)), {
    status: 206, headers: { ...headers, 'Content-Range': `bytes ${range.start}-${range.end}/${body.length}` },
  });
}
