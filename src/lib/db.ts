import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { onVercel } from './env';

type Query = <T>(text: string, params?: unknown[]) => Promise<T[]>;

// Run in order, one statement per query. Every statement is safe to repeat.
const SCHEMA = [`CREATE TABLE IF NOT EXISTS sounds (
  id uuid PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  duration_ms integer NOT NULL,
  m4a_url text NOT NULL,
  mp4_url text NOT NULL,
  image_url text NOT NULL,
  original_key text NOT NULL,
  uploaded_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
)`,
// Null for sounds added before roles existed: only the admin can delete those.
`ALTER TABLE sounds ADD COLUMN IF NOT EXISTS uploader_id text`,
`CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  name text NOT NULL,
  contact text NOT NULL,
  picture text,
  status text NOT NULL CHECK (status IN ('pending', 'uploader', 'declined')),
  requested_at timestamptz NOT NULL DEFAULT now()
)`,
// Attempts, not sounds, so uploading and deleting in a loop still hits the limit.
`CREATE TABLE IF NOT EXISTS uploads (user_id text NOT NULL, at timestamptz NOT NULL DEFAULT now())`,
`CREATE INDEX IF NOT EXISTS uploads_user_at ON uploads (user_id, at)`,
// Names people chose to show publicly. The admin's accounts share the id 'admin'.
`CREATE TABLE IF NOT EXISTS profiles (id text PRIMARY KEY, public_name text NOT NULL)`,
`CREATE TABLE IF NOT EXISTS likes (
  user_id text NOT NULL,
  sound_id uuid NOT NULL REFERENCES sounds (id) ON DELETE CASCADE,
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, sound_id)
)`,
`CREATE INDEX IF NOT EXISTS likes_sound ON likes (sound_id)`,
// Totals per sound and day. Nothing about who.
`CREATE TABLE IF NOT EXISTS counts (
  sound_id uuid NOT NULL REFERENCES sounds (id) ON DELETE CASCADE,
  day date NOT NULL,
  plays integer NOT NULL,
  shares integer NOT NULL,
  PRIMARY KEY (sound_id, day)
)`,
// Sounds from before loudness was evened out are false until the admin remakes them.
`ALTER TABLE sounds ADD COLUMN IF NOT EXISTS leveled boolean NOT NULL DEFAULT false`,
// The audio before that. Kept because messages already sent may play it.
`ALTER TABLE sounds ADD COLUMN IF NOT EXISTS old_m4a_url text`,
// Where its audio and video were before it was trimmed. The trimmed ones are there too, for messages already sent.
`ALTER TABLE sounds ADD COLUMN IF NOT EXISTS old_urls text[] NOT NULL DEFAULT '{}'`,
// Apart from sounds, so they never show up on the main page, in likes or in anyone's list.
`CREATE TABLE IF NOT EXISTS preset_sounds (key text PRIMARY KEY, id uuid NOT NULL, m4a_url text NOT NULL)`,
// Only the admin makes tags. A sound keeps the ids of its own, in the order they were chosen.
`CREATE TABLE IF NOT EXISTS tags (id text PRIMARY KEY, name text NOT NULL, image_url text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
`CREATE UNIQUE INDEX IF NOT EXISTS tags_name ON tags (lower(name))`,
`ALTER TABLE sounds ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 3)`,
// Attempts to get a sound from YouTube. Only when and by whom, never which video.
`CREATE TABLE IF NOT EXISTS clips (id text PRIMARY KEY, user_id text NOT NULL, at timestamptz NOT NULL DEFAULT now(), done boolean NOT NULL DEFAULT false)`,
];

async function connect(): Promise<Query> {
  let query: Query;
  if (process.env.DATABASE_URL) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(process.env.DATABASE_URL);
    query = async <T,>(text: string, params: unknown[] = []) => (await sql.query(text, params)) as T[];
  } else {
    if (onVercel()) throw new Error('DATABASE_URL is not set');
    const { PGlite } = await import('@electric-sql/pglite');
    const dir = path.join(process.cwd(), '.local', 'db');
    mkdirSync(dir, { recursive: true });
    const pg = await PGlite.create(dir);
    query = async <T,>(text: string, params: unknown[] = []) => (await pg.query<T>(text, params)).rows;
  }
  for (const statement of SCHEMA) await query(statement);
  return query;
}

// One connection per process, and survive dev hot reloads.
const g = globalThis as { __blurtDb?: Promise<Query> };
export async function q<T>(text: string, params?: unknown[]): Promise<T[]> {
  g.__blurtDb ??= connect().catch((e) => { g.__blurtDb = undefined; throw e; });
  return (await g.__blurtDb)<T>(text, params);
}
