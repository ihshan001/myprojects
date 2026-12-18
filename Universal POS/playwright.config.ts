import { defineConfig, devices } from 'playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  timeout: 30_000,
  fullyParallel: true,
  reporter: 'list',
  use: { ...devices['Pixel 7'], baseURL: 'http://127.0.0.1:4175', launchOptions: process.env.POS_BROWSER_EXECUTABLE ? { executablePath: process.env.POS_BROWSER_EXECUTABLE } : {}, trace: 'retain-on-failure' },
  webServer: { command: 'npm run build && npm run preview -- --port 4175 --strictPort', url: 'http://127.0.0.1:4175', timeout: 90_000, reuseExistingServer: false },
});
