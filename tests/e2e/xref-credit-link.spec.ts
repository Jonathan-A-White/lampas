// The cross-reference sheet's credit (mw-fnvjof.17.459, src/xrefs/XrefSheet.tsx) at 390x844, Luke 19:1 with Cross-references On: the foot still reads
// 'Treasury of Scripture Knowledge · CrossReferences.org', and 'CrossReferences.org' is a link to https://crossreferences.org that opens a new tab;
// the tap leaves the sheet open on the same verse. Shot: shots/xref-credit-link.png.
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

test('Luke 19:1: the credit names CrossReferences.org as a link that opens a new tab and leaves the sheet as it was', async ({ page, context }) => {
  await openUnlocked(page);
  await page.goto('/#/?b=luk&c=19&view=english&weave=off');
  await expect(page.locator('[data-reader] [data-verse]').first()).toBeVisible();
  await keep(page, { crossRefs: 'on', layout: 'paragraph' });
  await page.reload();
  const letter = page.locator('[data-reader] [data-verse="1"] [data-xref]').filter({ hasText: /^a$/ });
  await expect(letter).toBeAttached();
  await letter.click();

  const sheet = page.getByRole('dialog', { name: 'Cross-references for Luke 19:1' });
  await expect(sheet).toBeVisible();
  const credit = sheet.locator('[data-xref-credit]');
  await expect(credit).toHaveText('Treasury of Scripture Knowledge · CrossReferences.org');

  const link = credit.getByRole('link', { name: 'CrossReferences.org' });
  await expect(link).toHaveAttribute('href', 'https://crossreferences.org');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await shot(page, 'xref-credit-link');

  // the tap opens a new tab (kept from loading the real site) and the sheet stays open on the same verse
  await context.route('https://crossreferences.org/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>x</title>' }));
  const popup = page.waitForEvent('popup');
  await link.click();
  const tab = await popup;
  expect(tab.url()).toContain('crossreferences.org');
  await tab.close();
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'Luke 19:1' })).toBeVisible();
});
