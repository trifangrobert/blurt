import { currentUser, sameOrigin, type User } from './auth';
import { canUpload } from './roles';

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Every write goes through here: same site, signed in, and the needed role. */
export async function guard(req: Request, need: 'signed-in' | 'uploader' | 'admin'): Promise<User | Response> {
  if (!sameOrigin(req)) return fail('Forbidden', 403);
  const user = await currentUser();
  if (!user) return fail('Sign in first', 401);
  if (need === 'uploader' && !canUpload(user.role)) return fail('You do not have permission to add sounds.', 403);
  if (need === 'admin' && user.role !== 'admin') return fail('Only the admin can do that.', 403);
  return user;
}
