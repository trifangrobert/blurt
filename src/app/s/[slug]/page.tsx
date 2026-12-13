import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BackIcon, Mark } from '@/components/icons';
import { Likes } from '@/components/Likes';
import { SoundCard } from '@/components/SoundCard';
import { absolute } from '@/lib/env';
import { findSound } from '@/lib/catalog';
import { likeState } from '@/lib/likeState';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await findSound((await params).slug);
  if (!s) return { title: 'Not found' };
  const url = absolute(`/s/${s.slug}`), video = absolute(s.mp4Url), size = { width: 1080, height: 1080 };
  // Discord plays a video in the chat, with sound, but not audio. It says who it is when it reads a link.
  const discord = /Discordbot/i.test((await headers()).get('user-agent') ?? '');
  return {
    title: s.title, description: 'Tap to listen', alternates: { canonical: url },
    // og:audio gives iMessage a play button. Never give og:video to anyone but
    // Discord: it wins over the audio and autoplays muted.
    openGraph: {
      title: s.title, description: 'Tap to listen', siteName: 'Blurt', url, type: discord ? 'video.other' : 'website',
      images: [{ url: absolute(s.imageUrl), ...size, type: 'image/jpeg', alt: s.title }],
      ...(discord ? { videos: [{ url: video, secureUrl: video, ...size, type: 'video/mp4' }] } : { audio: [{ url: absolute(s.m4aUrl), type: 'audio/mp4' }] }),
    },
    twitter: discord ? { card: 'player', players: [{ playerUrl: video, streamUrl: video, ...size }] } : { card: 'summary_large_image' },
  };
}

export default async function SoundPage({ params }: Props) {
  const s = await findSound((await params).slug);
  if (!s) notFound();
  return <main><Link href="/" className="to-home"><BackIcon />All sounds</Link><header className="brand"><Mark /><Link href="/" className="wordmark">Blurt</Link></header><Likes state={await likeState()}><ul className="list"><SoundCard sound={s} full /></ul></Likes></main>;
}
