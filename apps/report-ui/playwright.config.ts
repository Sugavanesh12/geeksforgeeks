import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './test',
  testMatch: '**/*.spec.ts',
  outputDir: '../../test-results/report-ui/browser',
  use: {baseURL: 'http://127.0.0.1:4221', reducedMotion: 'reduce'},
  projects: [
    {name: 'desktop', use: {viewport: {width: 1440, height: 1000}}},
    {name: 'mobile', use: {viewport: {width: 375, height: 812}}}
  ],
  webServer: {
    cwd: '../..',
    command: 'npm run report -- --host 127.0.0.1 --port 4221',
    url: 'http://127.0.0.1:4221',
    timeout: 120000
  }
});
