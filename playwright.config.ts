import { defineConfig } from '@playwright/test';
import { site } from './e2e/site.ts';

const ci = Boolean(process.env.CI);
export default defineConfig({
  outputDir: '.e2e/results',
  preserveOutput: 'failures-only',
  fullyParallel: true,
  forbidOnly: ci,
  workers: ci ? 2 : 4,
  // A retry that passes is still listed as flaky.
  retries: ci ? 1 : 0,
  // These compare with a real clock, which shared machines cannot keep.
  grepInvert: ci ? /@timing/ : undefined,
  reporter: ci ? [['list'], ['github'], ['html', { outputFolder: '.e2e/report', open: 'never' }]] : [['list']],
  use: {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    // Silent: the sound is checked in what was recorded. And without the internet.
    launchOptions: { args: ['--mute-audio', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Each with its own server and data: `pixi run e2e --project=people`.
  projects: [
    { name: 'pads-setup', testDir: 'e2e/pads', testMatch: '*.setup.ts', use: { baseURL: site('pads') } },
    { name: 'pads', testDir: 'e2e/pads', dependencies: ['pads-setup'], use: { baseURL: site('pads') } },
    { name: 'people', testDir: 'e2e/people', use: { baseURL: site('people') } },
    { name: 'sounds', testDir: 'e2e/sounds', timeout: 60_000, use: { baseURL: site('sounds') } },
  ],
  // Answers once all three servers do.
  webServer: { command: 'node e2e/serve.mjs', port: 3099, timeout: 180_000, reuseExistingServer: false, gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 } },
});
