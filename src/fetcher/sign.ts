import { createHmac, timingSafeEqual } from 'node:crypto';

const FRESH_MS = 60_000;
export const MIN_SECRET = 32;
const mac = (secret: string, time: string, body: string) => createHmac('sha256', secret).update(`${time}.${body}`).digest('hex');

export function sign(secret: string, body: string, now = Date.now()): Record<string, string> {
  const time = String(now);
  return { 'X-Time': time, 'X-Signature': mac(secret, time, body) };
}
/** Only for what was signed with the secret in the last minute. */
export function signedBy(secret: string, body: string, time: unknown, signature: unknown, now = Date.now()): boolean {
  if (secret.length < MIN_SECRET || typeof time !== 'string' || typeof signature !== 'string' || !/^\d{13}$/.test(time) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  return Math.abs(now - Number(time)) <= FRESH_MS && timingSafeEqual(Buffer.from(signature), Buffer.from(mac(secret, time, body)));
}
