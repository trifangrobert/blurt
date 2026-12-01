'use client';
import { useEffect, useRef, useState } from 'react';
import { PauseIcon, PlayIcon, StopIcon } from './icons';
import type { Tap } from './padPlayer';
import { Waveform } from './Waveform';

export type Block = { tap: Tap; color: number };
// Shorter recordings do not fill the strip, so the first taps are not huge.
const WIDTH = 8, LANES = 3;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Puts overlapping sounds below each other. */
function lanes(blocks: Block[], now: number) {
  const ends: number[] = [];
  return blocks.map(({ tap, color }) => {
    const whole = tap.end ?? tap.at + tap.buffer.duration;
    let lane = ends.findIndex((e) => e <= tap.at);
    if (lane < 0) lane = ends.length;
    ends[lane] = whole;
    return { at: tap.at, end: Math.min(whole, now), lane, color };
  });
}

/** While recording: what was tapped so far. `from` is null until the first tap. */
export function Recording({ blocks, from, now, most, onStop }: { blocks: Block[]; from: number | null; now: () => number; most: number; onStop: () => void }) {
  const [at, setAt] = useState(0);
  useEffect(() => { const t = setInterval(() => setAt(now()), 60); return () => clearInterval(t); }, [now]);
  const start = from ?? at, seconds = Math.min(most, Math.max(0, at - start)), span = Math.max(WIDTH, seconds);
  const drawn = lanes(blocks, Math.max(at, start)), rows = Math.max(LANES, ...drawn.map((b) => b.lane + 1));
  return (
    <div className="player mashup">
      <button className="play" aria-label={from === null ? 'Cancel recording' : 'Stop recording'} onClick={onStop}><StopIcon /></button>
      {from === null ? <span className="ready" role="status">Tap a pad to start</span> : (
        <div className="blocks" aria-hidden="true">{drawn.map((b, i) => (
          <i key={i} className={`c${b.color}`} style={{ left: `${((b.at - start) / span) * 100}%`, width: `${(Math.max(0, b.end - b.at) / span) * 100}%`, top: `${(b.lane / rows) * 100}%`, height: `calc(${100 / rows}% - ${rows > 8 ? 0 : 2}px)` }} />
        ))}</div>
      )}
      <span className="time">{clock(seconds)} / {clock(most)}</span>
    </div>
  );
}

/** After recording: the result. */
export function Result({ file, seconds, levels, onPlay }: { file: File; seconds: number; levels: number[]; onPlay: () => void }) {
  const audio = useRef<HTMLAudioElement>(null), [url, setUrl] = useState<string>(), [isPlaying, setPlaying] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => { const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  function toggle() {
    const el = audio.current!;
    if (!el.paused) { el.pause(); return; }
    onPlay();
    el.play().catch((e) => { if (e?.name !== 'AbortError') setFailed(true); });
  }
  return (
    <div className="player mashup">
      <button className="play" aria-label={isPlaying ? 'Pause mashup' : 'Play mashup'} onClick={toggle}>{isPlaying ? <PauseIcon /> : <PlayIcon />}</button>
      <Waveform levels={levels} audio={audio} duration={seconds} title="mashup" />
      <span className="time">{failed ? 'Cannot play' : clock(Math.max(1, Math.round(seconds)))}</span>
      <audio ref={audio} src={url} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    </div>
  );
}
