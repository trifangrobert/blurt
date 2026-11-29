import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AccountHeader } from '@/components/AccountHeader';
import { SignIn } from '@/components/SignIn';
import { currentUser } from '@/lib/auth';
import { safeNext } from '@/lib/next';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect(next);
  return (
    <main>
      <AccountHeader title="Sign in" back="/" backLabel="All sounds" />
      <div className="panel">
        <p>Members can like sounds, keep them on all their devices, and ask to add their own. Listening and sharing work without an account.</p>
        <SignIn next={next} />
        <p className="hint"><Link href="/privacy">Privacy</Link></p>
      </div>
    </main>
  );
}
