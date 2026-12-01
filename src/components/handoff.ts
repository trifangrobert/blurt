// A file made on one page for the upload form. In memory: too big for other storage.
let waiting: File | null = null;
export const giveFile = (f: File) => { waiting = f; };
export function takeFile(): File | null { const f = waiting; waiting = null; return f; }
