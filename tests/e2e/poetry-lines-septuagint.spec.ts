// A Septuagint verse of poetry in lines in English, Weave and Greek (mw-u2w5klk.508, docs/data.md 'Poetry lines'): Isaiah 6:3 (the seraphs' cry) at 390x844 is more than one line on each tab, Isaiah 6:1 (prose) is none. Neither Swete
// nor Brenton marks lines: they are borrowed from the BSB's lines of the same verse. Light and dark. public/data-lxx ships no chapter in the gate: Isaiah 6 is the fixture of tests/fixtures/lxx-poetry, the index (tests/fixtures/data-lxx) given Isaiah beside the others.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  await page.route('**/data-lxx/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/data-lxx\//, '');
    let body = readFileSync(`tests/fixtures/${path === 'isa/6.json' ? 'lxx-poetry' : 'data-lxx'}/${path}`, 'utf8');
    if (path === 'index.json') {
      const index = JSON.parse(body) as { books: unknown[] };
      index.books.push({ code: 'isa', name: 'Isaiah', chapters: 6, verses: [0, 0, 0, 0, 0, 13], fingerprints: ['', '', '', '', '', ''], lang: 'grc', lampasChapters: [[], [], [], [], [], [6]], lampas: 'isa' });
      body = JSON.stringify(index);
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });
});

/** Puts a setting in the app's store through raw IndexedDB, as the app wrote it. */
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

const choice = (page: Page, name: string) => page.getByRole('group', { name: 'Language', exact: true }).getByRole('button', { name, exact: true });
const linesOf = (page: Page, verse: number) => page.locator(`[data-verse="${verse}"] [data-line]`);
const noSideways = async (page: Page): Promise<void> => {
  const wide = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(wide.scroll).toBeLessThanOrEqual(wide.client);
};

for (const scheme of ['light', 'dark'] as const) {
  test(`Isaiah 6 in the Septuagint (${scheme}): 6:3 is lines in English, Weave and Greek, 6:1 is running text`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openUnlocked(page);
    await page.goto('/#/settings');
    const septuagint = page.getByRole('group', { name: 'Old Testament in Greek (Septuagint)', exact: true });
    await septuagint.getByRole('button', { name: 'On', exact: true }).click();
    await expect(septuagint.getByRole('button', { name: 'On', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await keep(page, 'weave', 'solid');
    await page.goto('/#/?b=isa&c=6');
    await page.reload();
    await expect(page.locator('[data-verse="3"]')).toBeVisible();
    for (const tab of ['English', 'Weave', 'Greek']) {
      await choice(page, tab).click();
      await expect(choice(page, tab)).toHaveAttribute('aria-pressed', 'true');
      expect(await linesOf(page, 3).count(), `${tab}: Isaiah 6:3`).toBeGreaterThan(1);
      expect(await linesOf(page, 5).count(), `${tab}: Isaiah 6:5`).toBeGreaterThan(1);
      await expect(linesOf(page, 1)).toHaveCount(0);
      await noSideways(page);
    }
    await choice(page, 'English').click();
    await expect(choice(page, 'English')).toHaveAttribute('aria-pressed', 'true');
    await expect(linesOf(page, 3).first()).toContainText('they said');
    await page.locator('[data-verse="3"]').scrollIntoViewIfNeeded();
    await shot(page, `poetry-septuagint-isaiah-6-${scheme}`);
  });
}
