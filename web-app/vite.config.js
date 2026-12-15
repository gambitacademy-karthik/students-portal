import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? (process.env.GITHUB_ACTIONS === 'true' ? '/students-portal/' : '/'),
  plugins: [react()],
  server: {
    fs: {
      allow: [rootDir, resolve(rootDir, '..')],
    },
  },
  build: {
    manifest: 'precache-manifest.json',
    rollupOptions: {
      input: {
        student: resolve(rootDir, 'index.html'),
        coach: resolve(rootDir, 'coach-portal/index.html'),
      },
    },
  },
})
