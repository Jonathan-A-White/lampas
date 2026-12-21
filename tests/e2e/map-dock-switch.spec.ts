import { expect, test, type Page } from '@playwright/test';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

// A map in the split can switch to another split option (mw-fnvjof.17.519, the Governor's words: "I should be able to switch from a map to another split screen option"): the dock's name
// is a button with the ▾ a text's and the timeline's have; its sheet 'Beside Genesis 14' marks 'A map' as the present row, and choosing a text or Timeline puts that in the dock in
// place of the map. A chapter with no map keeps the muted name as a button to the same sheet. 390x844, run under 'chromium' and 'shots'.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#e8dcc0"/><circle cx="400" cy="250" r="120" fill="#7a9e7e"/></svg>`;
const BATTLE = 'gen|14|biblemapper|BattleAtValleyOfSiddim';
const TITLE = 'The Battle at the Valley of Siddim';

const dock = (page: Page) => page.locator('[data-dock]');
const handle = (page: Page) => dock(page).locator('[data-dock-handle]');
const title = (page: Page) => dock(page).locator('[data-dock-title]');

/** Puts settings in the app's store through raw IndexedDB, as the app wrote them. */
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

/** The dock open on a chapter, holding the battle's map. */
async function openMapDock(page: Page, at: { book: string; chapter: number; heading: string }) {
  await openUnlocked(page);
  await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, { readerSplit: 'on', splitMap: BATTLE, splitSize: '0.45' });
  await page.goto(`/#/?b=${at.book}&c=${at.chapter}`);
  await page.reload();
  await expect(page.getByRole('heading', { name: at.heading, level: 1 })).toBeVisible();
  await expect(dock(page)).toBeVisible();
}

/** Taps the dock's name and returns the sheet it opens. */
async function openChooser(page: Page, chapter: string) {
  const name = handle(page).locator('button[aria-haspopup="dialog"]');
  await expect(name).toContainText('▾');
  await name.click();
  const sheet = page.getByRole('dialog', { name: `Beside ${chapter}` });
  await expect(sheet).toBeVisible();
  return sheet;
}

test.describe('a docked map switches to another split option', () => {
  test('map -> a text: the name is a button with ▾, A map is the present row, English replaces the map', async ({ page }) => {
    await openMapDock(page, { book: 'gen', chapter: 14, heading: 'Genesis 14' });
    await expect(title(page)).toHaveText(TITLE);
    const sheet = await openChooser(page, 'Genesis 14');
    await expect(sheet.locator('[data-split-text="map"]')).toHaveAttribute('aria-current', 'true');
    await expect(sheet.locator('[data-split-text="english"]')).not.toHaveAttribute('aria-current', 'true');
    await expect(sheet.locator('[data-split-text="timeline"]')).not.toHaveAttribute('aria-current', 'true');
    await shot(page, 'map-dock-switch-chooser');

    await sheet.locator('[data-split-text="english"]').click();
    await expect(sheet).toBeHidden();
    await expect(title(page)).toHaveText('English');
    await expect(dock(page).locator('[data-dock-verse]').first()).toBeAttached();
    await expect(dock(page).locator('img')).toHaveCount(0);
    await shot(page, 'map-dock-switch-english');

    // and the name still opens the chooser, now with English ticked and the map no longer the present row
    const again = await openChooser(page, 'Genesis 14');
    await expect(again.locator('[data-split-text="english"]')).toHaveAttribute('aria-current', 'true');
    await expect(again.locator('[data-split-text="map"]')).not.toHaveAttribute('aria-current', 'true');
  });

  test('map -> Timeline: the strip replaces the map in the dock', async ({ page }) => {
    await openMapDock(page, { book: 'gen', chapter: 14, heading: 'Genesis 14' });
    await expect(title(page)).toHaveText(TITLE);
    const sheet = await openChooser(page, 'Genesis 14');
    await expect(sheet.locator('[data-split-text="map"]')).toHaveAttribute('aria-current', 'true');
    await sheet.locator('[data-split-text="timeline"]').click();
    await expect(sheet).toBeHidden();
    await expect(page.locator('[data-timeline-strip]')).toBeVisible();
    await expect(title(page)).toHaveText(/Timeline/);
    await expect(dock(page).locator('img')).toHaveCount(0);
    await shot(page, 'map-dock-switch-timeline');
  });

  test('a chapter with no map: the muted name is a button that opens the same sheet, with no row marked A map', async ({ page }) => {
    await openMapDock(page, { book: 'nam', chapter: 2, heading: 'Nahum 2' });
    await expect(title(page)).toHaveText('No map for Nahum 2');
    const sheet = await openChooser(page, 'Nahum 2');
    await expect(sheet.locator('[data-split-text="map"]')).toHaveCount(0);
    await sheet.locator('[data-split-text="english"]').click();
    await expect(title(page)).toHaveText('English');
  });
});
