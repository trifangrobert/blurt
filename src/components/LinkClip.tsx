'use client';
import { useEffect, useRef, useState } from 'react';
import { MAX_WHOLE_SECONDS } from '@/fetcher/part';
import { MAX_SECONDS } from '@/lib/limits';
import { parseInstagram } from '@/lib/instagram';
import { parseTikTok } from '@/lib/tiktok';
import { parseLink, parseTime, showTime } from '@/lib/youtube';
import { SiteIcon } from './AppIcon';
import { ScissorsIcon } from './icons';

type Player = { getCurrentTime?: () => number; getPlayerState?: () => number; getDuration?: () => number; pauseVideo?: () => void; destroy: () => void };
type Api = { Player: new (el: HTMLElement, options: object) => Player };
type WithApi = Window & { YT?: Api; onYouTubeIframeAPIReady?: () => void };

let loading: Promise<Api> | null = null;
/** YouTube's own player. Loaded only once someone pastes a link. */
function api(): Promise<Api> {
  return loading ??= new Promise<Api>((resolve, reject) => {
    const w = window as WithApi, s = document.createElement('script');
    if (w.YT?.Player) return resolve(w.YT);
    w.onYouTubeIframeAPIReady = () => resolve(w.YT!);
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { loading = null; s.remove(); reject(new Error('no player')); };
    document.head.append(s);
  });
}

/** The last seconds before a moment, as far as there are any. */
const before = (end: number) => ({ start: Math.max(0, end - MAX_SECONDS), seconds: Math.min(end, MAX_SECONDS) });
export const isClip = (f: File | null) => Boolean(f && /^(youtube|tiktok|instagram)-/.test(f.name));

/** Paste a link. A TikTok, a reel or a short video is taken whole; in a longer one, watch and clip what was just heard. Cancelling unmounts this with a new key. */
export function LinkClip({ clipped, disabled, onStart, onEnd, onFile, onAgain }: {
  /** The form holds a clip from here. */ clipped: boolean; disabled: boolean; onStart: () => void; onEnd: () => void; onFile: (f: File) => void; onAgain: () => void;
}) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false), [problem, setProblem] = useState('');
  // Where the video is, once it has played. Typed instead when it does not play here.
  const [now, setNow] = useState<number | null>(null), [typed, setTyped] = useState(''), [playable, setPlayable] = useState(true), [taken, setTaken] = useState('');
  // In seconds, known shortly after the link is pasted. For a Short, only once it plays.
  const [length, setLength] = useState<number | null>(null), [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement>(null), player = useRef<Player | null>(null), stop = useRef<AbortController | null>(null);
  const link = parseLink(text), id = link?.id, tiktok = id ? null : parseTikTok(text), reel = id || tiktok ? null : parseInstagram(text), post = tiktok ?? reel, whole = playable && (length === null ? Boolean(link?.short) : length <= MAX_WHOLE_SECONDS);
  const at = whole ? length ?? MAX_WHOLE_SECONDS : playable ? now : parseTime(typed), end = at !== null && at >= 1 ? at : null;

  useEffect(() => () => { stop.current?.abort(); }, []);
  useEffect(() => {
    if (!id || !box.current) return;
    let live = true, timer: ReturnType<typeof setInterval> | undefined;
    const place = document.createElement('div');
    box.current.replaceChildren(place);
    setPlayable(true); setProblem(''); setNow(null); setLength(null); setReady(false); setTyped('');
    const gone = () => { if (live) setPlayable(false); };
    api().then((yt) => {
      if (!live) return;
      player.current = new yt.Player(place, { host: 'https://www.youtube-nocookie.com', videoId: id, width: '100%', height: '100%', playerVars: { hl: 'en', playsinline: 1, rel: 0, start: parseLink(text)!.at }, events: { onError: gone } });
      timer = setInterval(() => {
        // -1 and 5: not played yet. Rounded up, so the moment just heard is inside.
        const p = player.current, state = p?.getPlayerState?.() ?? -1;
        const long = p?.getDuration?.();
        if (long) setLength(Math.round(long));
        if (state !== -1) setReady(true);
        if (state !== -1 && state !== 5) setNow(Math.ceil(p?.getCurrentTime?.() ?? 0));
      }, 200);
    }, gone);
    return () => { live = false; clearInterval(timer); try { player.current?.destroy(); } catch {} player.current = null; };
  }, [id]);

  const { start, seconds } = whole ? { start: 0, seconds: at! } : before(end ?? 0);
  async function take() {
    if (busy || (!post && (!id || end === null))) return;
    player.current?.pauseVideo?.();
    const abort = new AbortController();
    stop.current = abort;
    setBusy(true); setProblem(''); onStart();
    try {
      const res = await fetch('/api/admin/clips', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tiktok ? { tiktok } : reel ? { instagram: reel } : { video: id, start, /* The player rounds the length. */ end: whole ? end! + 1 : end }), signal: abort.signal });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `Failed (${res.status})`);
      const file = new File([await res.blob()], tiktok ? `tiktok-${tiktok.replace('/', '-')}.m4a` : reel ? `instagram-${reel}.m4a` : `youtube-${id}-${end}.m4a`, { type: 'audio/mp4', lastModified: Date.now() });
      setTaken(tiktok ? 'Sound of the TikTok' : reel ? 'Sound of the reel' : whole ? (length === null ? 'Sound of the Short' : `Whole sound, ${showTime(end!)}`) : `Clip ${showTime(start)} – ${showTime(end!)}`);
      onFile(file);
    } catch (e) {
      if (!abort.signal.aborted) setProblem(e instanceof TypeError ? 'Network error. Try again.' : (e as Error).message);
    } finally { if (!abort.signal.aborted) { setBusy(false); onEnd(); } }
  }
  // Enter would send the whole form.
  const enter = (then?: () => void) => (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); then?.(); } };
  return (
    <div className="youtube">
      {clipped && <div className="clipped"><span>{taken}</span><button type="button" className="btn" disabled={disabled} onClick={onAgain}>{post ? 'Back to the link' : whole ? 'Back to the video' : 'Pick another moment'}</button></div>}
      {/* Kept while hidden, so the video is still where it was. */}
      <div className="youtube" hidden={clipped}>
        <label><span className="from">Paste a link<span className="sites"><SiteIcon site="youtube" /><SiteIcon site="tiktok" /><SiteIcon site="instagram" /></span></span><input aria-label="Paste a YouTube, TikTok or Instagram link" inputMode="url" autoCapitalize="off" autoComplete="off" placeholder="https://…" value={text} disabled={disabled || busy} onKeyDown={enter()} onChange={(e) => setText(e.target.value)} /></label>
        {text.trim() && !id && !post && <p className="hint">That is not a link to a YouTube video, a TikTok or a reel.</p>}
        {post && <button type="button" className="btn clip" disabled={disabled || busy} onClick={take}>{busy ? 'Getting the sound…' : 'Get the sound'}</button>}
        {id && <>
          <div className="video" ref={box} hidden={!playable} />
          {!playable && <label>This video does not play here. Type the time where the part you like ends.<input inputMode="text" autoComplete="off" placeholder="1:30" value={typed} disabled={disabled || busy} aria-invalid={typed !== '' && end === null} onKeyDown={enter(take)} onChange={(e) => setTyped(e.target.value)} /></label>}
          <button type="button" className="btn clip" disabled={disabled || busy || end === null} onClick={take}>
            {busy ? (whole ? 'Getting the sound…' : 'Getting your clip…') : whole ? (length === null ? 'Get the sound' : 'Get the whole sound') : end === null ? (!playable ? 'Type a time, then clip it' : length === null && !ready ? 'Loading the video…' : 'Play the video, then clip it') : <><ScissorsIcon />Clip the {start ? 'last' : 'first'} {seconds} {seconds === 1 ? 'second' : 'seconds'}</>}
          </button>
          {end !== null && <p className="range">{whole && length === null ? `Up to ${showTime(end)}` : `${showTime(start)} – ${showTime(end)}`}</p>}
        </>}
        {problem && <p role="alert">{problem}</p>}
      </div>
    </div>
  );
}
