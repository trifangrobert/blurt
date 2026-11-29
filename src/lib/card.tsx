import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const CARD = { size: 1080, left: 80, width: 920, waveTop: 520, waveHeight: 340 };

/** 1080x1080 title card with waveform, used for the MP4 and link preview. */
export async function renderCard(title: string, levels: number[]): Promise<Buffer> {
  const font = await readFile(path.join(process.cwd(), 'assets', 'fonts', 'Geist-Bold.ttf'));
  const fontSize = title.length <= 34 ? 104 : title.length <= 60 ? 80 : 62;
  const res = new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', background: '#faf9f5', color: '#141413', fontFamily: 'Geist', position: 'relative' }}>
      <div style={{ position: 'absolute', left: CARD.left, top: 80, width: CARD.width, height: 400, display: 'flex', alignItems: 'center', overflow: 'hidden', fontSize, lineHeight: 1.15 }}>{title}</div>
      <div style={{ position: 'absolute', left: CARD.left, top: CARD.waveTop, width: CARD.width, height: CARD.waveHeight, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {levels.map((v, i) => <div key={i} style={{ width: 12, height: Math.max(12, Math.round(v * CARD.waveHeight)), borderRadius: 6, background: '#d97757' }} />)}
      </div>
      <div style={{ position: 'absolute', left: CARD.left, top: 930, display: 'flex', fontSize: 52, color: '#d97757' }}>Blurt</div>
    </div>,
    { width: CARD.size, height: CARD.size, fonts: [{ name: 'Geist', data: font, weight: 700, style: 'normal' }] },
  );
  return Buffer.from(await res.arrayBuffer());
}
