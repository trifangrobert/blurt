'use client';
import { useEffect, useRef, useState } from 'react';
import { MAX_RECORD_SECONDS } from '@/lib/limits';
import { MicIcon, StopIcon } from './icons';
import { canRecord, record, type Recorder } from './record';
import { Bars } from './Waveform';

const SHOWN = 36, QUIET = Array<number>(SHOWN).fill(0.08), EVERY = 80;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function reason(e: unknown): string {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Blurt is not allowed to use the microphone. Allow it in your browser settings.';
  if (name === 'NotFoundError') return 'No microphone was found.';
  if (name === 'NotReadableError') return 'Another app is using the microphone.';
  return 'Could not record here.';
}

/** Cancelling unmounts this with a new key, which also throws the recording away. */
export function RecordButton({ again, disabled, onStart, onEnd, onFile, onProblem }: {
  again: boolean; disabled: boolean; onStart: () => void; onEnd: () => void; onFile: (f: File) => void; onProblem: (text: string) => void;
}) {
  const [able, setAble] = useState(false), [state, setState] = useState<'idle' | 'asking' | 'on' | 'saving'>('idle');
  const [seconds, setSeconds] = useState(0), [levels, setLevels] = useState(QUIET);
  const recorder = useRef<Recorder | null>(null), gone = useRef(false);
  useEffect(() => { setAble(canRecord()); gone.current = false; return () => { gone.current = true; recorder.current?.discard(); }; }, []);
  useEffect(() => {
    if (state !== 'on') return;
    const began = performance.now();
    const timer = setInterval(() => {
      const passed = (performance.now() - began) / 1000;
      setSeconds(Math.min(passed, MAX_RECORD_SECONDS));
      const now = recorder.current?.level() ?? 0;
      setLevels((l) => [...l.slice(1), Math.max(0.08, now)]);
      if (passed >= MAX_RECORD_SECONDS) stop();
    }, EVERY);
    return () => clearInterval(timer);
  }, [state]);

  function stop() { setState('saving'); recorder.current?.stop(); }
  async function start() {
    setState('asking');
    try {
      const r = await record((file) => {
        recorder.current = null;
        setState('idle'); onEnd();
        if (file) onFile(file); else onProblem('Nothing was recorded. Try again.');
      });
      // Cancelled or left while the browser was asking.
      if (gone.current) return r.discard();
      recorder.current = r;
      setSeconds(0); setLevels(QUIET); setState('on'); onStart();
    } catch (e) {
      if (gone.current) return;
      setState('idle'); onProblem(reason(e));
    }
  }
  if (!able) return null;
  if (state === 'on' || state === 'saving') return (
    <div className="player recording">
      <button type="button" className="play" aria-label="Stop recording" disabled={state === 'saving'} onClick={stop}><StopIcon /></button>
      <div className="wave"><div className="bars done"><Bars levels={levels} /></div></div>
      <span className="time">{clock(seconds)} / {clock(MAX_RECORD_SECONDS)}</span>
    </div>
  );
  return <button type="button" className="btn record" disabled={disabled || state === 'asking'} onClick={start}><MicIcon />{again ? 'Record again' : 'Record with the mic'}</button>;
}
