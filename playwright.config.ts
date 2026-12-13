import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './flows',
  outputDir: './test-results/playwright',
  use: {
    baseURL: 'http://127.0.0.1:4217',
    locale: 'en-GB',
    timezoneId: 'UTC',
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    colorScheme: 'light',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { viewport: { width: 375, height: 812 } } },
  ],
  webServer: {
    command: 'npm run demo -- --host 127.0.0.1 --port 4217',
    url: 'http://127.0.0.1:4217',
    timeout: 120000,
  },
});
