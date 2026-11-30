import { MAX_RECORD_SECONDS } from '@/lib/limits';
import { wav } from '@/lib/wav';

// One channel at this rate stays under the upload limit for a full recording.
const RATE = 32_000;
export const canRecord = () => typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

export type Recorder = { stop: () => void; discard: () => void; /** How loud it is now, 0 to 1. */ level: () => number };

/** Browsers record in different formats, some without a length, so it always becomes a WAV. */
async function toWav(blob: Blob): Promise<File> {
  const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer());
  const mono = new Float32Array(Math.min(audio.length, MAX_RECORD_SECONDS * RATE));
  for (let k = 0; k < audio.numberOfChannels; k++) {
    const from = audio.getChannelData(k);
    for (let i = 0; i < mono.length; i++) mono[i] += from[i] / audio.numberOfChannels;
  }
  return new File([wav([mono], RATE)], 'recording.wav', { type: 'audio/wav' });
}

/** Asks for the microphone. `onDone` gets null when nothing usable was recorded; it is not called after discard. */
export async function record(onDone: (file: File | null) => void): Promise<Recorder> {
  // Voice filters would spoil music and noises. Automatic level still helps.
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  const chunks: Blob[] = [];
  let hidden = () => {}, context: AudioContext | null = null, meter: AnalyserNode | null = null, dropped = false;
  const release = () => {
    document.removeEventListener('visibilitychange', hidden);
    // While the microphone is open, iPhones may play sound quietly.
    stream.getTracks().forEach((t) => t.stop());
    context?.close().catch(() => {});
    context = meter = null;
  };
  try {
    const rec = new MediaRecorder(stream);
    const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
    // Phones cut the microphone in the background, so keep what there is.
    hidden = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hidden);
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    // Also when the microphone is taken away, for example by a call.
    rec.onstop = async () => {
      release();
      if (dropped) return;
      const file = await toWav(new Blob(chunks, { type: rec.mimeType })).catch(() => null);
      if (!dropped) onDone(file);
    };
    rec.start(1000);
    // Only for show: recording works without it.
    try {
      context = new AudioContext();
      meter = context.createAnalyser();
      meter.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(meter);
    } catch { meter = null; }
    const data = new Float32Array(1024);
    return {
      stop,
      discard: () => { dropped = true; stop(); release(); },
      level: () => {
        if (!meter) return 0;
        meter.getFloatTimeDomainData(data);
        let max = 0;
        for (const v of data) max = Math.max(max, Math.abs(v));
        // Square root, so normal speech is clearly visible.
        return Math.min(1, Math.sqrt(max));
      },
    };
  } catch (e) { release(); throw e; }
}
