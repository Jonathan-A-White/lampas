// tests/unit/data-fetch-limit.test.ts — every data file the app window fetches is given up on (mw-mr4xgrw.145): a fetch that never answers, or whose body stops half way, ends after chapterWait.giveUpMs,
// nothing of the give-up is kept, and the next call asks the network again.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bookTimingsPending, forgetTimings, loadBookTimings, loadTimingsIndex } from '../../src/data/audioTimings';
import { chapterWait } from '../../src/data/chapterWait';
import { forgetFrequency, loadFrequency } from '../../src/data/frequency';
import { forgetLexicon, loadLexicon } from '../../src/data/lexicon';
import { forgetLemmaForms, loadLemmaForms } from '../../src/data/paradigms/ownForms';
import { SERMON_INDEX } from '../../src/data/sermonIndex';
import { THEME_INDEX } from '../../src/data/themeIndex';
import { XREF_INDEX } from '../../src/data/xrefIndex';
import { loadModel, resetHandsFree } from '../../src/handsFree/session';
import { bundledSources as sermonSources, forgetSermonFiles } from '../../src/sermons/sources/bundled';
import { bundledSources as themeSources, forgetThemeFiles } from '../../src/themes/sources/bundled';
import { forgetXrefs, loadXrefBook } from '../../src/xrefs/load';
import { WAKE_MODEL_FILE } from '../support/fake-wake';
import { cutResponse, STALLS, stalledFetch, watch } from '../support/stalled-fetch';
import { ASYNC_WAIT_MS as timeout } from '../support/timeouts';

const json = (body: string): Response => new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });

const theme = THEME_INDEX.sources[0];
const sermon = SERMON_INDEX.sources[0];
const xrefBook = Object.keys(XREF_INDEX.books)[0];
const TIMINGS = { v: 1, edition: 'msb-david', voice: 'David', books: { jhn: [1] } };

interface Loader {
  name: string;
  load: () => Promise<unknown>;
  /** the body the network gives once it answers */
  file: string;
  /** what the loader gives for that file */
  gives: unknown;
  /** what a give-up looks like: a rejection, or this value */
  givenUp: 'rejects' | { value: unknown };
}

const loaders: Loader[] = [
  { name: 'loadLexicon', load: () => loadLexicon(), file: '{"λόγος":{"g":"word","s":"G3056","c":"noun"}}', gives: { λόγος: { g: 'word', s: 'G3056', c: 'noun' } }, givenUp: 'rejects' },
  { name: 'loadFrequency', load: () => loadFrequency(), file: '[{"strongs":"G2532","lemma":"καί","count":2,"chapters":1,"proper":false}]', gives: [{ strongs: 'G2532', lemma: 'καί', count: 2, chapters: 1, proper: false }], givenUp: 'rejects' },
  { name: 'the audio timings', load: () => loadTimingsIndex(), file: JSON.stringify(TIMINGS), gives: TIMINGS, givenUp: { value: null } },
  { name: 'loadLemmaForms', load: () => loadLemmaForms('λόγος'), file: '{"f":[["λόγος","N-NSM",1,"jhn",1,1]]}', gives: [expect.objectContaining({ form: 'λόγος', code: 'N-NSM' })], givenUp: 'rejects' },
  { name: 'the bundled theme source', load: () => themeSources().find((s) => s.id === theme.id)!.book(theme.books[0]), file: '{"topics":[],"links":[]}', gives: { topics: [], links: [] }, givenUp: 'rejects' },
  { name: 'the bundled sermon source', load: () => sermonSources().find((s) => s.id === sermon.id)!.sermonsInBook!(sermon.books[0]), file: '{"rows":[]}', gives: [], givenUp: 'rejects' },
  { name: 'loadXrefBook', load: () => loadXrefBook(xrefBook), file: '{"1":{}}', gives: { '1': {} }, givenUp: { value: null } },
  { name: "the wake word's model", load: () => loadModel(), file: readFileSync(WAKE_MODEL_FILE, 'utf8'), gives: JSON.parse(readFileSync(WAKE_MODEL_FILE, 'utf8')), givenUp: 'rejects' },
];

const forgetAll = (): void => {
  forgetLexicon();
  forgetFrequency();
  forgetTimings();
  forgetLemmaForms();
  forgetThemeFiles();
  forgetSermonFiles();
  forgetXrefs();
  resetHandsFree();
};

beforeEach(() => {
  forgetAll();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  forgetAll();
});

describe.each(loaders)('$name', ({ load, file, gives, givenUp }) => {
  it.each(STALLS)('gives up when %s, and asks again the next time', async (stall) => {
    let answers = false;
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => (answers ? Promise.resolve(json(file)) : stalledFetch(stall, init?.signal)));
    vi.stubGlobal('fetch', fetchMock);

    const first = watch(load());
    await vi.advanceTimersByTimeAsync(chapterWait.giveUpMs - 1);
    expect(first.state).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    if (givenUp === 'rejects') expect(first.state).toBe('rejected');
    else expect(first).toMatchObject({ state: 'resolved', value: givenUp.value });

    answers = true;
    const asked = fetchMock.mock.calls.length;
    const second = watch(load());
    await vi.advanceTimersByTimeAsync(0);
    await vi.waitFor(() => expect(second.state).toBe('resolved'), { timeout });
    expect(fetchMock.mock.calls.length).toBe(asked + 1);
    expect(second.value).toEqual(gives);
  });
});

describe('what a give-up does not change', () => {
  it('a 200 of HTML for a missing lemma file is still no forms, and is kept', async () => {
    const fetchMock = vi.fn(async () => json('<!doctype html><html></html>'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadLemmaForms('λόγος')).resolves.toEqual([]);
    await expect(loadLemmaForms('λόγος')).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('a body that is not JSON in the audio timings is still remembered for the session', async () => {
    const fetchMock = vi.fn(async () => json('<!doctype html><html></html>'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadTimingsIndex()).resolves.toBeNull();
    await expect(loadTimingsIndex()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

// mw-mr4xgrw.217: a server's 5xx says 'not now', so it is asked for again; a 404 is final.
describe('a timings file the server refuses', () => {
  const BOOK = { v: 1, edition: 'msb-david', book: 'jhn', chapters: { '1': { audio: 'https://example.org/jhn1.mp3', duration: 10, verses: [[1, 0, 10]] } } };
  const refused = (status: number): Response => new Response('', { status });

  it.each([500, 503])('the index answering %i and then 200 is asked for again and read', async (status) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(refused(status)).mockImplementation(async () => json(JSON.stringify(TIMINGS)));
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadTimingsIndex()).resolves.toBeNull();
    await expect(loadTimingsIndex()).resolves.toEqual(TIMINGS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("a book's file answering 503 and then 200 is asked for again and read", async () => {
    let bookAsks = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/index.json')) return json(JSON.stringify(TIMINGS));
      return ++bookAsks === 1 ? refused(503) : json(JSON.stringify(BOOK));
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadBookTimings('jhn')).resolves.toBeNull();
    expect(bookTimingsPending('jhn')).toBe(true);
    await expect(loadBookTimings('jhn')).resolves.toEqual(BOOK);
    expect(bookAsks).toBe(2);
  });

  it('a file answering 404 is asked for once, where one answering 503 is asked for again', async () => {
    const asks = async (status: number): Promise<number> => {
      forgetTimings();
      const fetchMock = vi.fn(async () => refused(status));
      vi.stubGlobal('fetch', fetchMock);
      await loadTimingsIndex();
      await loadTimingsIndex();
      return fetchMock.mock.calls.length;
    };
    expect({ 404: await asks(404), 503: await asks(503) }).toEqual({ 404: 1, 503: 2 });
  });
});

// mw-mr4xgrw.198: a connection that drops half way through a body is not a file that is not JSON.
describe('a body cut off by a dropped connection', () => {
  it.each(loaders.filter((l) => l.name === 'the audio timings' || l.name === 'loadLemmaForms'))('$name asks again the next time', async ({ load, file, gives, givenUp }) => {
    let answers = false;
    const fetchMock = vi.fn(async () => (answers ? json(file) : cutResponse()));
    vi.stubGlobal('fetch', fetchMock);

    const first = watch(load());
    await vi.waitFor(() => expect(first.state).not.toBe('pending'), { timeout });
    if (givenUp === 'rejects') expect(first.state).toBe('rejected');
    else expect(first).toMatchObject({ state: 'resolved', value: givenUp.value });

    answers = true;
    await expect(load()).resolves.toEqual(gives);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
