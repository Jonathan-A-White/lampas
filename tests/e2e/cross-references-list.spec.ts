// The list of a verse's cross-references (mw-fnvjof.17.430, src/xrefs/XrefSheet.tsx over src/kit/peek/PeekList.tsx; docs/design/cross-references.md 'The list', 'The peek', 'Too many') at 390x844, Ezra 3 and Genesis 1
// with Cross-references On: the sheet is at most six tenths of the screen's height and its list scrolls inside it; the letter he tapped and the first line of its phrase stay in view above the sheet, the Reader
// moving its text just enough when the sheet would have covered them; the phrase is washed and the letter filled while its group is open, and neither after Close; every chip is at least 44 px tall; the card
// of Psalm 136:1-26 lies wholly inside the screen and its text scrolls inside it. Shot: shots/cross-references-list.png.
import { expect, test, type Page } from '@playwright/test';
import { holdPlace } from '../support/settled';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

async function keep(page: Page, values: Record<string, string>) {
  await page.evaluate(
    (pairs) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('settings', 'readwrite');
          for (const [key, value] of Object.entries(pairs)) tx.objectStore('settings').put({ key, value });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    values,
  );
}

/** Opens `hash` with Cross-references On and waits for the letters of verse `verse`. */
async function open(page: Page, hash: string, verse: number): Promise<void> {
  await openUnlocked(page);
  await page.goto(hash);
  await expect(page.locator('[data-reader] [data-verse]').first()).toBeVisible();
  await keep(page, { crossRefs: 'on', layout: 'paragraph' });
  await page.reload();
  await expect(page.locator(`[data-reader] [data-verse="${verse}"] [data-xref]`).first()).toBeAttached();
}

const letterOf = (page: Page, verse: number, name: string) => page.locator(`[data-reader] [data-verse="${verse}"] [data-xref]`).filter({ hasText: new RegExp(`^${name}$`) });
const sheetOf = (page: Page) => page.getByRole('dialog', { name: /^Cross-references for / });
const washed = (page: Page) => page.evaluate(() => (CSS.highlights.get('xref-phrase')?.size ?? 0) > 0);

/** Waits for the sheet's slide-in (and its backdrop's fade) to end: a box measured while it slides stands up to 24 px low. */
const sheetIsIn = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));

/**
 * The reader's box scrolled so that the top of `target` stands `at` px from the top of the window, and held there: one scroll is not a place while the fonts and the text arrive late and the
 * lines above change height, so it is put there again at every look until two looks in a row find it there (holdPlace, mw-fnvjof.17.505).
 */
const placeAt = (page: Page, target: string, at: number) =>
  holdPlace(
    () =>
      page.evaluate(
        ([selector, y]) => {
          const box = document.querySelector<HTMLElement>('[data-reader]')!;
          const el = document.querySelector<HTMLElement>(selector as string)!;
          const gap = el.getBoundingClientRect().top - (y as number);
          if (Math.abs(gap) > 1) box.scrollTop += gap;
          return { gap, held: Math.abs(gap) <= 1 };
        },
        [target, at] as const,
      ),
    `${target} is ${at} px from the top of the window and the page has stopped moving`,
  );

test('Ezra 3:11: the sheet is at most six tenths of the screen, keeps the letter and its phrase in view above it, washes and fills while b is open, and lets go on Close', async ({ page }) => {
  await open(page, '/#/?b=ezr&c=3&view=english&weave=off', 11);
  const b = letterOf(page, 11, 'b');
  // the letter stands low in the window, where the sheet would cover it
  await placeAt(page, '[data-reader] [data-verse="11"] [data-xref="b"]', 700);
  await expect(b).toBeInViewport();
  // the sheet slides in over 240 ms (src/index.css lp-sheet-in): slowed to 3 s, a measure taken the moment it is visible always lands on its way (mw-fnvjof.17.460)
  await page.addStyleTag({ content: '.lp-sheet-in{animation-duration:3s !important}' });
  await b.click();

  const sheet = sheetOf(page);
  await expect(sheet).toBeVisible();
  await sheetIsIn(page);
  await expect(sheet.getByRole('heading', { name: 'Ezra 3:11' })).toBeVisible();
  await expect(page.locator('[data-xref-group="b"]').locator('xpath=ancestor::button')).toHaveAttribute('aria-expanded', 'true');
  const box = (await sheet.boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(0.6 * 844 + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(844 + 0.5);

  // the letter and the first line of its phrase are above the sheet and inside the window
  const parts = await page.evaluate(() => {
    const verse = document.querySelector('[data-reader] [data-verse="11"]')!;
    const rect = (el: Element | null) => {
      const r = el?.getClientRects()[0];
      return r ? { top: r.top, bottom: r.bottom } : null;
    };
    return { letter: rect(verse.querySelector('[data-xref="b"]')), phrase: rect(verse.querySelector('[data-xref-wash]')), reader: document.querySelector('[data-reader]')!.getBoundingClientRect().top };
  });
  expect(parts.letter).not.toBeNull();
  expect(parts.phrase).not.toBeNull();
  for (const part of [parts.letter!, parts.phrase!]) {
    expect(part.bottom).toBeLessThanOrEqual(box.y + 1);
    expect(part.top).toBeGreaterThanOrEqual(parts.reader - 1);
  }

  // the wash and the filled letter while group b is open
  await expect(b).toHaveAttribute('aria-pressed', 'true');
  expect(await washed(page)).toBe(true);
  const filled = await b.locator('[data-xref-glyph]').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(filled).not.toBe('rgba(0, 0, 0, 0)');

  // every chip of the open group is at least 44 px tall
  const chips = page.locator('[data-xref-sheet] a[data-xref-chip]');
  await expect(chips).toHaveCount(11);
  for (const chip of await chips.all()) expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);

  // a tap on another group moves the fill and the wash
  await page.locator('[data-xref-group="a"]').click();
  await expect(letterOf(page, 11, 'a')).toHaveAttribute('aria-pressed', 'true');
  await expect(b).toHaveAttribute('aria-pressed', 'false');
  expect(await washed(page)).toBe(true);

  await shot(page, 'cross-references-list');

  // Close lets go of both
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(letterOf(page, 11, 'a')).toHaveAttribute('aria-pressed', 'false');
  expect(await washed(page)).toBe(false);
});

test('Genesis 1:1: a group of 56 ends with + 44 more, and the list scrolls inside a sheet that stays at six tenths of the screen', async ({ page }) => {
  await open(page, '/#/?b=gen&c=1&view=english&weave=off', 1);
  await letterOf(page, 1, 'b').click();
  const sheet = sheetOf(page);
  await expect(sheet).toBeVisible();
  await sheetIsIn(page);
  const chips = page.locator('[data-xref-sheet] a[data-xref-chip]');
  await expect(chips).toHaveCount(12);
  await page.getByRole('button', { name: '+ 44 more' }).click();
  await expect(chips).toHaveCount(56);
  for (const chip of await chips.all()) expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);

  const box = (await sheet.boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(0.6 * 844 + 0.5);
  const list = await page.locator('[data-xref-list]').evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight, overflow: getComputedStyle(el).overflowY }));
  expect(list.overflow).toBe('auto');
  expect(list.scroll).toBeGreaterThan(list.client + 20);
  // the page itself did not scroll, nor did the sheet's own box
  expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0);
  const own = await sheet.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(own).toBeLessThanOrEqual(1);
});

test('Ps 136:1-26: the card lies wholly inside the screen and its text scrolls inside it', async ({ page }) => {
  await open(page, '/#/?b=ezr&c=3&view=english&weave=off', 11);
  await letterOf(page, 11, 'b').click();
  await page.locator('[data-xref-sheet] a[data-xref-chip]', { hasText: 'Ps 136:1-26' }).click();
  const card = page.locator('[data-reference-card]');
  await expect(card).toBeVisible();
  await expect(card.getByRole('heading', { name: 'Psalm 136:1-26' })).toBeVisible();
  await expect(card.locator('[data-reference-text]')).toContainText('Give thanks to the LORD');
  const box = (await card.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390 + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(844 + 0.5);
  const scroller = await card.locator('[data-reference-text]').evaluate((el) => {
    const parent = el.parentElement!;
    return { scroll: parent.scrollHeight, client: parent.clientHeight, overflow: getComputedStyle(parent).overflowY };
  });
  expect(scroller.overflow).toBe('auto');
  expect(scroller.scroll).toBeGreaterThan(scroller.client + 20);
  // Back closes the card and leaves the sheet
  await page.goBack();
  await expect(card).toHaveCount(0);
  await expect(sheetOf(page)).toBeVisible();
  await shot(page, 'cross-references-list');
});
