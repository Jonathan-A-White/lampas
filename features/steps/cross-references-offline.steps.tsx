// features/steps/cross-references-offline.steps.tsx — runs features/cross-references-offline.feature: the offline copy (src/data/offlineCopy.ts) keeps a book's cross-reference file, and the Reader draws its
// letters from it with the network failing. The worker is played by its own serveChapter (src/dataCache.ts) over a fake data cache: a chapter or a cross-reference file asked for by fingerprint is answered
// from the cache or from the network; anything else the app asks for is answered as the other features do (the precache).
import '@testing-library/react/dont-cleanup-after-each';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterAll, expect, vi } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { App } from '../../src/App';
import { db } from '../../src/data/db';
import { CANON_INDEX } from '../../src/data/bookIndex';
import { chapterUrl } from '../../src/data/chapter';
import { runOfflineCopy } from '../../src/data/offlineCopy';
import { isVersionedChapter, isVersionedList, isVersionedSermons, isVersionedXrefs, serveChapter } from '../../src/dataCache';
import { clearBus } from '../../src/events/bus';
import { forgetTrail } from '../../src/nav/lastRoute';
import { forgetXrefs, XREF_INDEX } from '../../src/xrefs/load';
import { stubChapterFetch } from '../../tests/support/chapter-fetch';
import { ENGLISH_VOICE, GREEK_VOICE, stubSpeech } from '../../tests/support/fake-speech';
import { closeDatabase } from './close-database';

// jsdom has no scrollIntoView
Element.prototype.scrollIntoView = function scrollIntoView() {};

afterAll(async () => {
  cleanup();
  clearBus();
  vi.unstubAllGlobals();
  await closeDatabase();
});

const hrefOf = (input: RequestInfo | URL | string): string => new URL(input instanceof Request ? input.url : String(input), window.location.origin).href;

/** The data cache, by absolute address: what serveChapter and the offline copy read and write. */
const kept = new Map<string, string>();
const cache = {
  match: async (input: RequestInfo | URL) => (kept.has(hrefOf(input)) ? new Response(kept.get(hrefOf(input))) : undefined),
  put: async (input: RequestInfo | URL, response: Response) => void kept.set(hrefOf(input), await response.text()),
  keys: async () => [...kept.keys()].map((url) => new Request(url)),
  delete: async (input: RequestInfo | URL) => kept.delete(hrefOf(input)),
};
const caches = { open: async () => cache as unknown as Cache };

let online = true;
/** the addresses that found neither a kept copy nor a network */
let unanswered: string[] = [];

const isWorkers = (url: URL): boolean => isVersionedChapter(url) || isVersionedList(url) || isVersionedSermons(url) || isVersionedXrefs(url);

/** A fetch as the page has it under the worker. */
function stubWorker(): void {
  stubChapterFetch();
  const files = globalThis.fetch;
  const network = (async (request: Request) => {
    if (!online) throw new TypeError('Failed to fetch');
    const url = new URL(request.url);
    return files(url.pathname + url.search);
  }) as unknown as typeof fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const href = hrefOf(input);
      if (!isWorkers(new URL(href))) return files(input, init);
      try {
        return await serveChapter(new Request(href), caches, network);
      } catch (error) {
        unanswered.push(new URL(href).pathname);
        throw error;
      }
    }),
  );
}

async function fresh(): Promise<void> {
  cleanup();
  clearBus();
  forgetTrail();
  forgetXrefs();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  kept.clear();
  online = true;
  unanswered = [];
  stubWorker();
  stubSpeech([ENGLISH_VOICE, GREEK_VOICE]);
  await db.open();
  await Promise.all(db.tables.map((table) => table.clear()));
}

const squash = (s: string | null | undefined): string => (s ?? '').replace(/[\s⁠]+/g, ' ').trim();
const verseEl = (n: number): HTMLElement | null => document.querySelector<HTMLElement>(`[data-reader] [data-verse="${n}"]`);
const lettersOf = (root: ParentNode): string[] => Array.from(root.querySelectorAll<HTMLElement>('[data-xref]'), (el) => squash(el.textContent));

const openOffline = async (): Promise<void> => {
  online = false;
  unanswered = [];
  await db.settings.put({ key: 'crossRefs', value: 'on' });
  window.history.replaceState(null, '', '/#/?b=ezr&c=3&view=english&weave=off');
  render(<App />);
  await waitFor(() => expect(verseEl(11)).not.toBeNull());
};

const noError = (): void => {
  expect(document.querySelector('[role="alert"]')).toBeNull();
  expect(document.body.textContent).not.toMatch(/offline|not on this phone|failed to fetch|try again|could not (load|open|be loaded|be fetched)/i);
};

const feature = await loadFeature('features/cross-references-offline.feature');

describeFeature(feature, ({ Scenario }) => {
  Scenario('A book kept with the setting Off draws its letters when it is turned on with no network', ({ Given, When, Then, And }) => {
    Given('Ezra was kept on this phone with Cross-references Off, its file {string} with it', async (_, path: string) => {
      await fresh();
      await db.settings.put({ key: 'crossRefs', value: 'off' });
      const ezra = { ...CANON_INDEX, books: CANON_INDEX.books.filter((b) => b.code === 'ezr') };
      const end = await runOfflineCopy('hbo', { index: ezra, sermons: { sources: [] }, caches, isOnline: () => true, events: new EventTarget() });
      expect(end.failed.filter((url) => url.startsWith('/data/ezr/') || url.startsWith(path))).toEqual([]);
      expect(kept.has(hrefOf(`${path}?v=${XREF_INDEX.books.ezr}`))).toBe(true);
    });
    When('the network fails and Lampas is opened on Ezra 3 in English with Cross-references On', openOffline);
    Then('verse 11 has the letters {string}', async (_, names: string) => {
      await waitFor(() => expect(lettersOf(verseEl(11)!)).toEqual(names.split(', ')));
    });
    And('no error is shown', noError);
  });

  Scenario('With no file kept and the network failing, the chapter reads plain', ({ Given, When, Then, And }) => {
    Given('only the chapter Ezra 3 is on this phone, with no cross-reference file', async () => {
      await fresh();
      const response = await fetch(chapterUrl('ezr', 3));
      expect(response.ok).toBe(true);
      expect([...kept.keys()]).toEqual([hrefOf(chapterUrl('ezr', 3))]);
    });
    When('the network fails and Lampas is opened on Ezra 3 in English with Cross-references On', openOffline);
    Then('verse 11 reads {string}', async (_, words: string) => {
      await waitFor(() => expect(squash(verseEl(11)?.textContent)).toContain(words));
    });
    And('the file {string} was asked for and not answered', async (_, path: string) => {
      await waitFor(() => expect(unanswered).toContain(path));
    });
    And('no letter of cross-references is drawn', () => {
      expect(lettersOf(document)).toEqual([]);
    });
    And('no error is shown', noError);
  });
});
