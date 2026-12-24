import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { EXCLUDED_RULES } from '../support/axe-excluded';
import { scrollReaderBy, untilStill } from '../support/settled';
import { keepSettings } from './keep-settings';
import { shot } from './shot';
import { openUnlocked } from './unlocked';
import { openVerseView } from './verse-view';

// The dock's door on the chapter line (mw-fnvjof.17.414, docs/reach-timeline-split.md Story 2): the Reader's foot row holds the chapter line and one button, Split, at the Hand's end. A tap on it brings the
// dock back with what it held (the timeline, a text or a map, at the size it had), or opens the sheet 'Beside Isaiah 8' on a phone that has docked nothing; pressed, a tap closes the dock. A phone-width layout
// claim: 390x844, with touch. The Septuagint's files are the fixtures of tests/fixtures/data-lxx answered by route (Genesis 14 is the fixture of Genesis 1 renumbered, as reader-split-turn.spec.ts does).
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.route('**/data-lxx/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/data-lxx\//, '');
    let body = readFileSync(`tests/fixtures/data-lxx/${/^gen\/1[45]\.json$/.test(path) ? 'gen/1.json' : path}`, 'utf8');
    if (path === 'index.json') {
      const index = JSON.parse(body) as { books: { code: string; chapters: number; verses: number[]; fingerprints: string[]; lampasChapters: number[][] }[] };
      const gen = index.books.find((b) => b.code === 'gen')!;
      gen.chapters = 15;
      gen.verses = Array.from({ length: 15 }, () => 24);
      gen.fingerprints = Array.from({ length: 15 }, () => gen.fingerprints[0]);
      gen.lampasChapters = Array.from({ length: 15 }, (_, i) => [i + 1]);
      body = JSON.stringify(index);
    } else if (path === 'gen/14.json' || path === 'gen/15.json') {
      const n = path === 'gen/14.json' ? 14 : 15;
      const chapter = JSON.parse(readFileSync('tests/fixtures/data-lxx/gen/1.json', 'utf8')) as { chapter: number; verses: { n: number; ref: { book: string; chapter: number; verse: number } }[] };
      chapter.chapter = n;
      chapter.verses = chapter.verses.filter((v) => v.n <= 24);
      for (const v of chapter.verses) v.ref = { book: 'gen', chapter: n, verse: v.n };
      body = JSON.stringify(chapter);
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });
  await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#e8dcc0"/></svg>' }));
});

const door = (page: Page) => page.locator('[data-dock-door]');
const dock = (page: Page) => page.locator('[data-dock]');
const row = (page: Page) => page.locator('.place-box');

/** What the store holds under a key, as the app wrote it. */
const kept = (page: Page, key: string) =>
  page.evaluate(
    (k) =>
      new Promise<string | undefined>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction('settings').objectStore('settings').get(k);
          req.onsuccess = () => {
            db.close();
            resolve((req.result as { value: string } | undefined)?.value);
          };
          req.onerror = () => reject(req.error);
        };
      }),
    key,
  );

/** The verse at the top of the passage's box: the first whose bottom is more than half a line below the box's top. */
const passageTop = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector('[data-reader]')!;
    const top = box.getBoundingClientRect().top;
    for (const verse of Array.from(box.querySelectorAll<HTMLElement>('[data-verse]'))) if (verse.getBoundingClientRect().bottom > top + 12) return Number(verse.dataset.verse);
    return null;
  });

/** Opens a chapter with `settings` kept and the hand set (the hand also in the page's memory, as the floating ? reads it first). */
async function openAt(page: Page, address: string, settings: Record<string, string> = {}, hand: 'left' | 'right' = 'right') {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.locator('[data-reader]')).toBeVisible();
  await page.evaluate((h) => window.localStorage.setItem('lampas.hand', h), hand);
  await keepSettings(page, { immersiveHint: 'off', hand, ...settings });
  await page.goto(`/#/?${address}`);
  await page.reload();
  await expect(page.locator('[data-verse]').first()).toBeAttached();
  await expect(door(page)).toBeVisible();
  await untilStill(page, ['[data-reader]', '.place-box']);
}

/** The door's picture is the svg inside it: how far its edge is from the glass's side the door stands at. */
async function pictureClearance(page: Page, hand: 'left' | 'right'): Promise<number> {
  const svg = (await door(page).locator('svg').boundingBox())!;
  return hand === 'right' ? 390 - (svg.x + svg.width) : svg.x;
}

test.describe('at rest, Isaiah 8 in Scroll with nothing docked', () => {
  for (const hand of ['right', 'left'] as const) {
    test(`the foot row holds the chapter line and one Split button at the ${hand} end; the row is 44 px and the line's words stay centred, Hand ${hand}`, async ({ page }) => {
      await openAt(page, 'b=isa&c=8', {}, hand);
      await expect(page.locator('[data-dock-door]')).toHaveCount(1);
      await expect(page.locator('[data-place-line]')).toHaveCount(1);
      const split = page.getByRole('button', { name: 'Split', exact: true });
      await expect(split).toHaveAttribute('data-dock-door', '');
      await expect(split).toHaveAttribute('aria-pressed', 'false');
      const [box, foot, words] = [(await split.boundingBox())!, (await row(page).boundingBox())!, (await page.locator('[data-place-line] span').boundingBox())!];
      // its picture 24 px or more from the side; its box 48 px or more wide, never reaching above the row
      expect(await pictureClearance(page, hand)).toBeGreaterThanOrEqual(24);
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.y).toBeGreaterThanOrEqual(foot.y - 0.5);
      expect(hand === 'right' ? box.x > 195 : box.x + box.width < 195).toBe(true);
      // the row is a thumb tall (44 px, mw-fi2wq9i.4), and the words stand in its middle, centred on the glass though the arrows at the other end are wider than the door
      expect(foot.height).toBeCloseTo(44, 0);
      expect(Math.abs(words.x + words.width / 2 - 195)).toBeLessThanOrEqual(1);
      expect(Math.abs(words.y + words.height / 2 - (foot.y + 22))).toBeLessThanOrEqual(1);
      await shot(page, `dock-door-rest-${hand}`);
    });
  }
});

test('a phone that has docked nothing: a tap opens the sheet Beside Isaiah 8; Timeline docks the timeline and the button is pressed', async ({ page }) => {
  await openAt(page, 'b=isa&c=8');
  await door(page).click();
  const sheet = page.getByRole('dialog', { name: 'Beside Isaiah 8' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^Hebrew/ })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^Timeline/ })).toBeVisible();
  await sheet.getByRole('button', { name: /^Timeline/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-timeline-strip]')).toHaveAttribute('data-timeline-loaded', '');
  await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'dock-door-open');
});

/** Close with the door and open again with it: the passage's top verse unchanged, no sheet, the dock at the size it had. */
async function closeAndOpen(page: Page, held: Locator) {
  await expect(dock(page)).toBeVisible();
  await expect(held).toBeVisible();
  await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
  const size = (await dock(page).boundingBox())!.height;
  const top = await passageTop(page);
  await door(page).click();
  await expect(dock(page)).toBeHidden();
  await expect(door(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await kept(page, 'readerSplit')).toBe('off');
  await untilStill(page, ['[data-reader]']);
  expect(await passageTop(page), 'the passage keeps its top verse as the dock closes').toBe(top);
  await door(page).click();
  await expect(dock(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(held).toBeVisible();
  await untilStill(page, ['[data-reader]', '[data-dock]']);
  expect(Math.abs((await dock(page).boundingBox())!.height - size), 'the dock opens at the size it had').toBeLessThanOrEqual(1);
  expect(await passageTop(page), 'and the passage keeps its top verse as it opens').toBe(top);
}

test('the timeline held: a tap on the pressed button closes the dock, a tap again opens it with the timeline at its size, with no sheet', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { readerSplit: 'on', splitTimeline: 'on', splitSize: '0.4' });
  await closeAndOpen(page, page.locator('[data-timeline-strip]'));
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('Timeline');
});

test('a text held (Genesis 14, Septuagint · Greek): the same close and open, the row reading the text with the passage\'s top verse', async ({ page }) => {
  await openAt(page, 'b=gen&c=14', { readerSplit: 'on', splitText: 'lxx-greek' });
  await closeAndOpen(page, page.locator('[data-dock-verse]').first());
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('Septuagint · Greek');
  const [dockVerse, passageVerse] = await Promise.all([
    page.evaluate(() => {
      const body = document.querySelector('[data-dock-body]')!;
      const top = body.getBoundingClientRect().top;
      return Number(Array.from(body.querySelectorAll<HTMLElement>('[data-dock-verse]')).find((v) => v.getBoundingClientRect().bottom > top + 12)?.dataset.dockVerse);
    }),
    passageTop(page),
  ]);
  expect(dockVerse).toBe(passageVerse);
});

test('a map held (Genesis 14): the same close and open with the same map', async ({ page }) => {
  await openAt(page, 'b=gen&c=14', { readerSplit: 'on', splitMap: 'gen|14|biblemapper|BattleAtValleyOfSiddim' });
  await closeAndOpen(page, dock(page).locator('img'));
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('The Battle at the Valley of Siddim');
});

test('Turn pages: the button is there and opens and closes the dock', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { readingMode: 'pages', readerSplit: 'on', splitTimeline: 'on' });
  await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
  await door(page).click();
  await expect(dock(page)).toBeHidden();
  await door(page).click();
  await expect(dock(page)).toBeVisible();
  expect((await door(page).boundingBox())!.width).toBeGreaterThanOrEqual(48);
  await shot(page, 'dock-door-pages');
});

test('the Immersive reader with the bars away: the button opens the dock and the bars stay away', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { immersiveReader: 'on', splitTimeline: 'on' });
  await scrollReaderBy(page, 600);
  await expect(page.locator('[data-reader-chips]')).toBeHidden();
  await untilStill(page, ['[data-reader]', '.place-box']);
  const away = await page.locator('[data-reader]').boundingBox();
  await door(page).click();
  await expect(dock(page)).toBeVisible();
  await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-reader-chips]')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeHidden();
  expect(away).not.toBeNull();
  await shot(page, 'dock-door-bars-away');
});

test('the Verse view and a sheet cover the button: it cannot be reached', async ({ page }) => {
  await openAt(page, 'b=isa&c=8');
  await openVerseView(page, 8);
  await expect(door(page)).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Verse view' })).toBeHidden();
  await expect(door(page)).toBeVisible();
  await door(page).click();
  const sheet = page.getByRole('dialog', { name: 'Beside Isaiah 8' });
  await expect(sheet).toBeVisible();
  // under the sheet the button is inert, and what a tap on its place reaches is the sheet or its backdrop
  await expect(door(page)).toHaveJSProperty('inert', true);
  const reached = await door(page).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[role="dialog"], [data-testid="sheet-backdrop"]') !== null;
  });
  expect(reached).toBe(true);
});

test('the Reader passes the axe check with the button drawn, at rest and pressed', async ({ page }) => {
  await openAt(page, 'b=isa&c=8');
  const check = async () => {
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules([...EXCLUDED_RULES]).analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  };
  await check();
  await keepSettings(page, { readerSplit: 'on', splitTimeline: 'on' });
  await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
  await check();
});
