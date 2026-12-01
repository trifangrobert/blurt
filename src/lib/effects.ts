export const EFFECTS = ['normal', 'fast', 'deep', 'reverse', 'echo'] as const;
export type Effect = (typeof EFFECTS)[number];
/** Speed, which also changes the pitch, like a tape. */
export const SPEED: Partial<Record<Effect, number>> = { fast: 1.4, deep: 0.72 };

const DELAY = 0.22, FEEDBACK = 0.45, TAIL = 1.6, FADE = 0.2;

export function reversed(data: Float32Array): Float32Array<ArrayBuffer> { return new Float32Array(data).reverse(); }
/** Repeats that get quieter, with some time added for the last ones. */
export function echoed(data: Float32Array, rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(data.length + Math.round(TAIL * rate)), delay = Math.round(DELAY * rate), fade = Math.round(FADE * rate);
  out.set(data);
  for (let i = delay; i < out.length; i++) out[i] += out[i - delay] * FEEDBACK;
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}
