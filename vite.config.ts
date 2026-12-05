/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { asciiLabPlugin } from './scripts/asciiLabPlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  // asciiLabPlugin only runs on the dev server; the lab page is not a build input.
  plugins: [react(), asciiLabPlugin()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
