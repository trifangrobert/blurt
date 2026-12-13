import { clip } from '@/lib/clip';

// Temporary: shows whether YouTube answers Vercel. Only on previews, which need a Vercel login.
export const runtime = 'nodejs';
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const VIDEOS = ['jNQXAC9IVRw', 'aqz-KE-bpKQ', 'dQw4w9WgXcQ', '9bZkp7q19f0', 'kJQP7kiw5Fk', 'M7lc1UVf-VE', 'eRsGyueVLvQ', 'rtmAau6Whlo', 'IvjMgVS6kng', 'YE7VzlLtp-4'];

export async function GET() {
  if (process.env.VERCEL_ENV !== 'preview') return new Response(null, { status: 404 });
  const text = new TextEncoder();
  return new Response(new ReadableStream<Uint8Array>({
    async start(controller) {
      const say = (line: string) => { try { controller.enqueue(text.encode(`${line}\n`)); } catch {} };
      let worked = 0;
      say(`Asking YouTube for ${VIDEOS.length} sounds from Vercel (${process.env.VERCEL_REGION}). Takes a minute or two.\n`);
      for (const id of VIDEOS) {
        const began = Date.now(), took = () => `${((Date.now() - began) / 1000).toFixed(1)} s`;
        try { const sound = await clip(id, 5, 15); worked++; say(`OK      ${id}  ${took()}  ${Math.round(sound.length / 1024)} KB`); }
        catch (e) { say(`FAILED  ${id}  ${took()}  ${(e as Error).message.slice(0, 300)}`); }
      }
      say(`\n${worked} of ${VIDEOS.length} worked.`);
      controller.close();
    },
  }), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' } });
}
