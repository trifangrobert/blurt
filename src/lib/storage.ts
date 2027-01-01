// Public outputs and private originals are separate stores: a Vercel Blob
// store is entirely public or entirely private. Locally both are folders.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { del, get, put } from '@vercel/blob';
import { onVercel } from './env';

const YEAR = 31_536_000;
export const LOCAL_PUBLIC = () => path.join(process.cwd(), '.local', 'public');
const LOCAL_PRIVATE = () => path.join(process.cwd(), '.local', 'private');

function token(kind: 'PUBLIC' | 'PRIVATE'): string | null {
  const t = process.env[`BLOB_${kind}_READ_WRITE_TOKEN`];
  if (!t && onVercel()) throw new Error(`BLOB_${kind}_READ_WRITE_TOKEN is not set`);
  return t ?? null;
}
async function writeLocal(root: string, key: string, body: Buffer) {
  const file = path.join(root, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, body);
}

export async function putPublic(key: string, body: Buffer, contentType: string): Promise<string> {
  const t = token('PUBLIC');
  if (t) return (await put(key, body, { access: 'public', contentType, token: t, addRandomSuffix: false, cacheControlMaxAge: YEAR })).url;
  await writeLocal(LOCAL_PUBLIC(), key, body);
  return `/media/${key}`;
}
/** Puts something else at an address that is already in use. */
export async function replacePublic(url: string, body: Buffer, contentType: string): Promise<void> {
  const t = token('PUBLIC');
  if (t) await put(decodeURIComponent(new URL(url).pathname.slice(1)), body, { access: 'public', contentType, token: t, addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 3600 });
  else await writeLocal(LOCAL_PUBLIC(), url.replace(/^\/media\//, ''), body);
}
export async function putPrivate(key: string, body: Buffer): Promise<string> {
  const t = token('PRIVATE');
  if (t) await put(key, body, { access: 'private', contentType: 'application/octet-stream', token: t, addRandomSuffix: false });
  else await writeLocal(LOCAL_PRIVATE(), key, body);
  return key;
}
export async function readPrivate(key: string): Promise<Buffer> {
  const t = token('PRIVATE');
  if (!t) return readFile(path.join(LOCAL_PRIVATE(), key));
  const found = await get(key, { access: 'private', token: t });
  if (!found?.stream) throw new Error(`no private file ${key}`);
  return Buffer.from(await new Response(found.stream).arrayBuffer());
}
export async function removePublic(urls: string[]): Promise<void> {
  if (!urls.length) return;
  const t = token('PUBLIC');
  if (t) return del(urls, { token: t });
  await Promise.all(urls.map((u) => rm(path.join(LOCAL_PUBLIC(), u.replace(/^\/media\//, '')), { force: true })));
}
export async function removePrivate(key: string): Promise<void> {
  const t = token('PRIVATE');
  if (t) return del(key, { token: t });
  await rm(path.join(LOCAL_PRIVATE(), key), { force: true });
}
