'use client';
// Any picture becomes a sticker: empty space cut off, square photos rounded, and a
// white edge around its shape. The browser does it, so the server only ever gets a small PNG.
const HEIGHT = 192, WIDEST = HEIGHT * 2, EDGE = 13, WORK = 640;

function canvas(width: number, height: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width)); c.height = Math.max(1, Math.round(height));
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const;
}
async function open(file: File): Promise<HTMLImageElement> {
  const img = new Image(), url = URL.createObjectURL(file);
  try { img.src = url; await img.decode(); return img; } finally { URL.revokeObjectURL(url); }
}

export async function makeSticker(file: File): Promise<Blob> {
  const img = await open(file);
  // Some SVG files have no size of their own.
  const w = img.naturalWidth || WORK, h = img.naturalHeight || WORK, scale = WORK / Math.max(w, h);
  const [whole, a] = canvas(w * scale, h * scale);
  a.drawImage(img, 0, 0, whole.width, whole.height);
  const { data } = a.getImageData(0, 0, whole.width, whole.height), alpha = (x: number, y: number) => data[(y * whole.width + x) * 4 + 3];
  let left = whole.width, top = whole.height, right = -1, bottom = -1;
  for (let y = 0; y < whole.height; y++) for (let x = 0; x < whole.width; x++) if (alpha(x, y) > 20) {
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  if (right < 0) throw new Error('empty');
  const cw = right - left + 1, ch = bottom - top + 1, fit = Math.min(HEIGHT / ch, WIDEST / cw), width = cw * fit, height = ch * fit;
  const [art, b] = canvas(width, height);
  if ([[left, top], [right, top], [left, bottom], [right, bottom]].every(([x, y]) => alpha(x, y) > 250)) {
    b.beginPath(); b.roundRect(0, 0, art.width, art.height, Math.min(width, height) * 0.2); b.clip();
  }
  b.imageSmoothingQuality = 'high';
  b.drawImage(whole, left, top, cw, ch, 0, 0, art.width, art.height);
  const [out, o] = canvas(art.width + EDGE * 2, HEIGHT + EDGE * 2), y = (out.height - art.height) / 2;
  for (let i = 0; i < 48; i++) o.drawImage(art, EDGE + Math.cos(i / 48 * 2 * Math.PI) * (EDGE - 2), y + Math.sin(i / 48 * 2 * Math.PI) * (EDGE - 2));
  o.globalCompositeOperation = 'source-in';
  o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height);
  o.globalCompositeOperation = 'source-over';
  o.drawImage(art, EDGE, y);
  return new Promise((ok, no) => out.toBlob((blob) => (blob ? ok(blob) : no(new Error('not drawn'))), 'image/png'));
}
