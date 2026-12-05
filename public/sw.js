/* Serio 2 — service worker
   - App shell: network-first para navegación, stale-while-revalidate para recursos propios.
   - Imágenes de cartas (Scryfall): cache-first con límite.
   - API de Scryfall: network-first con respaldo en caché (para consultar sin conexión). */
const VERSION = 'serio2-v1'
const SHELL = `${VERSION}-shell`
const IMAGES = `${VERSION}-img`
const API = `${VERSION}-api`
const IMG_LIMIT = 400

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(['./', './manifest.webmanifest', './icons/icon-192.png']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length > max) await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)))
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res && (res.ok || res.type === 'opaque')) {
    cache.put(req, res.clone())
    trim(cacheName, IMG_LIMIT)
  }
  return res
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName)
  try {
    const res = await fetch(req)
    if (res && res.ok) cache.put(req, res.clone())
    return res
  } catch (err) {
    const hit = await cache.match(req)
    if (hit) return hit
    throw err
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(req)
  const fresh = fetch(req)
    .then((res) => {
      if (res && res.ok) cache.put(req, res.clone())
      return res
    })
    .catch(() => hit)
  return hit || fresh
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (url.hostname === 'cards.scryfall.io' || url.hostname === 'svgs.scryfall.io') {
    e.respondWith(cacheFirst(req, IMAGES))
    return
  }
  if (url.hostname === 'api.scryfall.com') {
    e.respondWith(networkFirst(req, API))
    return
  }
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req, SHELL).catch(() => caches.match('./')))
    return
  }
  e.respondWith(staleWhileRevalidate(req, SHELL))
})
