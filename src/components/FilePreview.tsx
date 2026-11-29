'use client';
import { useEffect, useRef, useState } from 'react';
import { PauseIcon, PlayIcon } from './icons';
import { Waveform } from './Waveform';

/** Plays a picked file before it is uploaded. Nothing leaves the device. */
export function FilePreview({ file, seconds }: { file: File; seconds: number }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState<string>(), [isPlaying, setPlaying] = useState(false), [failed, setFailed] = useState(false);
  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  function toggle() {
    const el = audio.current!;
    if (!el.paused) { el.pause(); return; }
    el.play().catch((e) => { if (e?.name !== 'AbortError') setFailed(true); });
  }
  const whole = Math.max(1, Math.round(seconds));
  return (
    <div className="preview">
      <div className="player">
        <button type="button" className="play" aria-label={isPlaying ? 'Pause preview' : 'Play preview'} onClick={toggle}>{isPlaying ? <PauseIcon /> : <PlayIcon />}</button>
        <Waveform file={file} audio={audio} duration={seconds} title="preview" />
        <span className="time">{Math.floor(whole / 60)}:{String(whole % 60).padStart(2, '0')}</span>
        <audio ref={audio} src={url} preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      </div>
      {failed && <p className="hint">This browser cannot play the file, but you can still upload it.</p>}
    </div>
  );
}
