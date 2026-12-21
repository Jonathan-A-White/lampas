import { expect, test, type Page } from '@playwright/test';
import { swipe } from '../support/gesture';
import { keepSettings } from './keep-settings';
import { shot } from './shot';
import { openUnlocked } from './unlocked';
import { openVerseView } from './verse-view';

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

// The Maps sheet opened from the split chooser's 'A map' row leads back to the chooser (mw-fnvjof.17.521, the Governor's words: "I should be able to switch from a map to another split screen
// option"): its title 'Maps for Joshua 2 ▾' is a button (aria-haspopup=dialog) that closes the sheet and opens 'Beside Joshua 2' again, with what the dock holds ticked. Close, Back, Escape and a
// swipe down do what they did. A Maps sheet opened from the Verse view's 'Maps · N' has a plain title. The page's clock is installed before it opens, for the swipe.
test.describe('the Maps sheet opened from the chooser leads back to the chooser', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
  });

  const mapsSheet = (page: Page) => page.getByRole('dialog', { name: /^Maps for Joshua 2/ });
  const chooser = (page: Page) => page.getByRole('dialog', { name: 'Beside Joshua 2' });
  const titleButton = (page: Page) => mapsSheet(page).locator('h2 button[aria-haspopup="dialog"]');

  /** Joshua 2 with the dock holding `held` ('timeline', 'map' or nothing), settings kept as the app writes them. */
  async function openJoshua(page: Page, held: 'timeline' | 'map' | 'nothing') {
    await openUnlocked(page);
    await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: PICTURE }));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
    const settings: Record<string, string> = { immersiveHint: 'off' };
    if (held === 'timeline') Object.assign(settings, { readerSplit: 'on', splitTimeline: 'on', splitSize: '0.45' });
    if (held === 'map') Object.assign(settings, { readerSplit: 'on', splitMap: 'jos|2|biblemapper|IsraelEntersPromisedLand', splitSize: '0.45' });
    await keepSettings(page, settings);
    await page.goto('/#/?b=jos&c=2');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Joshua 2', level: 1 })).toBeVisible();
    if (held !== 'nothing') await expect(dock(page)).toBeVisible();
  }

  /** The dock's name, then 'A map': the Maps sheet. */
  async function mapFromDock(page: Page) {
    await handle(page).locator('button[aria-haspopup="dialog"]').click();
    await expect(chooser(page)).toBeVisible();
    await chooser(page).locator('[data-split-text="map"]').click();
    await expect(mapsSheet(page)).toBeVisible();
    await expect(chooser(page)).toBeHidden();
  }

  const historyOf = (page: Page) => page.evaluate(() => ({ length: window.history.length, sheet: (window.history.state as { sheet?: number } | null)?.sheet ?? 0, hash: window.location.hash }));

  test('timeline docked: the title is a button with ▾; a tap closes the Maps sheet and opens Beside Joshua 2 with Timeline ticked; English docks the English text', async ({ page }) => {
    await openJoshua(page, 'timeline');
    await mapFromDock(page);
    await expect(mapsSheet(page).locator('h2')).toHaveText(/^Maps for Joshua 2\s?▾$/);
    await expect(titleButton(page)).toBeVisible();
    await shot(page, 'maps-title-leads-back');
    await titleButton(page).click();
    await expect(mapsSheet(page)).toBeHidden();
    await expect(chooser(page)).toBeVisible();
    await expect(chooser(page).locator('[data-split-text="timeline"]')).toHaveAttribute('aria-current', 'true');
    await chooser(page).locator('[data-split-text="english"]').click();
    await expect(chooser(page)).toBeHidden();
    await expect(title(page)).toHaveText('English');
    await expect(dock(page).locator('[data-dock-verse]').first()).toBeAttached();
    // one Back does not skip a screen: no sheet left over, the entry is the chapter's alone
    expect((await historyOf(page)).sheet).toBe(0);
  });

  test('a map docked: the title leads back, with A map ticked', async ({ page }) => {
    await openJoshua(page, 'map');
    await mapFromDock(page);
    await titleButton(page).click();
    await expect(chooser(page)).toBeVisible();
    await expect(chooser(page).locator('[data-split-text="map"]')).toHaveAttribute('aria-current', 'true');
  });

  test('nothing docked, the chooser opened from the Verse view\'s Split: the title leads back to the chooser', async ({ page }) => {
    await openJoshua(page, 'nothing');
    const view = await openVerseView(page, 1);
    await view.locator('[data-split-door]').click();
    await expect(chooser(page)).toBeVisible();
    await chooser(page).locator('[data-split-text="map"]').click();
    const sheet = page.getByRole('dialog', { name: /^Maps for Joshua 2:1/ });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('h2')).toHaveText(/▾$/);
    await sheet.locator('h2 button[aria-haspopup="dialog"]').click();
    await expect(sheet).toBeHidden();
    await expect(chooser(page)).toBeVisible();
    // Back from the chooser leaves the sheets, and the Verse view is still the screen
    await page.goBack();
    await expect(chooser(page)).toBeHidden();
    await expect(view).toBeVisible();
  });

  test('Close, Back, Escape and a swipe down leave him where they did: on the screen beneath, with no sheet entry left', async ({ page }) => {
    await openJoshua(page, 'timeline');
    const before = await historyOf(page);
    for (const leave of ['Close', 'Back', 'Escape', 'swipe'] as const) {
      await mapFromDock(page);
      if (leave === 'Close') await mapsSheet(page).getByRole('button', { name: 'Close', exact: true }).click();
      if (leave === 'Back') await page.goBack();
      if (leave === 'Escape') await page.keyboard.press('Escape');
      if (leave === 'swipe') {
        const box = (await mapsSheet(page).getByTestId('maps-handle').boundingBox())!;
        await swipe(page, [box.x + box.width / 2 - 60, box.y + 12], [box.x + box.width / 2 - 60, box.y + 300], { with: 'touch', steps: 6, restMs: 80 });
      }
      await expect(mapsSheet(page)).toBeHidden();
      await expect(chooser(page)).toBeHidden();
      await expect(title(page)).toHaveText(/Timeline/);
      await expect.poll(async () => (await historyOf(page)).sheet).toBe(0);
      expect((await historyOf(page)).hash).toBe(before.hash);
    }
  });

  test('Back after switching goes one screen, not two: the chooser, the Maps sheet and the title swap leave one entry', async ({ page }) => {
    await openJoshua(page, 'timeline');
    await mapFromDock(page);
    await titleButton(page).click();
    await expect(chooser(page)).toBeVisible();
    await expect.poll(async () => (await historyOf(page)).sheet).toBe(1);
    await page.goBack();
    await expect(chooser(page)).toBeHidden();
    await expect.poll(async () => (await historyOf(page)).sheet).toBe(0);
    await expect(page.getByRole('heading', { name: 'Joshua 2', level: 1 })).toBeVisible();
    await expect(dock(page)).toBeVisible();
  });

  test('a Maps sheet opened from the Verse view\'s Maps · N has a plain title, no ▾', async ({ page }) => {
    await openJoshua(page, 'nothing');
    const view = await openVerseView(page, 1);
    await view.getByRole('button', { name: /^Maps · \d+$/ }).click();
    const sheet = page.getByRole('dialog', { name: /^Maps for Joshua 2:1/ });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('h2')).toHaveText(/^Maps for Joshua 2:1$/);
    await expect(sheet.locator('h2 button')).toHaveCount(0);
  });
});
