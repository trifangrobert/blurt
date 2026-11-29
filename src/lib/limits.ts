// Shared by the browser and the server.
export const MAX_SECONDS = 30;
export const MAX_BYTES = 4 * 1024 * 1024;
export const TOO_LONG = `Sounds can be at most ${MAX_SECONDS} seconds.`;
export type Step = 'reading' | 'audio' | 'card' | 'video' | 'saving';
