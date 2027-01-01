/** Also used by serve.mjs, which runs one server per suite. They only listen on this machine. */
export const PORTS = { pads: 3100, people: 3101, sounds: 3102 };
/** Each suite that gets sounds from links has its own fetcher, because those do one at a time. */
export const FETCHERS = { pads: 3098, people: 3097, sounds: 3098 };
export const site = (suite: keyof typeof PORTS) => `http://127.0.0.1:${PORTS[suite]}`;
export const SECRET = 'only-for-local-browser-checks-0000000000';
export const GOOGLE = { id: 'e2e-client', secret: 'e2e-secret' };
/** The admin's Google account number in the checks. */
export const ADMIN_SUB = '1000';
/** Where the admin's sign-in is kept for pad tests that need it. */
export const ADMIN = '.e2e/admin.json';
