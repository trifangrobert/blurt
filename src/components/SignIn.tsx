import { devLoginEnabled } from '@/lib/auth';

export function SignIn({ next }: { next: string }) {
  return (
    <>
      {process.env.GOOGLE_CLIENT_ID ? <a className="btn primary" href={`/api/auth/google?next=${encodeURIComponent(next)}`}>Sign in with Google</a> : <p>Sign-in is not set up.</p>}
      {devLoginEnabled() && (
        <form method="post" action="/api/auth/dev">
          <input type="hidden" name="next" value={next} />
          <label>Local test password<input name="password" type="password" autoComplete="current-password" required /></label>
          <button className="btn primary">Sign in</button>
        </form>
      )}
    </>
  );
}
