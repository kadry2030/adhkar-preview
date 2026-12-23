/* أذكار المسلم — service worker.
   Precaches the whole app (shell + data) so it opens offline after the first visit.
   Bump CACHE_VERSION whenever the files change; old caches are deleted on activate. */
'use strict';

var CACHE_VERSION = 'v16';
var CACHE = 'adhkar-almuslim-' + CACHE_VERSION;
var BASE = self.registration.scope;
var INDEX = BASE + 'index.html';

var SHELL = [
    './',
    './index.html',
    './style.css',
    './views.css',
    './site.js',
    './extras.js',
    './notify.js',
    './data.js',
    './tap.wav',
    './done.wav',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png',
    './apple-touch-icon.png'
].map(function (p) { return new URL(p, BASE).href; });

self.addEventListener('install', function (event) {
    event.waitUntil((async function () {
        var cache = await caches.open(CACHE);
        await cache.addAll(SHELL);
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

