import { currentUser, devLoginEnabled, type User } from './auth';
import { likeCounts, likedBy, type LikeState } from './likes';

/** What the page needs to draw hearts for this person. */
export async function likeState(known?: User | null): Promise<LikeState> {
  const user = known === undefined ? await currentUser() : known;
  return { signedIn: user !== null, liked: user ? await likedBy(user.id) : [], counts: await likeCounts(), direct: !devLoginEnabled() };
}
