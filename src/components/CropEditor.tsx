'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isCropped, moveEdge, wholeOrFirstPart, type Crop } from '@/lib/crop';
import { MAX_DECODED_SECONDS, MAX_SECONDS } from '@/lib/limits';
import { PauseIcon, PlayIcon } from './icons';
import { BARS, Bars, barsOf, samplesOf, Waveform } from './Waveform';

// GRIP matches --grip in the styles.
const GRIP = 24, WIDE = 72;
const clock = (s: number) => { const t = Math.round(s * 10); return `${Math.floor(t / 600)}:${((t % 600) / 10).toFixed(1).padStart(4, '0')}`; };

/** Choose a part of the picked file and see the result. Nothing leaves the device here. */
export function CropEditor({ file, seconds, clipped = false, plain = false, title, author, onCrop }: { file: File; seconds: number; /** Just taken from a video. */ clipped?: boolean; /** Only the player for the result, when the title is already on the page. */ plain?: boolean; title: string; author: string | null; onCrop: (c: Crop | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (clipped) box.current?.scrollIntoView({ behavior: 'smooth' }); }, [clipped]);
  const audio = useRef<HTMLAudioElement>(null), frame = useRef(0);
  // The whole file, to find the right place. Separate, so it never moves the result's player.
  const listen = useRef<HTMLAudioElement>(null), listenFrame = useRef(0);
  const [head, setHead] = useState(0), [listening, setListening] = useState(false);
  const [crop, setCrop] = useState<Crop>(() => wholeOrFirstPart(seconds));
  const [samples, setSamples] = useState<Float32Array | null>(null);
  const [url, setUrl] = useState<string>(), [isPlaying, setPlaying] = useState(false), [failed, setFailed] = useState(false);
  const cropped = isCropped(crop, seconds), length = crop.end - crop.start;

  useEffect(() => { const u = URL.createObjectURL(file); setUrl(u); return () => URL.revokeObjectURL(u); }, [file]);
  useEffect(() => {
    let live = true;
    // Decoding needs memory for every second, so very long files get a flat waveform.
    if (seconds <= MAX_DECODED_SECONDS) samplesOf(file).then((s) => { if (live) setSamples(s); }, () => {});
    return () => { live = false; };
  }, [file, seconds]);
  useEffect(() => { onCrop(cropped ? crop : null); }, [crop, cropped, onCrop]);
  useEffect(() => () => { cancelAnimationFrame(frame.current); cancelAnimationFrame(listenFrame.current); }, []);

  const all = useMemo(() => barsOf(samples, WIDE), [samples]);
  const part = useMemo(() => barsOf(samples, BARS, crop.start / seconds, crop.end / seconds), [samples, crop, seconds]);

  // Stops exactly at the chosen end; the browser's own time events are too coarse.
  function watch(end: number, start: number) {
    const el = audio.current;
    if (!el) return;
    if (el.currentTime >= end - 0.01) { el.pause(); el.currentTime = start; return; }
    frame.current = requestAnimationFrame(() => watch(end, start));
  }
  function toggle() {
    const el = audio.current!;
    if (!el.paused) { el.pause(); return; }
    listen.current?.pause();
    if (el.currentTime < crop.start || el.currentTime >= crop.end - 0.05) el.currentTime = crop.start;
    el.play().then(() => watch(crop.end, crop.start), (e) => { if (e?.name !== 'AbortError') setFailed(true); });
  }
  function follow() { if (listen.current) setHead(listen.current.currentTime); listenFrame.current = requestAnimationFrame(follow); }
  function toggleListen() {
    const el = listen.current!;
    if (!el.paused) { el.pause(); return; }
    audio.current?.pause();
    el.play().catch((e) => { if (e?.name !== 'AbortError') setFailed(true); });
  }
  function seek(to: number) {
    const t = Math.min(seconds, Math.max(0, to));
    if (listen.current) listen.current.currentTime = t;
    setHead(t);
  }
  function move(edge: 'start' | 'end', to: number) {
    const next = moveEdge(crop, edge, to, seconds);
    apply(next);
  }
  function apply(next: Crop) {
    // Listening starts at the left edge, unless the person taps somewhere else.
    listen.current?.pause();
    seek(next.start);
    cancelAnimationFrame(frame.current);
    audio.current?.pause();
    if (audio.current) audio.current.currentTime = next.start;
    setCrop(next);
  }
  return (
    <div className="crop" ref={box}>
      <div className="crop-head"><span>{clipped ? 'Trim your clip' : 'Choose the part to keep'}</span>{cropped && <button type="button" className="reset" onClick={() => apply(wholeOrFirstPart(seconds))}>Reset</button>}</div>
      {seconds > MAX_SECONDS + 0.5 && <p className="hint">This file is {clock(seconds)} long. Keep up to {MAX_SECONDS} seconds.</p>}
      <div className="crop-wave" onPointerDown={(e) => {
        if (e.target instanceof HTMLInputElement || !e.isPrimary) return;
        const r = e.currentTarget.getBoundingClientRect(), inset = GRIP / 2;
        seek(((e.clientX - r.left - inset) / (r.width - GRIP)) * seconds);
      }}>
        <div className="bars"><Bars levels={all} /></div>
        <div className="bars done" style={{ clipPath: `inset(0 ${100 - (crop.end / seconds) * 100}% 0 ${(crop.start / seconds) * 100}%)` }}><Bars levels={all} /></div>
        <input type="range" className="grip" min={0} max={seconds} step={0.01} value={crop.start} style={{ zIndex: crop.start > seconds / 2 ? 1 : 0 }} aria-label="Start" aria-valuetext={clock(crop.start)} onChange={(e) => move('start', Number(e.target.value))} />
        <input type="range" className="grip" min={0} max={seconds} step={0.01} value={crop.end} aria-label="End" aria-valuetext={clock(crop.end)} onChange={(e) => move('end', Number(e.target.value))} />
        <div className="head-line" style={{ left: `calc(var(--grip) / 2 + (100% - var(--grip)) * ${head / seconds})` }} />
      </div>
      <div className="listen">
        <button type="button" className="play small" aria-label={listening ? 'Pause whole file' : 'Play whole file'} onClick={toggleListen}>{listening ? <PauseIcon /> : <PlayIcon />}</button>
        <span className="time">{clock(head)} / {clock(seconds)}</span>
        <span className="time keeps">Keeps {clock(crop.start)} – {clock(crop.end)}</span>
        <audio ref={listen} src={url} preload="auto" onPlay={() => { setListening(true); cancelAnimationFrame(listenFrame.current); follow(); }} onPause={(e) => { setListening(false); cancelAnimationFrame(listenFrame.current); if (!e.currentTarget.ended) setHead(e.currentTarget.currentTime); }} onEnded={() => { setListening(false); cancelAnimationFrame(listenFrame.current); seek(crop.start); }} />
      </div>

      <div className="crop-head"><span>{plain ? 'How it will sound' : 'How it will look'}</span></div>
      <div className={plain ? undefined : 'card final'}>
        {!plain && <div className="titles"><h2>{title.trim() || 'Your title'}</h2>{author && <p className="author"><span aria-hidden="true">{[...author][0]}</span>Added by {author}</p>}</div>}
        <div className="player">
          <button type="button" className="play" aria-label={isPlaying ? 'Pause preview' : 'Play preview'} onClick={toggle}>{isPlaying ? <PauseIcon /> : <PlayIcon />}</button>
          <Waveform levels={part} audio={audio} start={crop.start} duration={length} title="preview" />
          <span className="time">{clock(length)}</span>
          <audio ref={audio} src={url} preload="auto" onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); cancelAnimationFrame(frame.current); }} onEnded={() => { setPlaying(false); if (audio.current) audio.current.currentTime = crop.start; }} />
        </div>
      </div>
      {failed && <p className="hint">This browser cannot play the file, but you can still upload it.</p>}
    </div>
  );
}
