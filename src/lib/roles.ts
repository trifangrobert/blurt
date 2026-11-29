export type Role = 'admin' | 'uploader' | 'pending' | 'declined' | 'none';
export type Status = 'pending' | 'uploader' | 'declined';
export type Account = { id: string; name: string; contact: string; picture: string | null };

export const DEV_ID = 'dev:local';

/** The admin's accounts, from settings. Permanent IDs, never names or emails. */
export function adminIds(githubId: string | undefined, googleId: string | undefined): string[] {
  return [['github', githubId], ['google', googleId]].filter(([, id]) => /^\d+$/.test(id?.trim() ?? '')).map(([provider, id]) => `${provider}:${id!.trim()}`);
}
/** The admin comes only from settings, never from the database. */
export function roleFor(id: string, admins: string[], devEnabled: boolean, status: Status | null): Role {
  if (id === DEV_ID) return devEnabled ? 'admin' : 'none';
  if (admins.includes(id)) return 'admin';
  return status ?? 'none';
}
export const canUpload = (role: Role) => role === 'admin' || role === 'uploader';

/** Only profile pictures from the two sign-in providers are ever shown. */
export function safePicture(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 500) return null;
  try {
    const u = new URL(url);
    const ok = u.hostname === 'avatars.githubusercontent.com' || u.hostname.endsWith('.googleusercontent.com');
    return u.protocol === 'https:' && ok ? u.toString() : null;
  } catch { return null; }
}
