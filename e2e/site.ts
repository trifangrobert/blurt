/** Same address and password as in serve.mjs. The server only listens on this machine. */
export const SITE = 'http://127.0.0.1:3100';
export const PASSWORD = 'only-for-browser-checks';
/** Where the admin's sign-in is kept for tests that need it. */
export const ADMIN = '.e2e/admin.json';

/** Most popular first, so the first twelve are on the pads in this order. */
export const SOUNDS: { title: string; seconds: number; from: number; to?: number }[] = [
  { title: 'Low', seconds: 0.5, from: 400 },
  { title: 'High', seconds: 0.5, from: 800 },
  { title: 'Sweep', seconds: 2, from: 200, to: 1600 },
  { title: 'A name that is so long that it needs many lines', seconds: 0.5, from: 300 },
  { title: 'Long', seconds: 4, from: 500 },
  ...['Ant', 'Bee', 'Cat', 'Dog', 'Elk', 'Fox', 'Gnu', 'Hen', 'Ibis'].map((title, i) => ({ title, seconds: 0.5, from: 600 + i * 50 })),
];
