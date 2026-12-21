// Open from the list of cross-references and the way back (mw-fnvjof.17.431; docs/design/cross-references.md 'Go there, and the way back') at 390x844, Ezra 3:11 with Cross-references On: 'Open ›' on the card
// of Ps 106:1 opens Psalm 106 with the chip '‹ Ezra 3:11' first in the row; Back comes home to Ezra 3 with the text's box scrolled where he left it and the list open on group b; a tap on the chip is
// the same step and leaves history.length as it was; a reload on Psalm 106 forgets the chip and Back still shows Ezra 3. Shot: shots/cross-references-back.png.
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

/** Opens Ezra 3 in English with Cross-references On and waits for the letters of verse 11. */
async function openEzra3(page: Page): Promise<void> {
  await openUnlocked(page);
  await page.goto('/#/?b=ezr&c=3&view=english&weave=off');
  await expect(page.locator('[data-reader] [data-verse]').first()).toBeVisible();
  await keep(page, { crossRefs: 'on', layout: 'paragraph' });
  await page.reload();
  await expect(page.locator('[data-reader] [data-verse="11"] [data-xref]').first()).toBeAttached();
}

const sheetOf = (page: Page) => page.getByRole('dialog', { name: 'Cross-references for Ezra 3:11' });
const chipBack = (page: Page) => page.locator('[data-reader-chips]').getByRole('button', { name: 'Back to Ezra 3:11' });
const scrollTop = (page: Page) => page.locator('[data-reader]').evaluate((el) => el.scrollTop);
const historyLength = (page: Page) => page.evaluate(() => window.history.length);

/** The letter b of Ezra 3:11 tapped with the verse low in the window, then Ps 106:1's card and its 'Open ›': gives the text's scrollTop as he left it. */
async function openPsalm106(page: Page): Promise<number> {
  if (!(await sheetOf(page).isVisible())) {
    // one scroll is not a place while the fonts and the text arrive late: the letter is put at 600 again at every look until two looks in a row find it there
    await holdPlace(
      () =>
        page.evaluate(() => {
          const box = document.querySelector<HTMLElement>('[data-reader]')!;
          const el = document.querySelector<HTMLElement>('[data-reader] [data-verse="11"] [data-xref="b"]')!;
          const gap = el.getBoundingClientRect().top - 600;
          if (Math.abs(gap) > 1) box.scrollTop += gap;
          return { gap, held: Math.abs(gap) <= 1 };
        }),
      'the letter b of Ezra 3:11 is 600 px from the top of the window and the page has stopped moving',
    );
    await page.locator('[data-reader] [data-verse="11"] [data-xref]').filter({ hasText: /^b$/ }).click();
    await expect(sheetOf(page)).toBeVisible();
  }
  // the text settles above the sheet (the letter kept in sight) before he goes
  await page.clock.runFor(500);
  const left = await scrollTop(page);
  await sheetOf(page).locator('a[data-xref-chip="Ps 106:1"]').click();
  const card = page.locator('[data-reference-card]');
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page).toHaveURL(/b=psa&c=106/);
  await expect(sheetOf(page)).toHaveCount(0);
  return left;
}

/** He is home: Ezra 3, the list open on group b, the text where he left it. */
async function home(page: Page, left: number): Promise<void> {
  await expect(page).toHaveURL(/b=ezr&c=3/);
  await expect(sheetOf(page)).toBeVisible();
  await expect(page.locator('[data-xref-group="b"]').locator('xpath=ancestor::button')).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(async () => Math.abs((await scrollTop(page)) - left)).toBeLessThanOrEqual(2);
  await expect(chipBack(page)).toHaveCount(0);
}

test('a reload on Psalm 106 forgets the chip, and Back still shows Ezra 3', async ({ page }) => {
  await openEzra3(page);
  await openPsalm106(page);
  await expect(chipBack(page)).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-reader] [data-verse="1"]')).toBeVisible();
  await expect(chipBack(page)).toHaveCount(0);
  await page.evaluate(() => window.history.back());
  await expect(page).toHaveURL(/b=ezr&c=3/);
  await expect(page.locator('[data-reader] [data-verse="11"]')).toBeVisible();
});

test('Open and Back keep the text where he left it with the list open; the chip is the same step and adds no entry', async ({ page }) => {
  await openEzra3(page);
  const left = await openPsalm106(page);
  const chip = chipBack(page);
  await expect(chip).toBeVisible();
  await expect(chip).toHaveText('‹ Ezra 3:11');
  // it is the first chip of the row
  expect(await page.locator('[data-reader-chips] > *').first().getAttribute('aria-label')).toBe('Back to Ezra 3:11');

  // the phone's Back
  await page.evaluate(() => window.history.back());
  await home(page, left);

  // the chip, from the list he came back to
  const again = await openPsalm106(page);
  expect(Math.abs(again - left)).toBeLessThanOrEqual(2);
  const length = await historyLength(page);
  await chipBack(page).click();
  await home(page, left);
  expect(await historyLength(page)).toBe(length);

  // one more Back closes the list, and Ezra 3 stays
  await page.evaluate(() => window.history.back());
  await expect(sheetOf(page)).toHaveCount(0);
  await expect(page).toHaveURL(/b=ezr&c=3/);

  // Psalm 106 with the chip, for the shot
  await openPsalm106(page);
  await expect(chipBack(page)).toBeVisible();
  await page.locator('[data-reader] [data-verse="1"]').waitFor();
  await shot(page, 'cross-references-back');
});
