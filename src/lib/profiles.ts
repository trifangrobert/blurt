import type { User } from './auth';
import { q } from './db';

const profileId = (u: User) => (u.role === 'admin' ? 'admin' : u.id);

export async function publicName(u: User): Promise<string | null> {
  return (await q<{ name: string }>('SELECT public_name AS name FROM profiles WHERE id = $1', [profileId(u)]))[0]?.name ?? null;
}
export const setPublicName = (u: User, name: string) => q(
  `INSERT INTO profiles (id, public_name) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET public_name = EXCLUDED.public_name`, [profileId(u), name]);
export const clearPublicName = (u: User) => q('DELETE FROM profiles WHERE id = $1', [profileId(u)]);
