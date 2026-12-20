import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com",
  "img-src 'self' data: blob: https://cdn.jsdelivr.net https://cdnjs.cloudflare.com",
  "connect-src 'self' https://jchcpqbekeimcdpjlmvi.supabase.co wss://jchcpqbekeimcdpjlmvi.supabase.co",
  "worker-src 'self' blob:",
  "frame-src 'self' data: blob:",
  "media-src 'self' data: blob:",
].join('; ')

// GitHub Pages cannot send response headers, so ship the CSP as a meta tag.
function cspMetaPlugin() {
  return {
    name: 'gambit-inject-csp-meta',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return {
          html,
          tags: [
            {
              tag: 'meta',
              attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy },
              injectTo: 'head-prepend',
            },
          ],
        }
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? (process.env.GITHUB_ACTIONS === 'true' ? '/students-portal/' : '/'),
  plugins: [react(), cspMetaPlugin()],
  server: {
    fs: {
      allow: [rootDir, resolve(rootDir, '..')],
    },
  },
  build: {
    manifest: 'precache-manifest.json',
  },
})
