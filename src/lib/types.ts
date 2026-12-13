export type Sound = { id: string; slug: string; title: string; durationMs: number; m4aUrl: string; mp4Url: string; imageUrl: string; author: string | null; tags: Tag[] };
export type Tag = { id: string; name: string; imageUrl: string };
