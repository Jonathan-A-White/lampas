// The service worker's cache of the chapter data (/data/<book>/<n>.json). CacheFirst never asks again, so a deploy that changes the
// data's shape (mw-5r3p30.102 made EnglishChunk.s a list) must change this name: the old cache is dropped on activate and the
// chapters are fetched afresh. Raise DATA_CACHE_VERSION in that deploy.
// A change to ONE chapter's data does not raise it (mw-5r3p30.276): each chapter is kept under /data/<book>/<n>.json?v=<fingerprint>, the
// fingerprint from index.json, so only a chapter whose fingerprint changed is fetched again (serveChapter). Version 3 is that key layout;
// the unkeyed copies of version 2 cannot be told from stale ones and are dropped once. Version 4 (mw-5r3p30.892) is the Hebrew lexicon definitions rewritten
// (no leading colon, no raw cross-reference); the shape is the same, so a reader holding a version 3 chapter still reads it, and the old cache is dropped on activate.
// Version 5 (mw-fnvjof.17.161) is the Old Testament's English-to-Hebrew pairing rebuilt (a '. . .' word joins the chunk before it; 896 chapters' `e` and `g` changed, the shape did not): a reader holding a version 4
// chapter still reads it, and the old cache is dropped on activate so a phone with yesterday's cache fetches every chapter afresh, not only those it opens after index.json's new fingerprints.
import { fetchAnswer } from 'pwa-kit/worker-guard';

export const DATA_CACHE_VERSION = 5;
export const DATA_CACHE = `lampas-data-v${DATA_CACHE_VERSION}`;

/** Deletes every chapter-data cache but the current one (the unversioned 'lampas-data' of the first builds, older versions). */
export async function dropOldDataCaches(caches: Pick<CacheStorage, 'keys' | 'delete'>): Promise<string[]> {
  const old = (await caches.keys()).filter((name) => name.startsWith('lampas-data') && name !== DATA_CACHE);
  await Promise.all(old.map((name) => caches.delete(name)));
  return old;
}

/** A chapter address with the fingerprint the app asks for it by: /data/jhn/1.json?v=0123456789ab (src/data/chapter.ts chapterUrl). */
export const isVersionedChapter = (url: URL): boolean =>
  /^\/data\/[0-9a-z]+\/\d+\.json$/.test(url.pathname) && /^[0-9a-f]{12}$/.test(url.searchParams.get('v') ?? '');

/** A reading ladder list asked for by its fingerprint: /data/ladder/el.json?v=0123456789ab (src/data/chapter.ts ladderUrl); kept and replaced as a chapter is (mw-9ji6ek0.10). */
export const isVersionedLadder = (url: URL): boolean =>
  /^\/data\/ladder\/[a-z]{2}\.json$/.test(url.pathname) && /^[0-9a-f]{12}$/.test(url.searchParams.get('v') ?? '');

/**
 * A Hebrew word list asked for by its fingerprint: /data/lexicon-hbo.json?v=0123456789ab (src/data/chapter.ts listUrl, the fingerprint in index.json `lists`); kept and replaced as a chapter is (mw-fnvjof.17.41).
 * The unversioned address is not matched, so a plain request falls to the cache-first route; the app no longer asks for one.
 */
export const isVersionedList = (url: URL): boolean =>
  /^\/data\/(lexicon|frequency)-hbo\.json$/.test(url.pathname) && /^[0-9a-f]{12}$/.test(url.searchParams.get('v') ?? '');

/**
 * A sermon index book file asked for by its source's fingerprint: /sermons/spurgeon-ccel/rom.json?v=0123456789ab (src/data/sermonIndex.ts sermonBookUrl), or a theme index's: /themes/themes-torrey/rom.json?v=0123456789ab
 * (src/data/themeIndex.ts themeBookUrl, mw-qtu3zvz.4); kept and replaced as a chapter is (mw-qtu3zvz.1). The unversioned address is not matched.
 */
export const isVersionedSermons = (url: URL): boolean =>
  /^\/(sermons|themes)\/[0-9a-z-]+\/[0-9a-z]+\.json$/.test(url.pathname) && /^[0-9a-f]{12}$/.test(url.searchParams.get('v') ?? '');

/**
 * A book's cross-references asked for by its fingerprint: /xrefs/ezr.json?v=0123456789ab (src/xrefs/load.ts xrefBookUrl, the fingerprint in public/xrefs/index.json, which is in the bundle); kept and
 * replaced as a chapter is, so the letters work offline once the book was read with Cross-references On (mw-fnvjof.17.429). The index and a plain address are not matched.
 */
export const isVersionedXrefs = (url: URL): boolean =>
  /^\/xrefs\/[0-9a-z]+\.json$/.test(url.pathname) && url.pathname !== '/xrefs/index.json' && /^[0-9a-f]{12}$/.test(url.searchParams.get('v') ?? '');

/**
 * A Septuagint chapter asked for by its fingerprint: /data-lxx/gen/1.json?v=0123456789ab (src/data/lxxChapter.ts lxxChapterUrl, the fingerprint in /data-lxx/index.json); kept and replaced as a chapter is, so the
 * Reader reads it offline and a changed chapter replaces its old copy (mw-lcv9z3g.6). A plain address is not matched.
 */
export const isVersionedLxxChapter = (url: URL): boolean =>
  /^\/data-lxx\/[0-9a-z]+\/\d+\.json$/.test(url.pathname) && /^[0-9a-f]{12}$/.test(url.searchParams.get('v') ?? '');

/** The Septuagint's index and its Greek lexicon, which carry no fingerprint of their own: the worker asks the network first and keeps the answer, so they stay current and are read offline (mw-lcv9z3g.6). */
export const isLxxPlainFile = (url: URL): boolean => url.pathname === '/data-lxx/index.json' || url.pathname === '/data-lxx/lexicon-grc-lxx.json';

/** The recorded voice's timing files (/data/audio/msb-david/index.json, /data/audio/msb-david/jhn.json): they carry no fingerprint and change when a book is added, so the worker asks the network first and a kept copy answers offline (mw-82lb97i.1). */
export const isAudioTimingsFile = (url: URL): boolean => url.pathname.startsWith('/data/audio/');

/**
 * Answers a versioned chapter request (or a versioned ladder list, Hebrew word list, sermon book file or a book's cross-references: the same rule). A copy kept under the very address is served with no fetch. Otherwise the chapter is fetched once, kept,
 * and every other copy of the same chapter (an older fingerprint) is removed. A refusal is passed on and nothing is kept or removed; with no
 * network (or no answer begun within ANSWER_LIMIT_MS, pwa-kit/worker-guard) the older copy of the chapter is read in the new one's place, rather than nothing.
 */
export async function serveChapter(request: Request, caches: Pick<CacheStorage, 'open'>, fetcher: typeof fetch = fetch): Promise<Response> {
  const cache = await caches.open(DATA_CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const path = new URL(request.url).pathname;
  // Asks for this chapter's copies only (every fingerprint of the path): listing the whole cache after each save made a run quadratic (mw-lcv9z3g.8).
  const others = async () => (await cache.keys(request, { ignoreSearch: true })).filter((key) => new URL(key.url).pathname === path && key.url !== request.url);
  let response: Response;
  try {
    response = await fetchAnswer(request, undefined, fetcher);
  } catch (error) {
    const [older] = await others();
    const stale = older ? await cache.match(older) : undefined;
    if (stale) return stale;
    throw error;
  }
  if (!response.ok) return response;
  await cache.put(request, response.clone());
  await Promise.all((await others()).map((key) => cache.delete(key)));
  return response;
}
