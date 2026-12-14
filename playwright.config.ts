import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/web',
  use: { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }, baseURL: 'http://127.0.0.1:1420', viewport: { width: 1280, height: 800 } },
  webServer: process.env.REALM_TEST_DIST==='1'?undefined:{ command: 'node node_modules/vite/bin/vite.js', url: 'http://127.0.0.1:1420', reuseExistingServer: false },
})
