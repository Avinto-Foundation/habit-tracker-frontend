/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The backend only accepts requests from http://localhost:5173 (CORS), so never
    // quietly move to another port: stop with an error if 5173 is already in use.
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    // Fixed values for tests, so they don't depend on anyone's own .env file.
    env: {
      VITE_API_BASE_URL: 'http://localhost:8000/api',
      VITE_GOOGLE_CLIENT_ID: 'test-client-id.apps.googleusercontent.com',
    },
    css: true,
    // Whole-page accessibility checks (axe) can take more than the default 5 s when
    // every test file runs at once on a slower computer.
    testTimeout: 15_000,
  },
})
