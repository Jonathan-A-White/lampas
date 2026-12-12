// tests/e2e/recorded-crossing.spec.ts — a reading David began goes on in David into the next chapter (mw-fnvjof.17.436, src/speech/crossing.ts), on the built app at 390x844: Nehemiah 7 into 8 in Weave
// (Nehemiah 8 has Hebrew words woven into it, Nehemiah 7 none) is still David's: the speaking bar is the recording's, the recording of chapter 8 is what is fetched, and the phone's voice says nothing.
// With Recording on Wi-Fi only and the phone gone on to mobile data between the chapters, the phone's voice reads and says why aloud first, and the line is on screen too.
// The timings are stubs (each verse of Nehemiah 7 a twentieth of a second, of 8 half a second) and the recordings WAVs of silence made here; nothing reaches openbible.com.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { honestSpeech, spoken } from '../support/honest-fakes';
import { shot } from './shot';
import { openUnlocked } from './unlocked';
import { asInstalledApp } from './installed';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.beforeEach(async ({ page }) => asInstalledApp(page));

const numbers = (chapter: number): number[] => (JSON.parse(readFileSync(`public/data/neh/${chapter}.json`, 'utf8')) as { verses: { n: number }[] }).verses.map((v) => v.n);
/** Hebrew words of Nehemiah 8 that Nehemiah 7 has none of: known to him (solid), they are woven into 8 and into no verse of 7, so a reading begun in 7 is English only and 8 is not. */
const lemmasOf = (chapter: number): string[] => (JSON.parse(readFileSync(`public/data/neh/${chapter}.json`, 'utf8')) as { verses: { g: { l: string }[] }[] }).verses.flatMap((v) => v.g.map((w) => w.l));
const wovenInEight = lemmasOf(8).filter((l) => !lemmasOf(7).includes(l)).slice(0, 3);
const TITLE = 0.5;
const EACH = { 7: 0.05, 8: 0.5 } as const;
const audioOf = (chapter: 7 | 8): string => `https://openbible.com/audio/test/neh-${chapter}.wav`;
const durationOf = (chapter: 7 | 8): number => TITLE + numbers(chapter).length * EACH[chapter] + 0.5;

/** A mono 8-bit WAV of `seconds` of silence at 8000 Hz. */
function silence(seconds: number): Buffer {
  const rate = 8000;
  const samples = Math.ceil(seconds * rate);
  const wav = Buffer.alloc(44 + samples, 0x80);
  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36 + samples, 4);
  wav.write('WAVE', 8, 'ascii');
  wav.write('fmt ', 12, 'ascii');
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36, 'ascii');
  wav.writeUInt32LE(samples, 40);
  return wav;
}

const chapterTimings = (chapter: 7 | 8) => ({
  audio: audioOf(chapter),
  duration: durationOf(chapter),
  verses: numbers(chapter).map((n, i) => [n, TITLE + i * EACH[chapter], TITLE + (i + 1) * EACH[chapter]]),
});

/** Serves the stub timings of Nehemiah 7 and 8 and their WAVs; every other request to openbible.com is failed. Returns what was fetched of the recordings. */
async function stubRecording(page: Page): Promise<string[]> {
  const fetched: string[] = [];
  await page.route('**/data/audio/msb-david/index.json', (route) => route.fulfill({ json: { v: 1, edition: 'msb-david', voice: 'David', books: { neh: [7, 8] } } }));
  await page.route('**/data/audio/msb-david/neh.json', (route) => route.fulfill({ json: { v: 1, edition: 'msb-david', book: 'neh', chapters: { '7': chapterTimings(7), '8': chapterTimings(8) } } }));
  await page.route(/^https?:\/\/([a-z0-9-]+\.)*openbible\.com\//, (route) => {
    const url = route.request().url();
    if (url === audioOf(7) || url === audioOf(8)) {
      fetched.push(url);
      return route.fulfill({ status: 200, contentType: 'audio/wav', body: silence(url === audioOf(7) ? durationOf(7) : durationOf(8)) });
    }
    return route.abort('failed');
  });
  return fetched;
}

/** Puts a setting in the app's store through raw IndexedDB, as the app wrote it (the page has been opened once, so the database exists). */
async function keep(page: Page, key: string, value: string): Promise<void> {
  await page.evaluate(
    ([k, v]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('settings', 'readwrite');
          tx.objectStore('settings').put({ key: k, value: v });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    [key, value],
  );
}

const header = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const bar = (page: Page) => page.getByRole('region', { name: 'Speaking', exact: true });
const readingBar = (page: Page) => page.locator('[data-reading-bar]');

/** His Hebrew words, solid, written into the app's own store the moment it is first made (the pattern of tests/e2e/hebrew-reader.spec.ts). */
async function giveHebrewWords(page: Page, lemmas: string[]): Promise<void> {
  const now = Date.now();
  const words = lemmas.map((lemma) => ({ lemma, lemmas: [lemma], gloss: '', lesson: 0, state: 'solid', since: now }));
  await page.addInitScript((words) => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (this: IDBFactory, name: string, version?: number) {
      const request = version === undefined ? open.call(this, name) : open.call(this, name, version);
      if (name !== 'lampas') return request;
      let created = false;
      request.addEventListener('upgradeneeded', (event) => {
        if ((event as IDBVersionChangeEvent).oldVersion === 0) created = true;
      });
      request.addEventListener('success', () => {
        if (!created) return;
        const tx = request.result.transaction(['words'], 'readwrite');
        for (const word of words) tx.objectStore('words').put(word);
      });
      return request;
    } as typeof IDBFactory.prototype.open;
  }, words);
}

/** Opens Nehemiah 7 in Weave under this Bible voice and reads it from the top. */
async function readFromNehemiah7(page: Page, voice: string): Promise<string[]> {
  await giveHebrewWords(page, wovenInEight);
  await openUnlocked(page);
  await honestSpeech(page, { msPerWord: 5 });
  const fetched = await stubRecording(page);
  await page.goto('/');
  await keep(page, 'bibleVoice', voice);
  await page.goto('/#/?b=neh&c=7&view=english&weave=solid');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Nehemiah 7', level: 1 })).toBeVisible();
  await expect(page.locator('[data-verse="2"]')).toBeVisible();
  await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((e) => e.name.endsWith('/data/audio/msb-david/neh.json')))).toBe(true);
  await header(page, 'Read from the top').click();
  await expect(readingBar(page)).toContainText('Reading verse');
  return fetched;
}

test('a reading David began in Nehemiah 7 goes on in David into Nehemiah 8, with Hebrew woven into it: the recording of 8 plays, the phone voice says nothing', async ({ page }) => {
  const fetched = await readFromNehemiah7(page, 'msb-david');
  await expect(bar(page).getByRole('button')).toHaveText(['Previous verse', 'Pause', 'Restart', 'Next verse', 'Stop']);
  // the turn into the next chapter, by itself
  await expect(page.getByRole('heading', { name: 'Nehemiah 8', level: 1 })).toBeVisible({ timeout: 30_000 });
  // Nehemiah 8 shows its Hebrew words woven in (the words that made it ineligible)
  await expect(page.locator('[data-reader] [data-woven]').first()).toBeVisible();
  await expect.poll(() => fetched.includes(audioOf(8)), { timeout: 15_000 }).toBe(true);
  // David is the reader: the recording's bar (its Previous verse, Next verse, Restart), and the line of the reading moves on by itself
  await expect(bar(page).getByRole('button')).toHaveText(['Previous verse', 'Pause', 'Restart', 'Next verse', 'Stop']);
  await expect
    .poll(async () => Number((await readingBar(page).textContent())?.match(/Reading verse (\d+)/)?.[1] ?? 0), { timeout: 15_000 })
    .toBeGreaterThanOrEqual(2);
  await expect(page.locator('[data-reader] [role="status"]')).toHaveCount(0);
  expect(await spoken(page)).toEqual([]);
  await shot(page, 'recorded-crossing-david');
});

test('with Recording on Wi-Fi only and the phone gone on to mobile data between the chapters, the phone voice reads, says why aloud first, and shows the line', async ({ page }) => {
  // a phone that says it is on Wi-Fi, until the test says it has gone on to mobile data
  await page.addInitScript(() => {
    (navigator as unknown as { connection: { type: string } }).connection = { type: 'wifi' };
  });
  await readFromNehemiah7(page, 'msb-david-wifi');
  await expect(bar(page).getByRole('button')).toHaveText(['Previous verse', 'Pause', 'Restart', 'Next verse', 'Stop']);
  await page.evaluate(() => {
    (navigator as unknown as { connection: { type: string } }).connection.type = 'cellular';
  });
  await expect(page.getByRole('heading', { name: 'Nehemiah 8', level: 1 })).toBeVisible({ timeout: 30_000 });
  const line = 'On mobile data Lampas reads in the phone voice. David plays on Wi-Fi.';
  await expect(page.getByRole('status').filter({ hasText: line })).toBeVisible();
  // the line is said aloud before the chapter's first words
  await expect.poll(async () => (await spoken(page)).map((s) => s.text).join(' '), { timeout: 15_000 }).toContain('On mobile data Lampas reads in the phone voice');
  expect((await spoken(page))[0]?.text).toContain('On mobile data');
  await shot(page, 'recorded-crossing-data');
});
