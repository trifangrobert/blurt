// Shared by the browser and the server.
export const MAX_SECONDS = 30;
/** What the server accepts in one upload. */
export const MAX_BYTES = 4 * 1024 * 1024;
/** Larger files are cut in the browser first. These keep that within a phone's memory. */
export const MAX_PICKED_BYTES = 50 * 1024 * 1024;
export const MAX_DECODED_SECONDS = 15 * 60;
/** Longer than what is kept, so the best part can be chosen. */
export const MAX_RECORD_SECONDS = 60;
export const MAX_MASHUP_SECONDS = 60;
/** YouTube videos up to this long are taken whole. Of longer ones, the last MAX_SECONDS before a moment. */
export const MAX_WHOLE_SECONDS = 120;
export const MAX_TAGS = 3;
export const MAX_TAG_NAME = 24;
export const MAX_PICTURE_BYTES = 20 * 1024 * 1024;
/** A finished sticker. The browser makes them from any picture. */
export const MAX_STICKER_BYTES = 400 * 1024;
export const TOO_LONG = `Sounds can be at most ${MAX_SECONDS} seconds.`;
export type Step = 'reading' | 'audio' | 'card' | 'video' | 'saving';
