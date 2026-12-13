import type { Metadata } from 'next';
import Link from 'next/link';
import { Access } from '@/components/Access';
import { AccountHeader } from '@/components/AccountHeader';
import { SignIn } from '@/components/SignIn';
import { UploadForm } from '@/components/UploadForm';
import { currentUser } from '@/lib/auth';
import { circleName, publicName } from '@/lib/profiles';
import { canClip } from '@/lib/clips';
import { canUpload } from '@/lib/roles';
import { listTags } from '@/lib/tags';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Add sounds', robots: { index: false } };

export default async function UploadPage() {
  const user = await currentUser();
  return (
    <main>
      <AccountHeader title="Add sounds" back="/" backLabel="All sounds" profileName={user ? await circleName(user) : undefined} />
      {!user && (
        <div className="panel">
          <p className="lead">Want to add sounds?</p>
          <ol className="steps">
            <li>Sign in with Google.</li>
            <li>Request access.</li>
            <li>Once the admin approves you, come back here to upload.</li>
          </ol>
          <p className="hint">The admin will see your name, picture and email. You don’t need an account to listen or share.</p>
          <SignIn next="/upload" />
          <p className="hint"><Link href="/privacy">Privacy</Link></p>
        </div>
      )}
      {user && !canUpload(user.role) && <Access id={user.id} request={user.request} />}
      {user && canUpload(user.role) && <UploadForm author={await publicName(user)} tags={await listTags()} youtube={canClip()} />}
    </main>
  );
}
