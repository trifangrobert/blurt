'use client';
import { useEffect, useRef, useState } from 'react';

export const BARS = 44;
const FLAT = Array<number>(BARS).fill(0.12);

/** One channel of the file, decoded in the browser from memory. */
export async function samplesOf(file: File): Promise<Float32Array> {
  return (await new OfflineAudioContext(1, 1, 22_050).decodeAudioData(await file.arrayBuffer())).getChannelData(0);
}
/** Loudness per bar for a part of the sound; `from` and `to` are fractions of it. */
export function barsOf(data: Float32Array | null, bars: number, from = 0, to = 1): number[] {
  if (!data) return Array<number>(bars).fill(0.12);
  const first = from * data.length, size = ((to - from) * data.length) / bars, out: number[] = [];
  for (let b = 0; b < bars; b++) {
    let max = 0;
    for (let i = Math.floor(first + b * size); i < Math.min(data.length, Math.floor(first + (b + 1) * size)); i++) max = Math.max(max, Math.abs(data[i]));
    out.push(max);
  }
  const top = Math.max(...out, 0.01);
  return out.map((v) => Math.max(0.12, v / top));
}

export function Bars({ levels }: { levels: number[] }) {
  return <>{levels.map((v, i) => <i key={i} style={{ height: `${Math.round(v * 100)}%` }} />)}</>;
}

/** Draws a file, or bars that are already known. `start` is where the sound begins inside the audio. */
export function Waveform({ file = null, levels: known, audio, start: offset = 0, duration, title }: { file?: File | null; levels?: number[]; audio: React.RefObject<HTMLAudioElement | null>; start?: number; duration: number; title: string }) {
  const [decoded, setLevels] = useState(FLAT), [position, setPosition] = useState(0);
  const frame = useRef(0), levels = known ?? decoded;

  useEffect(() => {
    let live = true;
    if (file) samplesOf(file).then((s) => { if (live) setLevels(barsOf(s, BARS)); }, () => {});
    return () => { live = false; };
  }, [file]);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    const now = () => Math.max(0, el.currentTime - offset);
    const tick = () => { setPosition(now()); frame.current = requestAnimationFrame(tick); };
    const start = () => { cancelAnimationFrame(frame.current); tick(); };
    const stop = () => { cancelAnimationFrame(frame.current); setPosition(el.ended ? 0 : now()); };
    if (el.paused) setPosition(now());
    el.addEventListener('play', start); el.addEventListener('pause', stop); el.addEventListener('ended', stop);
    return () => { cancelAnimationFrame(frame.current); el.removeEventListener('play', start); el.removeEventListener('pause', stop); el.removeEventListener('ended', stop); };
  }, [audio, offset]);

  const done = Math.min(100, (position / duration) * 100);
  return (
    <div className="wave">
      <div className="bars"><Bars levels={levels} /></div>
      <div className="bars done" style={{ clipPath: `inset(0 ${100 - done}% 0 0)` }}><Bars levels={levels} /></div>
      <input type="range" min={0} max={duration} step={0.01} value={Math.min(position, duration)} aria-label={`Position in ${title}`}
        aria-valuetext={`${position.toFixed(1)} of ${duration.toFixed(1)} seconds`}
        onChange={(e) => { const t = Number(e.target.value); setPosition(t); if (audio.current) audio.current.currentTime = offset + t; }} />
    </div>
  );
}
