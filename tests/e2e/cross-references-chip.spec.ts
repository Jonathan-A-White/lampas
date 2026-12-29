// The Refs chip of cross-references (mw-fnvjof.17.428) at 390x844: Revelation 3 with Variants and Cross-references both On. The chips row is still one line, 40 px tall, with the
// 'Cross-references' chip after the variants chip, at least 44 px wide, whole in the row or reached by the row's own sideways scroll (the row scrolls, the page does not). A tap on the chip
// hides the letters (aria-pressed false) and another shows them. Shot: shots/cross-references-chip.png. No letter is drawn yet: that is the next story.
import { expect, test, type Page } from '@playwright/test';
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

test('Revelation 3 with Variants and Cross-references On: the Refs chip stands after the variants chip in the one 40 px row', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/#/?b=rev&c=3');
  await expect(page.locator('[data-verse="3"] [data-text]')).toBeVisible();
  await keep(page, { variants: 'english', crossRefs: 'on' });
  await page.reload();

  const row = page.getByTestId('reader-chips');
  const variants = page.getByRole('button', { name: /^Variants,/ });
  const refs = page.getByRole('button', { name: 'Cross-references', exact: true });
  await expect(variants).toBeVisible();
  await expect(refs).toHaveAttribute('aria-pressed', 'true');

  // still one line, 40 px tall
  const rowBox = (await row.boundingBox())!;
  expect(rowBox.height).toBeGreaterThanOrEqual(39.5);
  expect(rowBox.height).toBeLessThanOrEqual(40.5);

  // the chip stands after the variants chip, on the same line: both boxes read in one look, as the header grows 2 px when its language switch draws and moves the row between two (mw-fnvjof.17.558)
  const [before, after] = await row.evaluate((el) =>
    ['button[aria-label^="Variants,"]', 'button[aria-label="Cross-references"]'].map((selector) => {
      const { x, y, width, height } = el.querySelector(selector)!.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  expect(after.x).toBeGreaterThanOrEqual(before.x + before.width - 0.5);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(0.5);
  expect(after.height).toBeGreaterThanOrEqual(38.5);
  expect(after.width).toBeGreaterThanOrEqual(43.5);

  // whole in the row, or reached by the row's own sideways scroll
  await refs.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  const reached = (await refs.boundingBox())!;
  const rowNow = (await row.boundingBox())!;
  expect(reached.x).toBeGreaterThanOrEqual(rowNow.x - 0.5);
  expect(reached.x + reached.width).toBeLessThanOrEqual(rowNow.x + rowNow.width + 0.5);
  // the page itself did not scroll sideways to show it
  expect(await page.evaluate(() => window.scrollX)).toBe(0);

  // a tap hides the letters and keeps the chip; another shows them
  await refs.click();
  await expect(refs).toHaveAttribute('aria-pressed', 'false');
  await refs.click();
  await expect(refs).toHaveAttribute('aria-pressed', 'true');
  expect((await row.boundingBox())!.height).toBeLessThanOrEqual(40.5);
  await shot(page, 'cross-references-chip');
});
