// The list of cross-references a letter opens (mw-fnvjof.17.430, src/xrefs/XrefSheet.tsx; docs/design/cross-references.md 'The list', 'The peek') at 390x844, Ezra 3 with Cross-references On: the sheet is
// at most six tenths of the screen and its list scrolls inside it; the letter b and the first line of its phrase are in view above it; the phrase is washed and the letter filled while group b is open
// and neither after Close; every chip is 44 px tall; the card of a long passage lies inside the screen and scrolls inside. Shot: shots/cross-references-list.png.
import { expect, test, type Page } from '@playwright/test';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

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

const verse11 = '[data-reader] [data-verse="11"]';
const letter = (page: Page, name: string) => page.locator(`${verse11} [data-xref="${name}"]`);
const list = (page: Page) => page.getByRole('dialog', { name: 'Cross-references for Ezra 3:11', exact: true });

/** What the page's highlight washes: the number of ranges under the name the Reader registers. */
const washed = (page: Page) => page.evaluate(() => (CSS.highlights.get('xref-phrase') as unknown as { size: number } | undefined)?.size ?? 0);

test('Ezra 3:11, the letter b: the list stands under its phrase, its chips are 44 px tall, and a long passage scrolls inside its card', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/#/?b=ezr&c=3&view=english&weave=off');
  await expect(page.locator('[data-reader] [data-verse]').first()).toBeVisible();
  await keep(page, { crossRefs: 'on', layout: 'paragraph' });
  await page.reload();
  await expect(page.locator(`${verse11} [data-xref]`)).toHaveCount(4);

  // verse 11 brought low on the screen, where the sheet would cover it
  await page.evaluate((selector) => {
    const box = document.querySelector<HTMLElement>('[data-reader]')!;
    const b = document.querySelector(`${selector} [data-xref="b"]`)!;
    box.scrollTop += b.getBoundingClientRect().top - (window.innerHeight - 200);
  }, verse11);
  const before = (await letter(page, 'b').boundingBox())!;
  expect(before.y).toBeGreaterThan(844 * 0.6);

  await letter(page, 'b').click();
  const sheet = list(page);
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'Ezra 3:11' })).toBeVisible();
  await expect(sheet.locator('[data-xref-ref]')).toHaveCount(11);

  // at most six tenths of the screen, its list a box that scrolls
  const height = await sheet.evaluate((el) => (el as HTMLElement).offsetHeight);
  expect(height).toBeLessThanOrEqual(844 * 0.6 + 1);
  const scroller = sheet.locator('[data-xref-list]');
  expect(await scroller.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto');
  const sizes = await scroller.evaluate((el) => ({ client: el.clientHeight, scroll: el.scrollHeight }));
  expect(sizes.scroll).toBeGreaterThan(sizes.client);
  expect(await scroller.evaluate((el) => ((el.scrollTop = 10_000), el.scrollTop))).toBeGreaterThan(0);
  await scroller.evaluate((el) => void (el.scrollTop = 0));

  // the letter b and the first line of its phrase are in view above the sheet
  await expect
    .poll(() =>
      page.evaluate((selector) => {
        const glyph = document.querySelector(`${selector} [data-xref="b"] [data-xref-glyph]`)!.getBoundingClientRect();
        const phrase = document.querySelector(`${selector} [data-xref-wash]`)?.getClientRects()[0];
        const edge = window.innerHeight - document.querySelector<HTMLElement>('[data-xref-sheet]')!.offsetHeight;
        const head = document.querySelector('[data-reader]')!.getBoundingClientRect().top;
        return phrase !== undefined && glyph.top >= head && glyph.bottom <= edge && phrase.top >= head && phrase.bottom <= edge;
      }, verse11),
    )
    .toBe(true);

  // while group b is open its phrase carries the wash and its letter is filled
  await expect(letter(page, 'b')).toHaveAttribute('aria-pressed', 'true');
  expect(await washed(page)).toBeGreaterThan(0);
  const washedWords = () => page.locator(`${verse11} [data-xref-wash]`).allTextContents().then((parts) => parts.join(' '));
  expect(await washedWords()).toContain('He is good');

  // every chip is at least 44 px tall
  const heights = await sheet.locator('[data-xref-ref]').evaluateAll((els) => els.map((el) => (el as HTMLElement).offsetHeight));
  expect(heights).toHaveLength(11);
  for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);

  // none of them is under the floating ?
  const ask = await page.locator('[data-floating-tutor], button[aria-label="Ask the tutor"]').first().boundingBox();
  if (ask) {
    const boxes = await sheet.locator('[data-xref-ref]').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().right));
    for (const right of boxes) expect(right).toBeLessThanOrEqual(ask.x);
  }

  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  await shot(page, 'cross-references-list');

  // the card of Psalm 136:1-26 lies wholly inside the screen and its text scrolls inside it
  await sheet.getByRole('link', { name: 'Ps 136:1-26', exact: true }).click();
  const card = page.getByRole('dialog', { name: 'Psalm 136:1-26', exact: true });
  await expect(card.locator('[data-reference-text]')).toBeVisible();
  await expect
    .poll(async () => {
      const box = await card.boundingBox();
      return box !== null && box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844;
    })
    .toBe(true);
  await expect
    .poll(() =>
      card.locator('[data-reference-text]').evaluate((el) => {
        const box = el.parentElement!;
        return getComputedStyle(box).overflowY === 'auto' && box.scrollHeight > box.clientHeight + 40;
      }),
    )
    .toBe(true);
  await card.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(card).toBeHidden();
  await expect(sheet).toBeVisible();

  // another group takes the letter and the wash with it
  await sheet.getByRole('button', { name: /great shout of praise/ }).click();
  await expect(letter(page, 'c')).toHaveAttribute('aria-pressed', 'true');
  await expect(letter(page, 'b')).toHaveAttribute('aria-pressed', 'false');
  expect(await washedWords()).toContain('great shout');

  // after Close neither a wash nor a filled letter
  await sheet.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-reader] [data-xref][aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('[data-reader] [data-xref-wash]')).toHaveCount(0);
  await expect.poll(() => washed(page)).toBe(0);
});
