import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { onVercel } from './env';

type Query = <T>(text: string, params?: unknown[]) => Promise<T[]>;

const SCHEMA = `CREATE TABLE IF NOT EXISTS sounds (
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
)`;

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
  await query(SCHEMA);
  return query;
}

// One connection per process, and survive dev hot reloads.
const g = globalThis as { __blurtDb?: Promise<Query> };
export async function q<T>(text: string, params?: unknown[]): Promise<T[]> {
  g.__blurtDb ??= connect().catch((e) => { g.__blurtDb = undefined; throw e; });
  return (await g.__blurtDb)<T>(text, params);
}
