/// <reference lib="webworker" />
// src/sw.ts: the service worker, built by vite-plugin-pwa's injectManifest strategy (vite.config.ts).
// It precaches the build, answers navigations with the cached app page, guards the precache against a
// wrong-typed script or stylesheet (docs/pwa-best-practices.md section 9), and takes over only when a
// window posts {type:'SKIP_WAITING'} after his tap on the Update banner (section 10).
import { addPlugins, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { answerLimit, healPrecache, isGuardedAsset, serveAsset } from 'pwa-kit/worker-guard';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';
import { DATA_CACHE, dropOldDataCaches, isAudioTimingsFile, isLxxPlainFile, isVersionedChapter, isVersionedLadder, isVersionedLxxChapter, isVersionedList, isVersionedSermons, isVersionedXrefs, serveChapter } from './dataCache';
import { isShareRequest, receiveShare } from './share/target';

declare const self: ServiceWorkerGlobalScope;

// A script or stylesheet whose precached copy is not what its extension says is never served from the
// precache. This listener comes BEFORE precacheAndRoute's own, which would otherwise answer first.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'GET' && url.origin === self.location.origin && isGuardedAsset(url.pathname)) {
    event.respondWith(serveAsset(event.request, self.caches));
  }
});

// On activate the entries already poisoned are fetched again (the wrong copy stays until a good one is in hand), and the open windows are
// claimed, so the page's controllerchange tells it the new build is in control.
self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.all([healPrecache(self.caches), dropOldDataCaches(self.caches), self.clients.claim()]));
});

// Share > Lampas from another app POSTs the pictures and words here (the manifest's share_target); they are parked in Dexie and the window opens on
// the Share screen (src/share/target.ts). Registered before the precache's own listener; a GET to the same path is a page load and is not answered here.
self.addEventListener('fetch', (event) => {
  if (isShareRequest(event.request, self.location.origin)) event.respondWith(receiveShare(event.request));
});

// Every request the worker sends to the network is given up when no answer begins within 30 s (pwa-kit/worker-guard), so none holds a new
// worker back: serveChapter and the precache guard set the limit themselves, and each workbox strategy, the precache's too, takes answerLimit.
addPlugins([answerLimit]);

// The precached data/rom/8.json answers for /data/rom/8.json?v=<fingerprint> too: the precache and the index in the bundle come from the same build.
precacheAndRoute(self.__WB_MANIFEST, { ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/] });
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')));

// A chapter of the New Testament data (/data/<book>/<n>.json) is fetched when he first opens it and then kept:
// only the index and Romans 8 are in the precache, so a chapter once read stays readable offline. The cache is
// versioned (src/dataCache.ts): a deploy that changes the data's shape replaces it.
// A chapter is asked for as /data/<book>/<n>.json?v=<fingerprint> (the fingerprint is in index.json): the copy kept under that address is served
// with no fetch, and a chapter whose fingerprint changed is fetched once and replaces its old copy (mw-5r3p30.276).
registerRoute(
  ({ url, request }) => request.method === 'GET' && isVersionedChapter(url),
  ({ request }) => serveChapter(request, self.caches),
);
// A reading ladder list is asked for the same way (/data/ladder/<lang>.json?v=<fingerprint>, the fingerprint in index.json), so a rescored list replaces its old copy (mw-9ji6ek0.10).
registerRoute(
  ({ url, request }) => request.method === 'GET' && isVersionedLadder(url),
  ({ request }) => serveChapter(request, self.caches),
);
// A Hebrew word list (/data/lexicon-hbo.json?v=<fingerprint>, /data/frequency-hbo.json?v=<fingerprint>, the fingerprints in index.json `lists`) is kept the same way: it is not in the precache, and a list asked for plain would be kept as it first came, for good (mw-fnvjof.17.41).
registerRoute(
  ({ url, request }) => request.method === 'GET' && isVersionedList(url),
  ({ request }) => serveChapter(request, self.caches),
);
// A sermon index book file (/sermons/<source>/<book>.json?v=<fingerprint>, the fingerprint in public/sermons/index.json) and a theme index's (/themes/..., public/themes/index.json) are kept the same way. It is not in the precache: it is fetched on first use or by the offline copy.
registerRoute(
  ({ url, request }) => request.method === 'GET' && isVersionedSermons(url),
  ({ request }) => serveChapter(request, self.caches),
);
// A book's cross-references (/xrefs/<book>.json?v=<fingerprint>, the fingerprint in public/xrefs/index.json) are kept the same way (mw-fnvjof.17.429). Not in the precache: the Reader fetches a book's
// file only while Settings > Reading > Cross-references is On, so a reader with it Off never pays a byte.
registerRoute(
  ({ url, request }) => request.method === 'GET' && isVersionedXrefs(url),
  ({ request }) => serveChapter(request, self.caches),
);
// A Septuagint chapter (/data-lxx/<code>/<n>.json?v=<fingerprint>) is kept the same way, so it is read offline and a changed chapter replaces its old copy (mw-lcv9z3g.6). Its index and Greek lexicon have no
// fingerprint of their own, so they go to the network first (a short wait, then the copy kept) and what comes back is kept: a new chapter's fingerprint reaches the phone, and both are read offline.
registerRoute(
  ({ url, request }) => request.method === 'GET' && isVersionedLxxChapter(url),
  ({ request }) => serveChapter(request, self.caches),
);
registerRoute(
  ({ url, request }) => request.method === 'GET' && isLxxPlainFile(url),
  new NetworkFirst({ cacheName: DATA_CACHE, networkTimeoutSeconds: 5, plugins: [answerLimit] }),
);
// The recorded voice's timing files (/data/audio/<edition>/index.json and <book>.json) carry no fingerprint and a book is added to them, so the network is asked first (a short wait, then the copy kept), as for the Septuagint's plain files.
// This comes BEFORE the cache-first rule below, which would keep the first index for ever (mw-82lb97i.1). /data/audio/ is not in the precache (pwa-precache.ts); the publisher's MP3 is never fetched by the worker or kept.
registerRoute(
  ({ url, request }) => request.method === 'GET' && isAudioTimingsFile(url),
  new NetworkFirst({ cacheName: DATA_CACHE, networkTimeoutSeconds: 5, plugins: [answerLimit] }),
);
// Everything else under /data/ (index.json and the Greek lists, which the precache answers first, and a plain request for anything else) is kept as it first came.
registerRoute(
  ({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/data/'),
  new CacheFirst({ cacheName: DATA_CACHE, plugins: [answerLimit] }),
);

// A lemma's own forms (/lemma-forms/<lemma>.json?v=<version>, a word's own paradigm, mw-irpgqi.4) are kept as they first came: the version in the address changes with the chapters.
registerRoute(
  ({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/lemma-forms/'),
  new CacheFirst({ cacheName: DATA_CACHE, plugins: [answerLimit] }),
);

// The wake word's model (/assets/hey-lampas-<hash>.json, about 470 KB; src/handsFree/session.ts, mw-rl10piw.6) is not in the precache, so the app's first download is
// as it was: it is fetched the first time Hands-free is turned On and kept here, so a later start works with no signal. Its name carries the build's hash, so the
// copy kept is served with no fetch; a new model comes under a new name, and keeping it lets the old one go.
const WAKE_CACHE = 'lampas-wake';
const isWakeModel = (url: URL): boolean => url.origin === self.location.origin && /^\/assets\/hey-lampas-[\w-]+\.json$/.test(url.pathname);
registerRoute(
  ({ url, request }) => request.method === 'GET' && isWakeModel(url),
  new CacheFirst({
    cacheName: WAKE_CACHE,
    plugins: [
      answerLimit,
      {
        cacheDidUpdate: async ({ request }) => {
          const cache = await self.caches.open(WAKE_CACHE);
          for (const key of await cache.keys()) if (key.url !== request.url) await cache.delete(key);
        },
      },
    ],
  }),
);

// A tap on the 'Update ready' banner sends {type:'SKIP_WAITING'}: this build takes over at once.
self.addEventListener('message', (event) => {
  const data = event.data as { type?: string } | undefined;
  if (data?.type === 'SKIP_WAITING') void self.skipWaiting();
});
