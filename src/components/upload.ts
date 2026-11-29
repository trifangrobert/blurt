'use client';
import type { Step } from '@/lib/limits';
import type { Sound } from '@/lib/types';

export type Progress = { label: string; percent: number };
// Where each step starts on the bar. Uploading fills the first part for real.
const UPLOAD_END = 35;
const STEPS: Record<Step, Progress> = {
  reading: { label: 'Reading the sound', percent: 40 },
  card: { label: 'Drawing the card', percent: 50 },
  audio: { label: 'Making the audio', percent: 58 },
  video: { label: 'Making the video', percent: 68 },
  saving: { label: 'Saving', percent: 88 },
};

/** Uploads with progress. XMLHttpRequest, because fetch cannot report upload progress. */
export function uploadSound(data: FormData, onProgress: (p: Progress) => void): Promise<Sound> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let seen = 0, sound: Sound | null = null, error: string | null = null;
    const read = () => {
      const end = xhr.responseText.lastIndexOf('\n') + 1;
      for (const line of xhr.responseText.slice(seen, end).split('\n').filter(Boolean)) {
        const m = JSON.parse(line) as { step?: Step; sound?: Sound; error?: string };
        if (m.step) onProgress(STEPS[m.step]);
        if (m.sound) sound = m.sound;
        if (m.error) error = m.error;
      }
      seen = Math.max(seen, end);
    };
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress({ label: 'Uploading', percent: (e.loaded / e.total) * UPLOAD_END }); };
    xhr.onprogress = () => { if (xhr.status === 200) read(); };
    xhr.onerror = () => reject(new Error('Network error. Check the list below before trying again.'));
    xhr.onload = () => {
      if (xhr.status === 200) {
        read();
        if (sound) { onProgress({ label: 'Done', percent: 100 }); resolve(sound); }
        else reject(new Error(error ?? 'The connection ended early. Check the list below.'));
        return;
      }
      let message = `Failed (${xhr.status})`;
      try { message = (JSON.parse(xhr.responseText) as { error?: string }).error ?? message; } catch {}
      reject(new Error(message));
    };
    xhr.open('POST', '/api/admin/sounds');
    xhr.send(data);
  });
}

/** Length in seconds, or null if this browser cannot tell; the server checks anyway. */
export function durationOf(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement('audio'), url = URL.createObjectURL(file);
    const done = (v: number | null) => { clearTimeout(timer); URL.revokeObjectURL(url); resolve(v); };
    const timer = setTimeout(() => done(null), 5000);
    el.preload = 'metadata';
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : null);
    el.onerror = () => done(null);
    el.src = url;
  });
}
