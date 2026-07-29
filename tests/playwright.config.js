// Minimal Playwright config. Serves index.html via file:// — no dev server needed
// because this repo has no build step; the deployed artifact is the file on disk.
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  testMatch: '*.spec.js',
  reporter: [['list']],
  use: {
    // Reduce noise; the spec sets viewport per-test.
    headless: true,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
