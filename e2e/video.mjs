// The sound of a pretend YouTube video, 100 seconds, laid out like theirs. The pitch rises by 20 a second from 200.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';

let made;
export function video() {
  if (made) return made;
  const dir = mkdtempSync(path.join(tmpdir(), 'blurt-e2e-')), out = path.join(dir, 'out.mp4');
  try {
    execFileSync(createRequire(import.meta.url)('ffmpeg-static'), ['-v', 'error', '-f', 'lavfi', '-i', 'aevalsrc=0.5*sin(2*PI*(200*t+10*t*t)):s=44100:d=100', '-ac', '2', '-c:a', 'aac', '-b:a', '128k', '-frag_duration', '10000000', '-movflags', '+dash+global_sidx', '-f', 'mp4', out]);
    return made = readFileSync(out);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
/** Only gives parts, so a request for everything fails. */
export function answer(id, headers) {
  if (id === 'forbidden--') return new Response(null, { status: 403 });
  if (id === 'moved------') return new Response(null, { status: 302, headers: { Location: 'https://checks.googlevideo.com/ok' } });
  if (id === 'sentaway---') return new Response(null, { status: 302, headers: { Location: 'https://example.com/ok' } });
  const range = /^bytes=(\d+)-(\d+)$/.exec(headers.get('range') ?? ''), all = video();
  if (!range) return new Response(null, { status: 200 });
  return new Response(all.subarray(Number(range[1]), Number(range[2]) + 1), { status: 206 });
}
