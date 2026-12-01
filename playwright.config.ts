import { defineConfig } from '@playwright/test';
import { SITE } from './e2e/site.ts';

const ci = Boolean(process.env.CI);
export default defineConfig({
  testDir: 'e2e',
  outputDir: '.e2e/results',
  globalSetup: './e2e/seed.ts',
  fullyParallel: true,
  forbidOnly: ci,
  workers: ci ? 2 : 4,
  // A retry that passes is still listed as flaky.
  retries: ci ? 1 : 0,
  // These compare with a real clock, which shared machines cannot keep.
  grepInvert: ci ? /@timing/ : undefined,
  reporter: ci ? [['list'], ['github'], ['html', { outputFolder: '.e2e/report', open: 'never' }]] : [['list']],
  use: {
    baseURL: SITE,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    // Silent: the sound is checked in what was recorded.
    launchOptions: { args: ['--mute-audio'] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: { command: 'node e2e/serve.mjs', url: SITE, timeout: 180_000, reuseExistingServer: false, gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 } },
});
