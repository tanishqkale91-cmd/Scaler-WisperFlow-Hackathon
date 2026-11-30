const BUILD_ID = '__BUILD_ID__'
const CACHE_NAME = `bhashini-shell-${BUILD_ID}`
const PRECACHE_URLS = __PRECACHE_URLS__
const INDEX_URL = '__INDEX_URL__'
const CACHE_PREFIX = 'bhashini-shell-'

async function notifyClients(message) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const client of clients) client.postMessage(message)
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    for (const url of PRECACHE_URLS) {
      const response = await fetch(url, { cache: 'reload' })
      if (!response.ok || response.status === 206) throw new Error(`Precache failed: ${url}`)
      await cache.put(url, response)
    }
    await notifyClients({ type: 'PRECACHE_COMPLETE', buildId: BUILD_ID })
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME).map((name) => caches.delete(name)))
    await self.clients.claim()
    await notifyClients({ type: 'PRECACHE_COMPLETE', buildId: BUILD_ID })
  })())
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
  if (event.data?.type === 'CHECK_READY') {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE_NAME)
      const ready = (await Promise.all(PRECACHE_URLS.map((url) => cache.match(url)))).every(Boolean)
      event.source?.postMessage({ type: 'PRECACHE_STATUS', buildId: BUILD_ID, ready })
    })())
  }
})

function isApiPath(pathname) { return pathname === '/api' || pathname.startsWith('/api/') }

async function networkFirstNavigation(request) {
  let timer
  try {
    const response = await Promise.race([
      fetch(request),
      new Promise((_, reject) => { timer = self.setTimeout(() => reject(new Error('navigation timeout')), 3000) }),
    ])
    return response
  } catch {
    const cache = await caches.open(CACHE_NAME)
    return (await cache.match(INDEX_URL)) || Response.error()
  } finally { if (timer) self.clearTimeout(timer) }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME)
  const cached = await cache.match(request)
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok && response.status !== 206) await cache.put(request, response.clone())
  return response
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.pathname === '/sw.js' || isApiPath(url.pathname)) return
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request))
    return
  }
  const isPrecached = PRECACHE_URLS.includes(url.pathname)
  if (isPrecached || url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(request))
})
