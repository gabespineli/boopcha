import { defineConfig } from '@playwright/test'

const baseURL = process.env.TEST_LOCAL_PREVIEW ? 'http://127.0.0.1:3000' : 'http://127.0.0.1:3191'
export default defineConfig({
  testDir: './tests',
  use: { baseURL },
  webServer: process.env.TEST_LOCAL_PREVIEW ? undefined : { command: 'npm run dev -- --hostname 127.0.0.1 --port 3191', url: baseURL },
})
