/* أذكار المسلم — service worker.
   Precaches the whole app (shell + data) so it opens offline after the first visit.
   Bump CACHE_VERSION whenever the files change; old caches are deleted on activate. */
'use strict';

var CACHE_VERSION = 'v36';
var CACHE = 'adhkar-almuslim-' + CACHE_VERSION;
var BASE = self.registration.scope;
var INDEX = BASE + 'index.html';

var SHELL = [
    './',
    './index.html',
    './style.css',
    './views.css',
    './site.js',
    './share-card.js',
    './share-noto-naskh.woff2',
    './share-noto-kufi.woff2',
    './extras.js',
    './adhan.js',
    './adhan.mp3',
    './notify.js',
    './data.js',
    './tap.wav',
    './done.wav',
    './cheer.mp3',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png',
    './apple-touch-icon.png'
].map(function (p) { return new URL(p, BASE).href; });

self.addEventListener('install', function (event) {
    event.waitUntil((async function () {
        var cache = await caches.open(CACHE);
        /* cache: 'reload' — من غيرها الـ precache بياخد الملفات من كاش الـ HTTP بتاع
           المتصفح (GitHub Pages بيدّي max-age=600)، فالمتصفح بيفضل على نسخة قديمة
           حتى بعد ما الـ service worker الجديد يتثبت. */
        await cache.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', function (event) {
    event.waitUntil((async function () {
        var keys = await caches.keys();
        await Promise.all(keys.map(function (key) {
            if (key.indexOf('adhkar-almuslim-') === 0 && key !== CACHE) {
                return caches.delete(key);
            }
            return null;
        }));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', function (event) {
    var request = event.request;
    if (request.method !== 'GET') return;

    var url;
    try { url = new URL(request.url); } catch (e) { return; }
    if (url.origin !== self.location.origin) return;

    /* Pages: network first, so a fresh deploy shows up; cache when the network is gone. */
    if (request.mode === 'navigate') {
        event.respondWith((async function () {
            try {
                var fresh = await fetch(request);
                if (fresh && fresh.ok) {
                    var c = await caches.open(CACHE);
                    c.put(INDEX, fresh.clone());
                }
                return fresh;
            } catch (e) {
                var cache = await caches.open(CACHE);
                var hit = await cache.match(INDEX) || await cache.match(BASE);
                return hit || Response.error();
            }
        })());
        return;
    }

    /* أسعار الزكاة: الشبكة الأول، والكاش لو النت قطع — عشان السعر يبان طازة،
       ولو مفيش نت الصفحة تفضل على آخر سعر محفوظ وبتقول تاريخه. */
    if (url.pathname.indexOf('zakat-prices.json') !== -1) {
        event.respondWith((async function () {
            var cache = await caches.open(CACHE);
            try {
                var fresh = await fetch(request, { cache: 'no-store' });
                if (fresh && fresh.ok) {
                    cache.put(request, fresh.clone());
                    return fresh;
                }
                throw new Error('bad response');
            } catch (e) {
                var hit = await cache.match(request, { ignoreSearch: true });
                return hit || Response.error();
            }
        })());
        return;
    }

    /* Everything else: cache first, refreshed in the background when online. */
    event.respondWith((async function () {
        var cache = await caches.open(CACHE);
        var hit = await cache.match(request, { ignoreSearch: true });
        if (hit) {
            fetch(request).then(function (r) {
                if (r && r.ok) cache.put(request, r.clone());
            }).catch(function () {});
            return hit;
        }
        try {
            var res = await fetch(request);
            if (res && res.ok) cache.put(request, res.clone());
            return res;
        } catch (e) {
            return (await cache.match(INDEX)) || Response.error();
        }
    })());
});

