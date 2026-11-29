import type { Crop } from '@/lib/crop';
import { wav } from '@/lib/wav';

// 30 seconds of stereo at this rate stay under the upload limit, and keep
// everything the final 128 kbit/s audio can hold.
const RATE = 32_000, FADE = 0.005;

/** Cuts the part out in the browser, for files too large to upload whole. */
export async function cutToWav(file: File, crop: Crop): Promise<File> {
  const audio = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await file.arrayBuffer());
  const from = Math.round(crop.start * RATE), to = Math.min(audio.length, Math.round(crop.end * RATE)), fade = FADE * RATE;
  if (to <= from) throw new Error('empty');
  const channels = Array.from({ length: Math.min(2, audio.numberOfChannels) }, (_, k) => {
    const part = audio.getChannelData(k).slice(from, to);
    for (let i = 0; i < Math.min(fade, part.length); i++) { part[i] *= i / fade; part[part.length - 1 - i] *= i / fade; }
    return part;
  });
  return new File([wav(channels, RATE)], 'part.wav', { type: 'audio/wav' });
}
