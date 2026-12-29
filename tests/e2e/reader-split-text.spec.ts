import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ROW_PASSAGE_MIN, TEXT_LINE } from '../../src/reader/split/splitSize';
import { drag } from '../support/gesture';
import { shot } from './shot';
import { handleRow } from './dock-row';
import { keepSettings } from './keep-settings';
import { afterRealFrames, keepRealFrames } from '../support/settled';
import { openUnlocked } from './unlocked';
import { openVerseView } from './verse-view';

// The Reader split, the second text (mw-5r3p30.1130, docs/design/reader-split.md 'A text pane' and 'The Link'): the Verse view's Tools line ends with Split, which opens the sheet 'Beside Genesis 14'; a text
// chosen there docks beside the passage with its handle row (the text's name, Link, Close), the two panes kept on the same verse as either scrolls (Lampas's verse number, by the Septuagint's own
// where it differs), a verse the text lacks as a muted row, a word tap over both panes, and the name swapping the text. public/data-lxx ships no chapter in the gate: the Septuagint's files are the fixtures
// of tests/fixtures/data-lxx answered by route, Genesis 14 being the fixture of Genesis 1 renumbered (as tutor-door-overlays.spec.ts does for Genesis 13), and the passage is the Hebrew (Settings > Old Testament in Greek Off).
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

// the gesture helpers time a drag on the page's clock, so it is installed before the page opens
test.beforeEach(async ({ page }) => {
  await keepRealFrames(page);
  await page.clock.install();
  await page.route('**/data-lxx/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/data-lxx\//, '');
    let body = readFileSync(`tests/fixtures/data-lxx/${/^(gen\/1[45]|ezr\/[12])\.json$/.test(path) ? 'gen/1.json' : path}`, 'utf8');
    if (path === 'index.json') {
      const index = JSON.parse(body) as { books: { code: string; chapters: number; verses: number[]; fingerprints: string[]; lampasChapters: number[][] }[] };
      const gen = index.books.find((b) => b.code === 'gen')!;
      gen.chapters = 15;
      gen.verses = Array.from({ length: 15 }, () => 24);
      gen.fingerprints = Array.from({ length: 15 }, () => gen.fingerprints[0]);
      gen.lampasChapters = Array.from({ length: 15 }, (_, i) => [i + 1]);
      // Ezra 1 and 2 the same way (the parted split's Link turned on beside Ezra, mw-fnvjof.17.377)
      index.books.push({ ...gen, code: 'ezr', name: 'Ezra', chapters: 2, verses: [11, 11], fingerprints: [gen.fingerprints[0], gen.fingerprints[0]], lampasChapters: [[1], [2]], lampas: 'ezr' } as typeof gen);
      body = JSON.stringify(index);
    } else if (/^(gen\/1[45]|ezr\/[12])\.json$/.test(path)) {
      const code = path.slice(0, 3);
      const n = Number(/(\d+)\.json$/.exec(path)![1]);
      const chapter = JSON.parse(readFileSync('tests/fixtures/data-lxx/gen/1.json', 'utf8')) as { chapter: number; verses: { n: number; ref: { book: string; chapter: number; verse: number } }[] };
      chapter.chapter = n;
      chapter.verses = chapter.verses.filter((v) => v.n <= (code === 'gen' ? 24 : 11));
      for (const v of chapter.verses) v.ref = { book: code, chapter: n, verse: v.n };
      body = JSON.stringify(chapter);
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });
});

const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#e8dcc0"/></svg>`;
const dock = (page: Page) => page.locator('[data-dock]');
const link = (page: Page) => page.locator('[data-dock-handle]').getByRole('button', { name: 'Link', exact: true });

/** The verse at the top of a scroll box: the first of its `item`s whose bottom is more than half a line below the box's top, and how far its top is from the box's. */
const topOf = (page: Page, box: string, item: string, attr: string) =>
  page.evaluate(
    ([b, i, a]) => {
      const el = document.querySelector(b)!;
      const top = el.getBoundingClientRect().top;
      for (const row of Array.from(el.querySelectorAll<HTMLElement>(i))) {
        const r = row.getBoundingClientRect();
        if (r.bottom > top + 12) return { n: Number(row.getAttribute(a)), offset: Math.round(r.top - top) };
      }
      return null;
    },
    [box, item, attr],
  );
const passageTop = (page: Page) => topOf(page, '[data-reader]', '[data-verse]', 'data-verse');
const dockTop = (page: Page) => topOf(page, '[data-dock-body]', '[data-dock-verse]', 'data-dock-verse');

/**
 * Scrolls a box as a user's scroll does (the scroll event follows): `item` number `n` to the box's top. One scroll is not a place on a loaded host: the fonts and the text arrive late and the rows
 * above `n` change height, so the row is put on the top again at every look until two looks in a row find it there with nothing left to move (mw-fnvjof.17.345). A box that cannot take the row
 * higher (its end) counts as there once the row is in view. A row not drawn yet (a chapter's heading is up before its verses) is waited for (mw-fnvjof.17.558).
 */
async function scrollTo(page: Page, box: string, item: string, n: number): Promise<void> {
  const putOnTop = () =>
    page.evaluate(
      ([b, sel, verse]) => {
        const el = document.querySelector(b)!;
        const row = el.querySelector(sel.replace('{n}', String(verse)));
        if (!row) return { gap: 'no row yet', held: false };
        const gap = row.getBoundingClientRect().top - el.getBoundingClientRect().top;
        const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
        if (Math.abs(gap) > 1) el.scrollTop += gap;
        return { gap: Math.round(gap), held: Math.abs(gap) <= 1 || (atEnd && row.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom + 1) };
      },
      [box, item, n] as const,
    );
  let steady = 0;
  await expect
    .poll(
      async () => {
        const { gap, held } = await putOnTop();
        steady = held ? steady + 1 : 0;
        return steady >= 2 ? 'on top and still' : `looked ${steady} times, the gap was ${gap}`;
      },
      { message: `${item.replace('{n}', String(n))} is on top of ${box} and the page has stopped moving` },
    )
    .toBe('on top and still');
}
const scrollPassage = (page: Page, n: number) => scrollTo(page, '[data-reader]', '[data-verse="{n}"]', n);
const scrollDock = (page: Page, n: number) => scrollTo(page, '[data-dock-body]', '[data-dock-verse="{n}"]', n);

/** Opens the Verse view of verse `n` of a chapter and taps Split in its Tools line: the sheet 'Beside <chapter>'. */
async function openChooser(page: Page, url: string, n: number, title: string) {
  await page.goto(url);
  await expect(page.locator(`[data-verse="${n}"]`)).toBeAttached();
  const view = await openVerseView(page, n);
  const tools = view.getByRole('group', { name: 'Tools' });
  const split = tools.getByRole('button', { name: 'Split', exact: true });
  await expect(split).toBeVisible();
  // Split stands right after Timeline in the Tools line (Copy, Share, Maps, Timeline, Split, Memorize, Sermons), not last
  const labels = await tools.getByRole('button').evaluateAll((buttons) => buttons.map((b) => b.textContent?.trim() ?? ''));
  const at = labels.indexOf('Split');
  expect(at).toBeGreaterThan(0);
  expect(labels[at - 1]).toBe('Timeline');
  await split.click();
  const sheet = page.getByRole('dialog', { name: `Beside ${title}` });
  await expect(sheet).toBeVisible();
  return { view, sheet };
}

/** Genesis 14:15, Split, Septuagint · Greek: the Greek docked beside the Hebrew. */
async function dockTheGreek(page: Page) {
  await openUnlocked(page);
  const { view, sheet } = await openChooser(page, '/#/?b=gen&c=14', 15, 'Genesis 14');
  await sheet.getByRole('button', { name: /^Septuagint · Greek/ }).click();
  await expect(sheet).toBeHidden();
  await expect(view).toBeHidden();
  await expect(dock(page)).toBeVisible();
  await expect(page.locator('[data-dock-verse="15"]')).toBeAttached();
}

test('Split on the Verse view of Genesis 14:15 opens "Beside Genesis 14" with Hebrew, English, Septuagint · Greek, Septuagint · English and A map, each with whose it is', async ({ page }) => {
  await openUnlocked(page);
  const { sheet } = await openChooser(page, '/#/?b=gen&c=14', 15, 'Genesis 14');
  const rows = sheet.getByRole('button').filter({ hasNotText: /^Close$|^Done$/ });
  await expect(sheet.getByRole('button', { name: /^Hebrew/ })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^English\s*Berean Standard Bible$/ })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^Septuagint · Greek\s*Swete's edition$/ })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^Septuagint · English\s*Brenton's translation$/ })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^A map\s*Maps for Genesis 14 · \d+$/ })).toBeVisible();
  // in that order, A map last
  const names = await rows.evaluateAll((buttons) => buttons.map((b) => (b.textContent ?? '').trim().split(/\s{2,}|\n/)[0]));
  expect(names.filter((n) => /^(Hebrew|English|Septuagint · Greek|Septuagint · English|A map)/.test(n)).map((n) => n.split(/Westminster|Berean|Swete|Brenton|Maps for/)[0].trim())).toEqual(['Hebrew', 'English', 'Septuagint · Greek', 'Septuagint · English', 'A map']);
  await shot(page, 'reader-split-chooser');
});

test('Split on Romans 8:28 offers Greek and English (the Majority Standard Bible), and A map when Romans 8 has maps', async ({ page }) => {
  await openUnlocked(page);
  const { view, sheet } = await openChooser(page, '/#/?b=rom&c=8', 28, 'Romans 8');
  await expect(sheet.getByRole('button', { name: /^Greek/ })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^English\s*Majority Standard Bible$/ })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^Hebrew|^Septuagint/ })).toHaveCount(0);
  const hasMaps = (await view.getByRole('button', { name: /^Maps · \d+$/ }).count()) > 0;
  await expect(sheet.getByRole('button', { name: /^A map/ })).toHaveCount(hasMaps ? 1 : 0);
});

test('Septuagint · Greek docks the Greek at Half beside the Hebrew: its handle row names it, Link is pressed, Close at the right; Greek 15 is the dock\'s top verse and verse 15 the passage\'s', async ({ page }) => {
  await dockTheGreek(page);
  const handle = page.locator('[data-dock-handle]');
  await expect(handle.locator('[data-dock-title]')).toHaveText('Septuagint · Greek');
  await expect(link(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(handle.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
  const [row, title, close] = [(await handle.boundingBox())!, (await handle.locator('[data-dock-title]').boundingBox())!, (await handle.getByRole('button', { name: 'Close', exact: true }).boundingBox())!];
  expect(title.x).toBeLessThan(row.x + row.width / 2);
  expect(close.x).toBeGreaterThan(row.x + row.width / 2);
  const reader = (await page.locator('[data-reader-box]').boundingBox())!;
  const at = (await dock(page).boundingBox())!;
  expect(Math.abs(at.height - reader.height / 2)).toBeLessThanOrEqual(10);
  // the dock draws Swete's Greek: Greek letters in the dock; the passage is Genesis 14 as the Reader opens it (the Berean English of the Hebrew)
  await expect(page.locator('[data-dock-verse="15"]')).toContainText(/[Ͱ-Ͽἀ-῿]/);
  await expect(page.locator('[data-reader] [data-verse="15"]')).toContainText('During the night');
  await expect.poll(async () => (await dockTop(page))?.n).toBe(15);
  await expect.poll(async () => (await passageTop(page))?.n).toBe(15);
  await shot(page, 'reader-split-linked');
});

test('Link on: the passage leads and the Greek follows within a line, the Greek leads and the passage follows, and the follower never scrolls the leader back', async ({ page }) => {
  await dockTheGreek(page);
  await scrollPassage(page, 18);
  await expect.poll(async () => (await dockTop(page))?.n).toBe(18);
  expect(Math.abs((await dockTop(page))!.offset)).toBeLessThanOrEqual(30);
  // the leader stays where it was put: still on 18, at the same place
  const led = await passageTop(page);
  await afterRealFrames(page);
  expect(await passageTop(page)).toEqual(led);

  await scrollDock(page, 20);
  await expect.poll(async () => (await passageTop(page))?.n).toBe(20);
  const dockLed = await dockTop(page);
  await afterRealFrames(page);
  expect(await dockTop(page)).toEqual(dockLed);
  expect((await passageTop(page))!.n).toBe(20);
});

test('Link off: each pane scrolls alone; pressing Link again brings the dock to the passage\'s top verse', async ({ page }) => {
  await dockTheGreek(page);
  await link(page).click();
  await expect(link(page)).toHaveAttribute('aria-pressed', 'false');
  const before = await passageTop(page);
  await scrollDock(page, 20);
  await expect.poll(async () => (await dockTop(page))?.n).toBe(20);
  await afterRealFrames(page);
  expect(await passageTop(page)).toEqual(before);
  const dockWas = await dockTop(page);
  await scrollPassage(page, 3);
  await expect.poll(async () => (await passageTop(page))?.n).toBe(3);
  await afterRealFrames(page);
  expect(await dockTop(page)).toEqual(dockWas);
  // Link again: the dock goes to the passage's top verse
  await link(page).click();
  await expect(link(page)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await dockTop(page))?.n).toBe(3);
  expect((await passageTop(page))!.n).toBe(3);
  await shot(page, 'reader-split-unlinked');
});

test('Psalm 23 with Septuagint · Greek: the dock shows Greek Psalm 22, its verses numbered "1 (22:1)" as the Reader numbers them', async ({ page }) => {
  await openUnlocked(page);
  const { sheet } = await openChooser(page, '/#/?b=psa&c=23', 1, 'Psalms 23');
  await sheet.getByRole('button', { name: /^Septuagint · Greek/ }).click();
  await expect(dock(page)).toBeVisible();
  const one = page.locator('[data-dock-verse="1"]');
  await expect(one).toBeAttached();
  await expect(one.locator('[data-verse-number]')).toHaveText(/^\s*1\s*\(22:1\)\s*$/);
  await expect(page.locator('[data-dock-verse="6"] [data-verse-number]')).toHaveText(/^\s*6\s*\(22:6\)\s*$/);
});

test('a passage verse with no partner gets the muted row "<n> · Not in the Septuagint" at its place in the dock, never a blank (Psalm 9: Greek 9 has two of its verses)', async ({ page }) => {
  await openUnlocked(page);
  const { sheet } = await openChooser(page, '/#/?b=psa&c=9', 1, 'Psalms 9');
  await sheet.getByRole('button', { name: /^Septuagint · Greek/ }).click();
  await expect(dock(page)).toBeVisible();
  await expect(page.locator('[data-dock-verse="1"]')).toBeAttached();
  const missing = page.locator('[data-dock-missing]');
  await expect(missing.first()).toBeVisible();
  await expect(page.locator('[data-dock-verse="3"]')).toHaveText('3 · Not in the Septuagint');
  await expect(page.locator('[data-dock-verse="3"]')).toHaveAttribute('data-dock-missing', '');
  // the dock's sequence is the passage's: every verse of the Hebrew psalm has a row
  const passageVerses = await page.locator('[data-reader] [data-verse]').count();
  expect(await page.locator('[data-dock-verse]').count()).toBe(passageVerses);
});

test('a tap on a Greek word in the dock opens its word sheet over both panes and closing it leaves the split; a tap on a dock verse number brings the passage to that verse', async ({ page }) => {
  await dockTheGreek(page);
  const word = page.locator('[data-dock-verse="15"] [data-word]').first();
  await word.click();
  const sheet = page.getByRole('dialog', { name: 'Word', exact: true });
  await expect(sheet).toBeVisible();
  await expect(dock(page)).toBeVisible();
  await sheet.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await expect(dock(page)).toBeVisible();
  await expect(page.locator('[data-dock-verse="15"]')).toBeAttached();

  // a dock verse's number brings the passage there (and, linked, the dock to its top)
  await link(page).click();
  await scrollPassage(page, 2);
  await page.locator('[data-dock-verse="9"] [data-verse-number]').click();
  await expect.poll(async () => (await passageTop(page))?.n).toBe(9);
  await expect(dock(page)).toBeVisible();
});

test('the dock\'s name opens the chooser with the text ticked; Hebrew swaps the dock at the same top verse; A map opens the Maps sheet and a map\'s Split swaps the dock for the map', async ({ page }) => {
  await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
  await dockTheGreek(page);
  await scrollDock(page, 18);
  await expect.poll(async () => (await passageTop(page))?.n).toBe(18);
  const name = page.locator('[data-dock-handle]').getByRole('button', { name: 'Septuagint · Greek' });
  await name.click();
  const chooser = page.getByRole('dialog', { name: 'Beside Genesis 14' });
  await expect(chooser).toBeVisible();
  await expect(chooser.getByRole('button', { name: /^Septuagint · Greek/ })).toHaveAttribute('aria-current', 'true');
  await chooser.getByRole('button', { name: /^Hebrew/ }).click();
  await expect(chooser).toBeHidden();
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('Hebrew');
  await expect(dock(page)).toContainText(/[֐-׿]/);
  await expect.poll(async () => (await dockTop(page))?.n).toBe(18);
  expect((await passageTop(page))!.n).toBe(18);

  await page.locator('[data-dock-handle]').getByRole('button', { name: 'Hebrew' }).click();
  await page.getByRole('dialog', { name: 'Beside Genesis 14' }).getByRole('button', { name: /^A map/ }).click();
  const maps = page.getByRole('dialog', { name: 'Maps for Genesis 14' });
  await expect(maps).toBeVisible();
  await maps.getByRole('button', { name: /The Battle at the Valley of Siddim/ }).click();
  const map = page.getByRole('dialog', { name: 'The Battle at the Valley of Siddim' });
  await map.getByTestId('maps-handle').getByRole('button', { name: 'Split', exact: true }).click();
  await expect(map).toBeHidden();
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('The Battle at the Valley of Siddim');
  await expect(page.locator('[data-dock-verse]')).toHaveCount(0);
  await expect(link(page)).toHaveCount(0);
});

test('the next chapter keeps the split and the text; a chapter the text does not exist for (Romans 8 with Septuagint · Greek) shows "No Septuagint for Romans" over an empty body', async ({ page }) => {
  await dockTheGreek(page);
  await page.goto('/#/?b=gen&c=15');
  await expect(page.getByRole('heading', { name: 'Genesis 15', level: 1 })).toBeVisible();
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('Septuagint · Greek');
  await expect(page.locator('[data-dock-verse="1"]')).toBeAttached();
  await expect(page.locator('[data-dock-verse="1"]')).toContainText(/[Ͱ-Ͽἀ-῿]/);

  await page.goto('/#/?b=rom&c=8');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await expect(dock(page)).toBeVisible();
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('No Septuagint for Romans');
  await expect(page.locator('[data-dock-verse]')).toHaveCount(0);
  expect((await dockBodyText(page)).trim()).toBe('');
  const box = (await page.locator('[data-reader-box]').boundingBox())!;
  const at = (await dock(page).boundingBox())!;
  expect(Math.abs(at.height - box.height / 2)).toBeLessThanOrEqual(10);
});
const dockBodyText = (page: Page) => page.locator('[data-dock-body]').evaluate((el) => el.textContent ?? '');

test('a reload keeps the split, the text, the Link and the size as a fraction of the box', async ({ page }) => {
  await dockTheGreek(page);
  await link(page).click();
  // drag the divider to some height of its own: the dock is about 60 % of the box
  const handle = page.locator('[data-dock-handle]');
  const row = (await handle.boundingBox())!;
  const reader = (await page.locator('[data-reader-box]').boundingBox())!;
  const x = row.x + row.width * 0.5;
  await drag(page, [x, row.y + row.height / 2], [x, reader.y + reader.height * 0.4 + row.height / 2], { steps: 8, ms: 240 });
  await expect.poll(async () => Math.abs((await dock(page).boundingBox())!.height / reader.height - 0.6)).toBeLessThan(0.02);
  const share = (await dock(page).boundingBox())!.height / reader.height;
  await page.reload();
  await expect(dock(page)).toBeVisible();
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('Septuagint · Greek');
  await expect(link(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-dock-verse="1"]')).toBeAttached();
  await expect.poll(async () => Math.abs((await dock(page).boundingBox())!.height / (await page.locator('[data-reader-box]').boundingBox())!.height - share)).toBeLessThan(0.02);
});

test('sideways at 844x390 the passage stands at the left and the text at the right, the divider rests where it is let go, and the Link holds', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await dockTheGreek(page);
  await expect(dock(page)).toHaveAttribute('data-axis', 'row');
  const passage = (await page.locator('[data-reader]').boundingBox())!;
  const at = (await dock(page).boundingBox())!;
  expect(at.x).toBeGreaterThan(passage.x);
  expect(passage.x + passage.width).toBeLessThanOrEqual(at.x + 1);
  // the divider rests wherever he lets go: a drag to a third of the width
  const box = (await page.locator('[data-reader-box]').boundingBox())!;
  const row = (await page.locator('[data-dock-handle]').boundingBox())!;
  const y = row.y + row.height / 2;
  await drag(page, [row.x + 30, y], [box.x + box.width * (1 - 0.4) + 30, y], { steps: 8, ms: 240 });
  await expect.poll(async () => Math.abs((await dock(page).boundingBox())!.width / box.width - 0.4)).toBeLessThan(0.02);
  // the Link holds
  await scrollPassage(page, 18);
  await expect.poll(async () => (await dockTop(page))?.n).toBe(18);
  await scrollDock(page, 21);
  await expect.poll(async () => (await passageTop(page))?.n).toBe(21);
  await shot(page, 'reader-split-text-sideways');
});

// A text beside the passage with the Link off stays in the book and chapter it was in (mw-fnvjof.17.377, his words 2026-12-02: "if the two are not linked I should be able to go to a different book and the
// other window the split window should stay in the book it was in instead of moving with me"). Linked, the dock follows the passage as it always has.
const dockPlace = (page: Page) => page.locator('[data-dock-text]').getAttribute('data-dock-place');
const dockTitle = (page: Page) => page.locator('[data-dock-handle] [data-dock-title]');

/** Moves the main pane by Choose a book (the heading's button): a typed reference and Enter. */
async function chooseBook(page: Page, from: string, to: string) {
  await page.getByRole('heading', { name: from, level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  const search = picker.getByRole('searchbox', { name: 'Search books' });
  await search.fill(to);
  await search.press('Enter');
  await expect(picker).toHaveCount(0);
  await expect(page.getByRole('heading', { name: to, level: 1 })).toBeVisible();
}

/** Genesis 14:15, Split, Septuagint · English: Brenton's English docked beside the Hebrew passage. */
async function dockTheEnglish(page: Page) {
  await openUnlocked(page);
  const { view, sheet } = await openChooser(page, '/#/?b=gen&c=14', 15, 'Genesis 14');
  await sheet.getByRole('button', { name: /^Septuagint · English/ }).click();
  await expect(sheet).toBeHidden();
  await expect(view).toBeHidden();
  await expect(dock(page)).toBeVisible();
  await expect(page.locator('[data-dock-verse="15"]')).toBeAttached();
}

test('Link on the dock follows the main pane to another chapter; Link off it stays in the book and chapter it was in, a chapter or a book later; Link on again brings it to the main pane\'s place and top verse; Link on it follows a book change', async ({ page }) => {
  await dockTheEnglish(page);
  await expect(link(page)).toHaveAttribute('aria-pressed', 'true');
  expect(await dockPlace(page)).toBe('gen/14');

  // Link on: another chapter takes the dock too
  await chooseBook(page, 'Genesis 14', 'Genesis 15');
  await expect(page.locator('[data-dock-text][data-dock-place="gen/15"]')).toBeAttached();
  await expect(page.locator('[data-dock-verse="1"]')).toBeAttached();

  // Link off: another book leaves the dock where it was, in Genesis 15, and its title names where
  await link(page).click();
  await expect(link(page)).toHaveAttribute('aria-pressed', 'false');
  await chooseBook(page, 'Genesis 15', 'Ezra 1');
  await expect(page.locator('[data-reader] [data-verse="1"]')).toBeAttached();
  await expect(page.locator('[data-dock-text][data-dock-place="gen/15"]')).toBeAttached();
  await expect(dockTitle(page)).toHaveText('Septuagint · English · Genesis 15');
  await expect(page.locator('[data-dock-verse="1"]')).toBeAttached();
  await expect(link(page)).toHaveAttribute('aria-pressed', 'false');
  await shot(page, 'reader-split-parted');

  // Link off: a chapter later, the dock is still in Genesis 15
  await chooseBook(page, 'Ezra 1', 'Ezra 2');
  expect(await dockPlace(page)).toBe('gen/15');
  await expect(dockTitle(page)).toHaveText('Septuagint · English · Genesis 15');

  // Link on again: the passage leads, the dock comes to its place (Ezra 2) and its top verse
  await scrollPassage(page, 4);
  await expect.poll(async () => (await passageTop(page))?.n).toBe(4);
  await link(page).click();
  await expect(link(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-dock-text][data-dock-place="ezr/2"]')).toBeAttached();
  await expect(dockTitle(page)).toHaveText('Septuagint · English');
  await expect.poll(async () => (await dockTop(page))?.n).toBe(4);
  expect((await passageTop(page))!.n).toBe(4);

  // Link on: a book change is followed
  await chooseBook(page, 'Ezra 2', 'Genesis 14');
  await expect(page.locator('[data-dock-text][data-dock-place="gen/14"]')).toBeAttached();
});

// A map docked from the Split sheet of a parted dock is the map of the chapter the sheet names (mw-fnvjof.17.378): with the Link off and the main pane in Ezra 1, the dock's name opens 'Beside Genesis 14', and the
// map chosen there stays in Genesis 14 instead of following the passage to "No map for Ezra 1".
test('Link off, the dock\'s name opens "Beside Genesis 14": A map and its Split dock the Genesis 14 map, which stays while the main pane moves on', async ({ page }) => {
  await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
  await dockTheEnglish(page);
  await link(page).click();
  await expect(link(page)).toHaveAttribute('aria-pressed', 'false');
  await chooseBook(page, 'Genesis 14', 'Ezra 1');
  await expect(dockTitle(page)).toHaveText('Septuagint · English · Genesis 14');

  await page.locator('[data-dock-handle]').getByRole('button', { name: /^Septuagint · English/ }).click();
  const chooser = page.getByRole('dialog', { name: 'Beside Genesis 14' });
  await expect(chooser).toBeVisible();
  await chooser.getByRole('button', { name: /^A map/ }).click();
  const maps = page.getByRole('dialog', { name: 'Maps for Genesis 14' });
  await expect(maps).toBeVisible();
  await maps.getByRole('button', { name: /The Battle at the Valley of Siddim/ }).click();
  const map = page.getByRole('dialog', { name: 'The Battle at the Valley of Siddim' });
  await map.getByTestId('maps-handle').getByRole('button', { name: 'Split', exact: true }).click();
  await expect(map).toBeHidden();
  // the passage is still Ezra 1, and the dock holds the map of Genesis 14, not "No map for Ezra 1"
  await expect(page.getByRole('heading', { name: 'Ezra 1', level: 1 })).toBeVisible();
  await expect(dockTitle(page)).toHaveText('The Battle at the Valley of Siddim');

  // the main pane moves on: the map stays
  await chooseBook(page, 'Ezra 1', 'Ezra 2');
  await expect(dockTitle(page)).toHaveText('The Battle at the Valley of Siddim');
});

test('with the Link off the dock keeps its own scroll place while the main pane moves on, and a reload keeps the Link off and reopens the dock on the main pane\'s place', async ({ page }) => {
  await dockTheEnglish(page);
  await link(page).click();
  await expect(link(page)).toHaveAttribute('aria-pressed', 'false');
  await scrollDock(page, 20);
  await expect.poll(async () => (await dockTop(page))?.n).toBe(20);
  await chooseBook(page, 'Genesis 14', 'Ezra 1');
  await expect(page.locator('[data-dock-text][data-dock-place="gen/14"]')).toBeAttached();
  await expect(page.locator('[data-dock-verse="20"]')).toBeAttached();
  await expect.poll(async () => (await dockTop(page))?.n).toBe(20);
  // the dock's own verse number does not move a passage of another chapter
  await expect(page.locator('[data-dock-verse="9"] [data-verse-number]')).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Ezra 1', level: 1 })).toBeVisible();

  await page.reload();
  await expect(dock(page)).toBeVisible();
  await expect(link(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByRole('heading', { name: 'Ezra 1', level: 1 })).toBeVisible();
  await expect(page.locator('[data-dock-text][data-dock-place="ezr/1"]')).toBeAttached();
});

/** Puts a setting in the app's store through raw IndexedDB, as the app wrote it. */
async function keep(page: Page, key: string, value: string) {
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

test('Isaiah 7 in paragraphs with the English docked: the dock has the passage\'s small raised numbers and its headings at the same verses, runs its verses on, and follows Verse by verse (mw-fnvjof.17.407)', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.locator('[data-verse="1"]')).toBeVisible();
  await keep(page, 'layout', 'paragraph');
  await keep(page, 'splitText', 'english');
  await keep(page, 'readerSplit', 'on');
  await page.reload();
  await page.goto('/#/?b=isa&c=7');
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-layout', 'paragraph');
  await expect(page.locator('[data-dock-verse="17"]')).toBeAttached();
  const main = page.locator('[data-reader]');
  const body = page.locator('[data-dock-body]');
  // raised numbers: the same small type in both panes, a sup inside the button
  const size = (loc: ReturnType<Page['locator']>) => loc.first().evaluate((el) => getComputedStyle(el).fontSize);
  expect(await size(body.locator('[data-verse-number] sup'))).toBe(await size(main.locator('[data-verse-number] sup')));
  await expect(body.locator('[data-verse-number]:not(:has(sup))')).toHaveCount(0);
  // the heading stands at the same verse, in the same type
  await expect(main.locator('[data-heading]', { hasText: 'Judgment to Come' })).toHaveCount(1);
  const heading = body.locator('[data-dock-heading]', { hasText: 'Judgment to Come' });
  await expect(heading).toHaveCount(1);
  expect(await size(heading)).toBe(await size(main.locator('[data-heading]')));
  await expect(heading.locator('xpath=following-sibling::*[1]').locator('[data-dock-verse="17"]')).toHaveCount(1);
  // verses run on in a block: the MSB paragraph of verses 3 and 4 is one paragraph
  await expect(body.locator('[data-dock-paragraph]:has([data-dock-verse="3"]):has([data-dock-verse="4"])')).toHaveCount(1);
  await shot(page, 'reader-split-text-paragraphs');

  // Verse by verse: each verse a line of its own in both panes
  await keep(page, 'layout', 'verse');
  await page.reload();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-layout', 'verse');
  await expect(page.locator('[data-dock-verse="17"]')).toBeAttached();
  await expect(body.locator('[data-dock-paragraph]')).toHaveCount(0);
  await expect(body.locator('[data-dock-verse="1"]')).toHaveCount(1);
  const [one, two] = [(await body.locator('[data-dock-verse="1"]').boundingBox())!, (await body.locator('[data-dock-verse="2"]').boundingBox())!];
  expect(two.y).toBeGreaterThanOrEqual(one.y + one.height - 1);
  // the heading is still above verse 17
  await expect(body.locator('[data-dock-heading]', { hasText: 'Judgment to Come' })).toHaveCount(1);
});

// The handle row of every kind the dock holds (mw-fi2wq9i.40): its name keeps a fingertip's button at the narrowest width side by side, and reads whole upright at the largest text.
const KINDS: { kind: string; settings: Record<string, string>; title: string; button?: string }[] = [
  { kind: 'a text', settings: { splitText: 'lxx-english' }, title: 'Septuagint · English', button: 'Link' },
  { kind: 'the timeline', settings: { splitTimeline: 'on' }, title: 'Timeline', button: 'Whole Bible' },
  { kind: 'a map', settings: { splitMap: 'gen|14|biblemapper|BattleAtValleyOfSiddim' }, title: 'The Battle at the Valley of Siddim' },
];

async function dockKind(page: Page, { settings, title, button }: (typeof KINDS)[number], more: Record<string, string> = {}): Promise<void> {
  await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
  await openUnlocked(page);
  await page.goto('/#/?b=gen&c=14');
  await expect(page.locator('[data-verse="15"]')).toBeAttached();
  await keepSettings(page, { readerSplit: 'on', ...settings, ...more });
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText(title);
  if (button) await expect(page.locator('[data-dock-handle]').getByRole('button', { name: button, exact: true })).toBeVisible();
}

for (const kind of KINDS) {
  test(`sideways at the narrowest the name of ${kind.kind} is a fingertip's button and no control of the row is over another`, async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await dockKind(page, kind);
    await expect(dock(page)).toHaveAttribute('data-axis', 'row');
    const pill = page.getByRole('separator', { name: 'Split size' });
    await pill.press('Home');
    const least = Number(await pill.getAttribute('aria-valuemin'));
    await expect.poll(async () => Math.round((await dock(page).boundingBox())!.width)).toBe(least);
    const row = await handleRow(page);
    expect(row.faults, JSON.stringify(row)).toEqual([]);
    expect(row.name.width, JSON.stringify(row)).toBeGreaterThanOrEqual(44);
    expect(row.name.height).toBeGreaterThanOrEqual(44);
    expect((await page.locator('[data-reader]').boundingBox())!.width).toBeGreaterThanOrEqual(ROW_PASSAGE_MIN - 0.5);
  });

  test(`upright at 160% text on a 360 px phone the name of ${kind.kind} reads whole and no control of the row is over another`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await dockKind(page, kind, { textSize: '160' });
    await expect(dock(page)).toHaveAttribute('data-axis', 'column');
    const row = await handleRow(page);
    expect(row.faults, JSON.stringify(row)).toEqual([]);
    expect(row.cut, JSON.stringify(row)).toBe(false);
    // at its smallest the dock still keeps the body its two lines (less the dock's 1 px border) under a row that has grown
    await page.getByRole('separator', { name: 'Split size' }).press('Home');
    await expect.poll(async () => (await page.locator('[data-dock-body]').boundingBox())!.height).toBeGreaterThanOrEqual(2 * TEXT_LINE - 1.5);
    await shot(page, `reader-split-row-${kind.kind.split(' ')[1]}-160`);
  });
}

// Sideways at the largest text the row's words are wider than the least widths, which are px (mw-fi2wq9i.68): the name stands on a line of its own and the dock's least width holds the buttons' line.
const SIDEWAYS_KINDS = [...KINDS, { kind: 'History', settings: { splitHistory: 'thread' }, title: 'History', button: 'Shelf' }];

for (const [width, height] of [
  [844, 390],
  [667, 375],
]) {
  for (const kind of SIDEWAYS_KINDS) {
    test(`sideways at ${width}x${height} and 160% text the narrowest row of ${kind.kind} keeps a fingertip's name and Close inside`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await dockKind(page, kind, { textSize: '160' });
      await expect(dock(page)).toHaveAttribute('data-axis', 'row');
      const pill = page.getByRole('separator', { name: 'Split size' });
      await pill.press('Home');
      await expect.poll(async () => Math.round((await dock(page).boundingBox())!.width) - Number(await pill.getAttribute('aria-valuemin'))).toBe(0);
      const row = await handleRow(page);
      expect(row.faults, JSON.stringify(row)).toEqual([]);
      expect(row.name.width, JSON.stringify(row)).toBeGreaterThanOrEqual(44);
      const handle = page.locator('[data-dock-handle]');
      const [at, close] = [(await handle.boundingBox())!, (await handle.getByRole('button', { name: 'Close', exact: true }).boundingBox())!];
      expect(close.x + close.width).toBeLessThanOrEqual(at.x + at.width + 0.5);
      expect((await page.locator('[data-reader]').boundingBox())!.width).toBeGreaterThanOrEqual(ROW_PASSAGE_MIN - 0.5);
      await shot(page, `reader-split-row-${kind.kind.split(' ').pop()}-${width}-160`);
    });
  }
}
