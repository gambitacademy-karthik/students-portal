const CACHE_NAME = 'gambit-students-portal-v5'
const CACHE_PREFIX = 'gambit-students-portal-'
const APP_BASE_URL = new URL('./', self.location.href)
const APP_SHELL_URL = APP_BASE_URL.href
const BUILD_MANIFEST_URL = new URL('precache-manifest.json', APP_BASE_URL)
const STATIC_URLS = [
  APP_SHELL_URL,
  BUILD_MANIFEST_URL.href,
  new URL('manifest.webmanifest', APP_BASE_URL).href,
  new URL('pwa-192x192.png', APP_BASE_URL).href,
  new URL('pwa-512x512.png', APP_BASE_URL).href,
  new URL('pwa-maskable-512x512.png', APP_BASE_URL).href,
  new URL('apple-touch-icon.png', APP_BASE_URL).href,
  new URL('favicon.ico', APP_BASE_URL).href,
  new URL('favicon-32x32.png', APP_BASE_URL).href,
  new URL('login-background.webp', APP_BASE_URL).href,
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const response = await fetch(BUILD_MANIFEST_URL, { cache: 'no-store' })
      if (!response.ok) {
        throw new Error(`Unable to load the PWA precache manifest: ${response.status}`)
      }

      const manifest = await response.json()
      const studentEntry = manifest['index.html']
      if (!studentEntry) {
        throw new Error('The student app entry is missing from the PWA precache manifest.')
      }

      const assets = new Set()
      function addEntryAssets(entry) {
        if (entry.file) assets.add(entry.file)
        for (const file of [...(entry.css || []), ...(entry.assets || [])]) {
          assets.add(file)
        }
        for (const importedKey of entry.imports || []) {
          const importedEntry = manifest[importedKey]
          if (importedEntry) addEntryAssets(importedEntry)
        }
      }
      addEntryAssets(studentEntry)

      const urls = [
        ...STATIC_URLS,
        ...Array.from(assets, (file) => new URL(file, APP_BASE_URL).href),
      ]
      const cache = await caches.open(CACHE_NAME)
      await Promise.all(
        [...new Set(urls)].map(async (url) => {
          const precacheResponse = await fetch(new Request(url, { cache: 'no-store' }))
          if (!precacheResponse.ok) {
            throw new Error(`Unable to precache ${url}: ${precacheResponse.status}`)
          }
          await cache.put(url, precacheResponse)
        }),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys()
      const previousAppCacheNames = cacheNames.filter(
        (name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME,
      )
      const hadPreviousAppCache = previousAppCacheNames.length > 0

      await Promise.all(previousAppCacheNames.map((name) => caches.delete(name)))
      await self.clients.claim()

      // Existing tabs are still running the old bundle; reload them once so the
      // freshly precached shell and assets take effect without Ctrl+F5.
      if (hadPreviousAppCache) {
        const windowClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        })
        for (const client of windowClients) {
          if (client.frameType === 'top-level') {
            client.navigate(client.url).catch(() => {})
          }
        }
      }
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const requestUrl = new URL(request.url)
  const appPath = new URL(self.registration.scope).pathname

  if (
    request.method !== 'GET' ||
    requestUrl.origin !== self.location.origin ||
    !requestUrl.pathname.startsWith(appPath)
  ) {
    return
  }

  if (request.mode === 'navigate') {
    const appShellPath = new URL(APP_SHELL_URL).pathname
    if (requestUrl.pathname !== appShellPath && requestUrl.pathname !== `${appShellPath}index.html`) {
      return
    }

    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME)
        try {
          const response = await fetch(request.url, { cache: 'no-store' })
          if (response.ok) await cache.put(APP_SHELL_URL, response.clone())
          return response
        } catch {
          return (
            (await cache.match(request)) ||
            (await cache.match(APP_SHELL_URL)) ||
            Response.error()
          )
        }
      })(),
    )
    return
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      const cachedResponse = await cache.match(request)
      if (cachedResponse) return cachedResponse

      const response = await fetch(request)
      if (response.ok && response.type === 'basic') {
        await cache.put(request, response.clone())
      }
      return response
    })(),
  )
})
