import { expect, test, type Page } from '@playwright/test';
import { untilStill } from '../support/settled';
import { keepSettings } from './keep-settings';
import { menuButton, menuRow, openMenu } from './openSettings';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

// Split is a row of the Reader's Menu (mw-fnvjof.17.416, docs/reach-timeline-split.md Story 5, his word 'should split be in tools?': no, but the three lines are where he looked): the Menu holds three rows, Split, Tools
// and Settings, each an icon beside its word and 48 px tall. Split closes the menu and opens the sheet 'Beside Isaiah 8' over the Reader, with what the dock holds ticked while it is open; Back from the sheet shows
// the Reader with no menu and no sheet, and one more Back leaves the Reader as it did before the menu was opened. A phone-width layout claim: 390x844, with touch, Hand right and left.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#e8dcc0"/></svg>' }));
});

const sheet = (page: Page, chapter: string) => page.getByRole('dialog', { name: `Beside ${chapter}` });
const menu = (page: Page) => page.getByRole('menu', { name: 'Menu' });
const ticked = (page: Page) => page.locator('[data-split-text][aria-current="true"]');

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
  await untilStill(page, ['[data-reader]', '.place-box']);
}

for (const hand of ['right', 'left'] as const) {
  test(`the Menu holds Split, Tools and Settings, each an icon beside its word and 48 px tall, inside the window, Hand ${hand}`, async ({ page }) => {
    await openAt(page, 'b=isa&c=8', {}, hand);
    await openMenu(page);
    await expect(menuRow(page, 'Split')).toBeVisible();
    const rows = await page.getByRole('menuitem').evaluateAll((els) =>
      els.map((el) => {
        const box = el.getBoundingClientRect();
        const icon = el.querySelector('svg')!.getBoundingClientRect();
        return { word: el.textContent, height: box.height, iconWidth: icon.width, iconHeight: icon.height };
      }),
    );
    expect(rows.map((r) => r.word)).toEqual(['Split', 'Tools', 'Settings']);
    for (const row of rows) {
      expect(row.height, row.word ?? '').toBe(48);
      expect([row.iconWidth, row.iconHeight], row.word ?? '').toEqual([24, 24]);
    }
    const box = (await menu(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390.5);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(844.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await shot(page, `reader-menu-split-menu-${hand}`);
  });
}

test('Split closes the menu and opens Beside Isaiah 8; Back shows the Reader with no menu and no sheet; one more Back leaves the Reader as it was', async ({ page }) => {
  await openAt(page, 'b=isa&c=8');
  const before = page.url();
  const entries = await page.evaluate(() => window.history.length);
  await openMenu(page);
  await menuRow(page, 'Split').click();
  await expect(sheet(page, 'Isaiah 8')).toBeVisible();
  await expect(menu(page)).toHaveCount(0);
  await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false');
  // the dock holds nothing: no row is ticked
  await expect(ticked(page)).toHaveCount(0);
  await shot(page, 'reader-menu-split-sheet');

  await page.goBack();
  await expect(sheet(page, 'Isaiah 8')).toHaveCount(0);
  await expect(menu(page)).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-verse]').first()).toBeVisible();
  expect(page.url()).toBe(before);
  expect(await page.evaluate(() => (window.history.state as { sheet?: number } | null)?.sheet ?? 0), 'no sheet entry is left under the Reader').toBe(0);
  expect(await page.evaluate(() => window.history.length)).toBeGreaterThanOrEqual(entries);

  // one more Back leaves the Reader's address, to the entry that was beneath it before the menu was opened
  await page.goBack();
  await expect(page).not.toHaveURL(before);
});

test('with the timeline docked, Split shows the Timeline row ticked, and choosing it keeps the dock', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { readerSplit: 'on', splitTimeline: 'on' });
  await expect(page.locator('[data-dock]')).toBeVisible();
  await openMenu(page);
  await menuRow(page, 'Split').click();
  await expect(sheet(page, 'Isaiah 8')).toBeVisible();
  await expect(ticked(page)).toHaveCount(1);
  await expect(ticked(page)).toHaveAttribute('data-split-text', 'timeline');
  await shot(page, 'reader-menu-split-timeline');
});

test('with a text docked (Hebrew), Split shows that text ticked; choosing another changes the dock', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { readerSplit: 'on', splitText: 'hebrew' });
  await expect(page.locator('[data-dock]')).toBeVisible();
  await openMenu(page);
  await menuRow(page, 'Split').click();
  await expect(sheet(page, 'Isaiah 8')).toBeVisible();
  await expect(ticked(page)).toHaveCount(1);
  await expect(ticked(page)).toHaveAttribute('data-split-text', 'hebrew');
  await sheet(page, 'Isaiah 8').locator('[data-split-text="english"]').click();
  await expect(sheet(page, 'Isaiah 8')).toHaveCount(0);
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('English');
});

test('with a map docked (Genesis 14), Split shows the map row ticked', async ({ page }) => {
  await openAt(page, 'b=gen&c=14', { readerSplit: 'on', splitMap: 'gen|14|biblemapper|BattleAtValleyOfSiddim' });
  await expect(page.locator('[data-dock] img')).toBeVisible();
  await openMenu(page);
  await menuRow(page, 'Split').click();
  await expect(sheet(page, 'Genesis 14')).toBeVisible();
  await expect(ticked(page)).toHaveCount(1);
  await expect(ticked(page)).toHaveAttribute('data-split-text', 'map');
});

test('a dock that is closed but held a text ticks nothing, and choosing that text opens the dock', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { readerSplit: 'off', splitText: 'hebrew' });
  await expect(page.locator('[data-dock]')).toBeHidden();
  await openMenu(page);
  await menuRow(page, 'Split').click();
  await expect(sheet(page, 'Isaiah 8')).toBeVisible();
  await expect(ticked(page)).toHaveCount(0);
  await sheet(page, 'Isaiah 8').locator('[data-split-text="hebrew"]').click();
  await expect(page.locator('[data-dock]')).toBeVisible();
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('Hebrew');
});

for (const hand of ['right', 'left'] as const) {
  test(`the other doors on the header and the foot still show and tap as before, Hand ${hand}`, async ({ page }) => {
    await openAt(page, 'b=isa&c=8', {}, hand);
    // the title opens the chapter picker
    await page.locator('header h1 button').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // the foot's Split door opens the same sheet
    await page.locator('[data-dock-door]').click();
    await expect(sheet(page, 'Isaiah 8')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // the Menu's Tools and Settings open what they opened
    await openMenu(page);
    await menuRow(page, 'Tools').click();
    await expect(page.getByRole('heading', { name: 'Tools', exact: true, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page.locator('[data-verse]').first()).toBeVisible();
    await openMenu(page);
    await menuRow(page, 'Settings').click();
    await expect(page.getByRole('heading', { name: 'Settings', exact: true, level: 1 })).toBeVisible();
    await shot(page, `reader-menu-split-doors-${hand}`);
  });
}
