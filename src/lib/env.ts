export function siteUrl(): string {
  const explicit = process.env.SITE_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercel ? `https://${vercel}` : 'http://localhost:3000';
}
export const absolute = (url: string) => new URL(url, siteUrl()).toString();
export const onVercel = () => Boolean(process.env.VERCEL);
