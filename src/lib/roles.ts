export type Role = 'admin' | 'uploader' | 'pending' | 'declined' | 'none';
export type Status = 'pending' | 'uploader' | 'declined';
export type Account = { id: string; name: string; contact: string; picture: string | null };

export const DEV_ID = 'dev:local';

const account = (provider: string, id: string | undefined) => (/^\d+$/.test(id?.trim() ?? '') ? [`${provider}:${id!.trim()}`] : []);
/** The admin's Google account, from settings. The permanent ID, never a name or email. */
export const adminIds = (googleId: string | undefined) => account('google', googleId);
/** Accounts whose sounds are the admin's. GitHub cannot sign in any more; this only recognizes older uploads. */
export const ownerIds = (googleId: string | undefined, oldGithubId: string | undefined) => [...adminIds(googleId), ...account('github', oldGithubId)];
/** Sign-ins from providers that are no longer offered are ignored. */
export const isCurrentAccount = (id: unknown): id is string => typeof id === 'string' && (id.startsWith('google:') || id === DEV_ID);
/** The admin comes only from settings, never from the database. */
export function roleFor(id: string, admins: string[], devEnabled: boolean, status: Status | null): Role {
  if (id === DEV_ID) return devEnabled ? 'admin' : 'none';
  if (admins.includes(id)) return 'admin';
  return status ?? 'none';
}
export const canUpload = (role: Role) => role === 'admin' || role === 'uploader';

/** Only profile pictures from Google are ever shown. */
export function safePicture(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 500) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname.endsWith('.googleusercontent.com') ? u.toString() : null;
  } catch { return null; }
}
