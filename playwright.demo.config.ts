import { defineConfig } from '@playwright/test';

/**
 * Records the Devpost demo video: `npx playwright test -c playwright.demo.config.ts`.
 * It is not part of the test suite. The video lands in `test-results/demo/`,
 * and `tests/demo/make-video.mjs` turns it into an MP4 with captions.
 */
const port = 3100;
const baseURL = `http://localhost:${port}`;
const size = { width: 1280, height: 720 };

export default defineConfig({
  testDir: './tests/demo',
  testMatch: '**/*.demo.ts',
  outputDir: './test-results/demo',
  workers: 1,
  timeout: 600_000,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    browserName: 'chromium',
    viewport: size,
    video: { mode: 'on', size },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: `npm run build && npm run start -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 300_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
