'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { slugify } from '@/lib/slug';
import type { Sound } from '@/lib/types';
import { AppIcon, type App } from './AppIcon';
import { CloseIcon, GearIcon, HeartIcon, LinkIcon, PauseIcon, PlayIcon, ShareIcon } from './icons';
import { useLikes } from './Likes';
import { Waveform } from './Waveform';

// Only one sound plays at a time.
let playing: HTMLAudioElement | null = null;

async function load(url: string, name: string, type: string): Promise<File> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  return new File([await res.blob()], name, { type });
}
// Chromium refuses to share .m4a as audio/mp4 although canShare() says yes.
// iPhone browsers are WebKit, have no userAgentData, and were tested with audio/mp4.
const m4aType = () => ('userAgentData' in navigator ? 'audio/x-m4a' : 'audio/mp4');
function download(file: File) {
  const a = document.createElement('a'), url = URL.createObjectURL(file);
  a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const short = (n: number) => new Intl.NumberFormat('en', { notation: 'compact' }).format(n);
const many = (n: number, what: string) => `${n.toLocaleString('en')} ${what}${n === 1 ? '' : 's'}`;

const NAMES: Record<App, string> = { whatsapp: 'WhatsApp', messenger: 'Messenger', imessage: 'iMessage', discord: 'Discord' };

/** `full` always shows the fallback options; otherwise they appear after a share attempt. */
export function SoundCard({ sound, full = false, onAuthor, onTag }: { sound: Sound; full?: boolean; onAuthor?: (name: string) => void; onTag?: (id: string) => void }) {
  const likes = useLikes(), liked = likes.liked(sound.id), likeCount = likes.count(sound.id), stats = likes.stats(sound.id);
  const card = useRef<HTMLLIElement>(null), audio = useRef<HTMLAudioElement>(null);
  const [isPlaying, setPlaying] = useState(false), [note, setNote] = useState(''), [tried, setTried] = useState(full);
  const [m4a, setM4a] = useState<File | null>(null), [mp4, setMp4] = useState<File | null>(null);
  const [apple, setApple] = useState(true), [mac, setMac] = useState(false), [near, setNear] = useState(false);

  useEffect(() => {
    setApple(/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent));
    // iPads also say Macintosh, but have a touch screen.
    setMac(/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints < 2);
  }, []);

  // Files must be in memory before the tap: waiting on the network inside the
  // tap handler can make Safari refuse to share.
  useEffect(() => {
    const el = card.current;
    if (!el || near) return;
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      setNear(true);
    }, { rootMargin: '300px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, [near]);
  useEffect(() => {
    if (near && !m4a) load(sound.m4aUrl, `${slugify(sound.title)}.m4a`, m4aType()).then(setM4a, () => setNote('Could not load this sound.'));
  }, [near, m4a, sound]);
  useEffect(() => {
    if ((tried || (mac && near)) && !mp4) load(sound.mp4Url, `${slugify(sound.title)}.mp4`, 'video/mp4').then(setMp4, () => setNote('Could not load the video.'));
  }, [tried, mac, near, mp4, sound]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 8000); return () => clearTimeout(t); }, [note]);

  // Close the fallback when the person taps elsewhere. The delay lets that tap
  // land before the page shifts; a scroll ends in pointercancel, so it is ignored.
  const close = () => { setTried(false); setNote(''); };
  useEffect(() => {
    if (!tried || full) return;
    let timer: ReturnType<typeof setTimeout>;
    const away = (e: PointerEvent) => { if (!card.current?.contains(e.target as Node)) timer = setTimeout(close, 250); };
    document.addEventListener('pointerup', away);
    return () => { clearTimeout(timer); document.removeEventListener('pointerup', away); };
  }, [tried, full]);

  function togglePlay() {
    const el = audio.current!;
    if (!el.paused) { el.pause(); return; }
    if (playing && playing !== el) playing.pause();
    playing = el;
    el.play().catch(() => setNote('Could not play this sound.'));
  }
  // Every play from the beginning counts once it has really been heard, not an
  // accidental tap. Continuing after a pause is the same play.
  const heard = useRef<ReturnType<typeof setTimeout>>(undefined), counted = useRef(false);
  const stopHearing = () => clearTimeout(heard.current);
  useEffect(() => stopHearing, []);
  const hear = useRef(() => {});
  useEffect(() => { hear.current = () => { counted.current = true; likes.heard(sound.id, 'play'); }; });
  function startHearing() {
    stopHearing();
    if (audio.current!.currentTime < 0.1) counted.current = false;
    if (!counted.current) heard.current = setTimeout(() => hear.current(), Math.min(1000, sound.durationMs / 2));
  }
  async function like() {
    if (!likes.signedIn) return likes.ask(sound.id);
    if (!(await likes.toggle(sound.id))) setNote('Could not save your like. Try again.');
  }
  const failed = (e: unknown, file?: File) => {
    const name = e instanceof DOMException ? e.name : '';
    if (name === 'AbortError') return;
    if (name === 'InvalidStateError') return setNote('A share is already open.');
    if (file) { download(file); return setNote('This browser would not share it, so it was downloaded.'); }
    setNote('Sharing failed. Try again.');
  };
  const shared = () => likes.heard(sound.id, 'share');
  // Files are shared alone: WhatsApp gets stuck on audio with text attached.
  function shareFile(file: File | null) {
    if (!file) return setNote('Still loading, try again.');
    const data = { files: [file] };
    if (navigator.canShare?.(data)) navigator.share(data).then(shared, (e) => failed(e, file));
    else { download(file); setNote('Downloaded: this browser cannot share files.'); }
  }
  const link = () => `${location.origin}/s/${sound.slug}`;
  function copy(done = 'Link copied.', then?: () => void) { navigator.clipboard?.writeText(link()).then(() => { setNote(done); then?.(); }, () => setNote(link())) ?? setNote(link()); }
  function shareLink() { if (navigator.share) navigator.share({ url: link() }).then(shared, (e) => failed(e)); else copy(); }

  // A page cannot open a chosen app with a file: it can only open the share
  // panel. So each button sends that app's best format and says what to pick.
  // WhatsApp on Mac shows audio as a document and is not in the share panel, so
  // Macs send video, to be copied and pasted.
  function sendTo(app: App) {
    const name = NAMES[app];
    setTried(true);
    if (app === 'imessage') {
      if (apple && typeof navigator.share === 'function') setNote('Now choose Messages.');
      return shareLink();
    }
    // Discord plays the link itself, see the sound's page. On a computer, pasting is quicker than the share panel.
    if (app === 'discord') {
      if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) { setNote('Now choose Discord.'); return shareLink(); }
      return copy('Link copied. Paste it into Discord.', shared);
    }
    const file = mac ? mp4 : m4a;
    if (file && navigator.canShare?.({ files: [file] })) setNote(mac ? `Choose Copy, then paste into ${name}.` : `Now choose ${name}.`);
    shareFile(file);
  }
  const apps: App[] = apple ? ['whatsapp', 'messenger', 'imessage', 'discord'] : ['whatsapp', 'messenger', 'discord'];

  const seconds = sound.durationMs / 1000;
  const clock = `${Math.floor(Math.round(seconds) / 60)}:${String(Math.max(1, Math.round(seconds)) % 60).padStart(2, '0')}`;

  // Beside the author, or beside the heart when there is none, so it never adds a line.
  const numbers = stats.plays + stats.shares > 0 && (
    <p className="stats">
      {stats.plays > 0 && <span role="img" aria-label={many(stats.plays, 'play')} title={many(stats.plays, 'play')}><PlayIcon />{short(stats.plays)}</span>}
      {stats.shares > 0 && <span role="img" aria-label={many(stats.shares, 'share')} title={many(stats.shares, 'share')}><ShareIcon />{short(stats.shares)}</span>}
    </p>
  );

  return (
    <li className="card" id={`sound-${sound.id}`} ref={card}>
      {sound.tags.length > 0 && <div className="stickers" role="group" aria-label={`Tags of ${sound.title}`}>{sound.tags.map((t) => (onTag
        ? <button key={t.id} aria-label={`Show only ${t.name}`} title={t.name} onClick={() => onTag(t.id)}><img className="sticker" src={t.imageUrl} alt="" /></button>
        : <img key={t.id} className="sticker" src={t.imageUrl} alt={t.name} title={t.name} />))}</div>}
      <div className="head">
        <h2>{full ? sound.title : <Link href={`/s/${sound.slug}`} prefetch={false}>{sound.title}</Link>}</h2>
        {!sound.author && numbers}
        <button className="heart" aria-label={`Like ${sound.title}${likeCount ? `, ${many(likeCount, 'like')}` : ''}`} aria-pressed={liked} onClick={like}>{likeCount > 0 && <span>{likeCount}</span>}<HeartIcon on={liked} /></button>
        {/* Last, so the number of likes cannot push it around. */}
        {likes.canEdit(sound.id) && <Link href={`/s/${sound.slug}/edit`} prefetch={false} className="settings" aria-label={`Edit ${sound.title}`}><GearIcon /></Link>}
      </div>
      {sound.author && <div className="meta">
        {onAuthor
          ? <button className="author" aria-label={`Added by ${sound.author}, show only their sounds`} onClick={() => onAuthor(sound.author!)}><span aria-hidden="true">{[...sound.author][0]}</span><b>Added by {sound.author}</b></button>
          : <p className="author"><span aria-hidden="true">{[...sound.author][0]}</span><b>Added by {sound.author}</b></p>}
        {numbers}
      </div>}
      <div className="player">
        <button className="play" aria-label={`${isPlaying ? 'Pause' : 'Play'} ${sound.title}`} onClick={togglePlay}>{isPlaying ? <PauseIcon /> : <PlayIcon />}</button>
        <Waveform file={m4a} audio={audio} duration={seconds} title={sound.title} />
        <span className="time">{clock}</span>
        <audio ref={audio} src={sound.m4aUrl} preload="none" onPlay={() => setPlaying(true)} onPlaying={startHearing} onPause={() => { setPlaying(false); stopHearing(); }} onEnded={() => { setPlaying(false); stopHearing(); counted.current = false; }} />
      </div>
      <div className="shares" role="group" aria-label={`Share ${sound.title}`}>
        {apps.map((app) => (
          <button key={app} className="app" aria-label={`Share to ${NAMES[app]}`} onClick={() => sendTo(app)}>
            <span className={`tile ${app}`}><AppIcon app={app} /></span>{NAMES[app]}
          </button>
        ))}
        {!apple && <button className="app" aria-label="Share link" onClick={() => { setTried(true); shareLink(); }}><span className="tile"><LinkIcon /></span>Link</button>}
      </div>
      <p className="note" role="status">{note}</p>
      {tried && <div className="fallback">
        <span>Didn’t work?</span>
        {!full && <button className="close" aria-label="Close" onClick={close}><CloseIcon /></button>}
        <button disabled={!m4a} onClick={() => m4a && download(m4a)}>Save audio</button>
        <button disabled={!mp4} onClick={() => mp4 && download(mp4)}>Save video</button>
        <button onClick={() => copy()}>Copy link</button>
      </div>}
    </li>
  );
}
