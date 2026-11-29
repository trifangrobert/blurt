import { q } from './db';
import type { Account, Status } from './roles';

export type Person = Account & { status: Status; sounds: number };
export const DAILY_UPLOADS = 20;
const MAX_PENDING = 100;

export async function statusOf(id: string): Promise<Status | null> {
  return (await q<{ status: Status }>('SELECT status FROM users WHERE id = $1', [id]))[0]?.status ?? null;
}
/** False when too many requests are waiting. Asking twice changes nothing. */
export async function requestAccess(a: Account): Promise<boolean> {
  if (await statusOf(a.id)) return true;
  const rows = await q<{ id: string }>(
    `INSERT INTO users (id, name, contact, picture, status)
     SELECT $1, $2, $3, $4, 'pending' WHERE (SELECT count(*) FROM users WHERE status = 'pending') < ${MAX_PENDING}
     ON CONFLICT (id) DO NOTHING RETURNING id`, [a.id, a.name, a.contact, a.picture]);
  return rows.length > 0 || (await statusOf(a.id)) !== null;
}
export const listPeople = () => q<Person>(
  `SELECT u.id, u.name, u.contact, u.picture, u.status, (SELECT count(*)::int FROM sounds s WHERE s.uploader_id = u.id) AS sounds
   FROM users u ORDER BY (u.status = 'pending') DESC, u.requested_at DESC`);
export const countWaiting = async () => (await q<{ n: number }>(`SELECT count(*)::int AS n FROM users WHERE status = 'pending'`))[0].n;
export async function setStatus(id: string, status: Status): Promise<boolean> {
  return (await q('UPDATE users SET status = $2 WHERE id = $1 RETURNING id', [id, status])).length > 0;
}
export async function removePerson(id: string): Promise<boolean> {
  const removed = (await q('DELETE FROM users WHERE id = $1 RETURNING id', [id])).length > 0;
  await q('DELETE FROM uploads WHERE user_id = $1', [id]);
  await q('DELETE FROM profiles WHERE id = $1', [id]);
  return removed;
}
/** Counts this attempt. False when the person is over the daily limit. */
export async function takeUploadSlot(id: string): Promise<boolean> {
  await q(`DELETE FROM uploads WHERE at < now() - interval '2 days'`);
  return (await q(
    `INSERT INTO uploads (user_id) SELECT $1 WHERE (SELECT count(*) FROM uploads WHERE user_id = $1 AND at > now() - interval '1 day') < ${DAILY_UPLOADS} RETURNING user_id`, [id])).length > 0;
}
