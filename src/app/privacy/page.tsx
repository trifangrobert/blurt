import type { Metadata } from 'next';
import Link from 'next/link';
import { BackIcon } from '@/components/icons';

export const metadata: Metadata = { title: 'Privacy' };

export default function Privacy() {
  return (
    <main className="prose">
      <Link href="/" className="to-home"><BackIcon />All sounds</Link>
      <h1>Privacy</h1>
      <p>You can listen to and share sounds without an account. Blurt counts how often each sound is played and shared each day, but not by whom. The server keeps your IP address in memory only, to limit abuse.</p>
      <h2>If you sign in with Google</h2>
      <p>Blurt keeps you signed in with a cookie for up to 14 days. The cookie holds your account ID, name, picture link and email.</p>
      <p>Sounds you like are saved with your account ID, so you see them on all your devices. Everyone sees how many likes a sound has, but not who liked it. You can delete your likes in your profile.</p>
      <p>If you request access to add sounds, those details are also saved so the admin can recognize you. Only the admin sees them. Blurt cannot read your mail or files.</p>
      <h2>If you add sounds</h2>
      <p>Sounds and their titles are public. Your name is shown on them only if you choose a public name, which you can change or hide at any time. The file you uploaded is stored privately, together with your name and account ID. If you crop it, or trim it later, only the part you kept is stored. A recording stays on your device until you add it, and is then stored like an uploaded file. The times of recent uploads are used for a daily limit; they are cleared as newer uploads come in.</p>
      <p>If you paste a YouTube link, your browser loads YouTube’s player, so YouTube sees your visit. When you choose a part, Blurt asks YouTube for it. If you paste a TikTok or Instagram link, Blurt asks TikTok or Instagram for the sound, and your browser does not contact them. Links are not saved, only the time you asked, for a daily limit.</p>
      <h2>Removal</h2>
      <p>When the admin removes your access, your saved details and public name are deleted. Your likes stay until you delete them. Sounds you added may stay, with your name and account ID stored privately. To ask for removal, contact the admin or <a href="https://github.com/trifangrobert/blurt/issues">open an issue</a> without including personal details.</p>
      <p>The site, its database and files are hosted by Vercel and Neon.</p>
    </main>
  );
}
