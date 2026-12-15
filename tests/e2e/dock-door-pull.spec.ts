import { expect, test, type Locator, type Page } from '@playwright/test';
import { pageTime, swipe, touchHoldFor } from '../support/gesture';
import { untilStill } from '../support/settled';
import { keepSettings } from './keep-settings';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

// No swipe up on the chapter line raises the dock (mw-fnvjof.17.446, his word: on Android a swipe up from the bottom edge to Home or Recents starts on that row and used to open the split): a finger put down on
// the Reader's foot row and moved up, however far and fast, opens nothing and leaves the line's tap (opens the chapter) and hold (copies it); the Split button is the way, and a tap on it opens what it opens (the
// dock with what it held, or the sheet 'Beside Isaiah 8' on a phone that has docked nothing). A phone-width layout claim: 390x844, with touch.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install();
});

const door = (page: Page) => page.locator('[data-dock-door]');
const dock = (page: Page) => page.locator('[data-dock]');
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Beside Isaiah 8' });

/** Opens a chapter with `settings` kept and the hand set. `hints: true` leaves the tips due. */
async function openAt(page: Page, address: string, settings: Record<string, string> = {}, { hints = false, hand = 'right' }: { hints?: boolean; hand?: 'left' | 'right' } = {}) {
  await openUnlocked(page, { hints });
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

/** The middle of the foot row, where a finger is put down. */
async function rowMiddle(page: Page): Promise<[number, number]> {
  const box = (await page.locator('.place-box').boundingBox())!;
  return [box.x + box.width / 2, box.y + box.height / 2];
}

interface Swipe {
  /** px up (positive) */
  up?: number;
  /** px across */
  across?: number;
  /** where it lands across the glass, instead of the middle */
  at?: number;
}

/** A finger down on the foot row and moved up, then lifted after a short rest: the swipe up that Android's gesture bar starts from the foot, and that once raised the dock. */
async function swipeUp(page: Page, { up = 90, across = 0, at }: Swipe = {}): Promise<void> {
  const [x, y] = await rowMiddle(page);
  const from: [number, number] = [at ?? x, y];
  await swipe(page, from, [from[0] + across, from[1] - up], { with: 'touch', steps: 6, restMs: 100 });
}

/** Nothing opened: no dock, no sheet. */
async function nothingOpened(page: Page): Promise<void> {
  await untilStill(page, ['[data-reader]', '.place-box']);
  await expect(dock(page)).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(door(page)).toHaveAttribute('aria-pressed', 'false');
}

/** The line still works: a hold of 500 ms copies the chapter, and a tap opens the whole chapter in the Verse view. */
async function lineStillWorks(page: Page): Promise<void> {
  const line = page.locator('button[data-place-line]');
  await touchHoldFor(page, line, 650);
  await expect(page.getByRole('status').filter({ hasText: 'Copied Isaiah 8' })).toBeVisible();
  await pageTime(page, 3200);
  await line.tap();
  await expect(page.getByRole('region', { name: 'Verse view' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Verse view' })).toBeHidden();
  await expect(door(page)).toBeVisible();
}

test.describe('a swipe up from the foot row opens nothing, however it is made', () => {
  test('a swipe up of 90 px from the middle of the row, with the timeline held', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await swipeUp(page);
    await nothingOpened(page);
    await lineStillWorks(page);
    await shot(page, 'dock-door-swipe-up-nothing');
  });

  test('a phone that has docked nothing: no sheet either', async ({ page }) => {
    await openAt(page, 'b=isa&c=8');
    await swipeUp(page);
    await nothingOpened(page);
  });

  test('Turn pages: the same', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { readingMode: 'pages', splitTimeline: 'on' });
    await swipeUp(page);
    await nothingOpened(page);
  });

  test('the Immersive reader with the bars away: the same', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { immersiveReader: 'on', splitTimeline: 'on' });
    await page.locator('[data-reader]').evaluate((el) => void (el.scrollTop += 600));
    await expect(page.locator('[data-reader-chips]')).toBeHidden();
    await untilStill(page, ['[data-reader]', '.place-box']);
    await swipeUp(page);
    await nothingOpened(page);
  });

  test('a long swipe, and one from near a side edge', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await swipeUp(page, { up: 200 });
    await nothingOpened(page);
    await swipeUp(page, { at: 12 });
    await nothingOpened(page);
    await swipeUp(page, { at: 378 });
    await nothingOpened(page);
  });

  test('the row no longer takes the browser\'s touch for itself', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    expect(await page.locator('.place-box').evaluate((el) => getComputedStyle(el).touchAction)).not.toBe('none');
  });
});

test('a drag that starts in the text scrolls the text and opens nothing', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
  const reader = page.locator('[data-reader]');
  const [text, row] = [(await reader.boundingBox())!, (await page.locator('.place-box').boundingBox())!];
  const before = await reader.evaluate((el) => el.scrollTop);
  // from low in the text's box, up past where the row stands
  const from: [number, number] = [195, text.y + text.height - 20];
  expect(from[1]).toBeLessThan(row.y);
  await swipe(page, from, [195, from[1] - 160], { with: 'touch', steps: 8, restMs: 100 });
  await untilStill(page, ['[data-reader]']);
  expect(await reader.evaluate((el) => el.scrollTop)).toBeGreaterThan(before + 20);
  await nothingOpened(page);
});

test.describe('the Split button is the way', () => {
  for (const hand of ['right', 'left'] as const) {
    test(`a phone that has docked nothing: a tap opens the sheet Beside Isaiah 8, Hand ${hand}`, async ({ page }) => {
      await openAt(page, 'b=isa&c=8', {}, { hand });
      await door(page).tap();
      await expect(sheet(page)).toBeVisible();
      await expect(sheet(page).getByRole('button', { name: /^Timeline/ })).toBeVisible();
      await shot(page, `dock-door-pull-sheet-${hand}`);
    });

    test(`the timeline held: a tap opens the dock with it at its size, no sheet, Hand ${hand}`, async ({ page }) => {
      await openAt(page, 'b=isa&c=8', { splitTimeline: 'on', splitSize: '0.4' }, { hand });
      await expect(door(page)).toHaveAttribute('aria-pressed', 'false');
      await door(page).tap();
      await expect(dock(page)).toBeVisible();
      await expect(page.locator('[data-timeline-strip]')).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
      await untilStill(page, ['[data-reader]', '[data-dock]']);
      const [box, split] = [(await page.locator('[data-reader-box]').boundingBox())!, (await dock(page).boundingBox())!];
      expect(Math.abs(split.height / box.height - 0.4), 'at the size he left it').toBeLessThan(0.06);
      await shot(page, `dock-door-pull-open-${hand}`);
    });
  }
});

test('with the dock open a swipe up on the row does nothing; the button closes it', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { readerSplit: 'on', splitTimeline: 'on' });
  await expect(dock(page)).toBeVisible();
  await swipeUp(page);
  await untilStill(page, ['[data-reader]', '[data-dock]']);
  await expect(dock(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
});

test.describe('sideways, 844x390: the dock stands at the side', () => {
  test.use({ viewport: { width: 844, height: 390 } });
  test('a swipe up does nothing and the button opens it', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await swipeUp(page, { up: 90 });
    await nothingOpened(page);
    await door(page).click();
    await expect(dock(page)).toBeVisible();
    await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
    await shot(page, 'dock-door-pull-sideways');
  });
});

/** The card of the first close: under Tips, drawn once. */
const card = (page: Page): Locator => page.locator('[data-hint-card="dock-back"]');

test.describe('the hint of the first close', () => {
  test('the first time he closes the dock a Tip names the Split button; it is shown once', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { readerSplit: 'on', splitTimeline: 'on' }, { hints: true });
    await expect(card(page)).toHaveCount(0);
    await door(page).click();
    await expect(dock(page)).toBeHidden();
    await expect(card(page)).toBeVisible();
    await expect(card(page)).toContainText(/split button/i);
    await expect(card(page)).not.toContainText(/pull|swipe/i);
    await shot(page, 'dock-door-pull-hint');
    // opened again, the card is gone for good: a second close shows none
    await door(page).click();
    await expect(dock(page)).toBeVisible();
    await expect(card(page)).toHaveCount(0);
    await door(page).click();
    await expect(dock(page)).toBeHidden();
    await expect(card(page)).toHaveCount(0);
    // and a reload does not bring it back
    await page.reload();
    await expect(door(page)).toBeVisible();
    await expect(card(page)).toHaveCount(0);
  });
});
