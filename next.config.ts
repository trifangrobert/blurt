import type { NextConfig } from 'next';

const config: NextConfig = {
  // Chat apps read preview tags without running JavaScript, so metadata must
  // always be in the initial <head>, never streamed.
  htmlLimitedBots: /.*/,
  serverExternalPackages: ['ffmpeg-static', '@electric-sql/pglite'],
  outputFileTracingIncludes: {
    '/api/admin/sounds': ['./node_modules/ffmpeg-static/ffmpeg', './assets/fonts/**/*'],
    '/api/admin/clips': ['./node_modules/ffmpeg-static/ffmpeg', './assets/fonts/**/*', './.yt-dlp/yt-dlp'],
    '/api/youtube-check': ['./node_modules/ffmpeg-static/ffmpeg', './assets/fonts/**/*', './.yt-dlp/yt-dlp'],
    '/api/admin/level': ['./node_modules/ffmpeg-static/ffmpeg', './assets/fonts/**/*'],
    '/api/admin/presets': ['./node_modules/ffmpeg-static/ffmpeg', './assets/fonts/**/*'],
    '/api/admin/rename': ['./node_modules/ffmpeg-static/ffmpeg', './assets/fonts/**/*'],
  },
  outputFileTracingExcludes: { '/*': ['./data/**/*', './.local/**/*', './.pixi/**/*', './phone-test/**/*'] },
  allowedDevOrigins: process.env.DEV_ORIGIN ? [process.env.DEV_ORIGIN] : [],
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ],
    }];
  },
};
export default config;
