'use client';
import { useEffect, useRef, useState } from 'react';

export const BARS = 44;
const FLAT = Array<number>(BARS).fill(0.12);

/** Loudness per bar, decoded in the browser from the file already in memory. */
async function levelsOf(file: File): Promise<number[]> {
  const audio = await new OfflineAudioContext(1, 1, 22_050).decodeAudioData(await file.arrayBuffer());
  const data = audio.getChannelData(0), out: number[] = [];
  for (let b = 0; b < BARS; b++) {
    let max = 0;
    for (let i = Math.floor((b * data.length) / BARS); i < Math.floor(((b + 1) * data.length) / BARS); i++) max = Math.max(max, Math.abs(data[i]));
    out.push(max);
  }
  const top = Math.max(...out, 0.01);
  return out.map((v) => Math.max(0.12, v / top));
}

function Bars({ levels }: { levels: number[] }) {
  return <>{levels.map((v, i) => <i key={i} style={{ height: `${Math.round(v * 100)}%` }} />)}</>;
}

export function Waveform({ file, audio, duration, title }: { file: File | null; audio: React.RefObject<HTMLAudioElement | null>; duration: number; title: string }) {
  const [levels, setLevels] = useState(FLAT), [position, setPosition] = useState(0);
  const frame = useRef(0);

  useEffect(() => {
    let live = true;
    if (file) levelsOf(file).then((l) => { if (live) setLevels(l); }, () => {});
    return () => { live = false; };
  }, [file]);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    const tick = () => { setPosition(el.currentTime); frame.current = requestAnimationFrame(tick); };
    const start = () => { cancelAnimationFrame(frame.current); tick(); };
    const stop = () => { cancelAnimationFrame(frame.current); setPosition(el.ended ? 0 : el.currentTime); };
    el.addEventListener('play', start); el.addEventListener('pause', stop); el.addEventListener('ended', stop);
    return () => { cancelAnimationFrame(frame.current); el.removeEventListener('play', start); el.removeEventListener('pause', stop); el.removeEventListener('ended', stop); };
  }, [audio]);

  const done = Math.min(100, (position / duration) * 100);
  return (
    <div className="wave">
      <div className="bars"><Bars levels={levels} /></div>
      <div className="bars done" style={{ clipPath: `inset(0 ${100 - done}% 0 0)` }}><Bars levels={levels} /></div>
      <input type="range" min={0} max={duration} step={0.01} value={Math.min(position, duration)} aria-label={`Position in ${title}`}
        aria-valuetext={`${position.toFixed(1)} of ${duration.toFixed(1)} seconds`}
        onChange={(e) => { const t = Number(e.target.value); setPosition(t); if (audio.current) audio.current.currentTime = t; }} />
    </div>
  );
}
