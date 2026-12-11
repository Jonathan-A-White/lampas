import { expect, test, type Locator, type Page } from '@playwright/test';
import { drag, pageTime, swipe, touchHoldFor } from '../support/gesture';
import { pauseNow } from '../support/hold';
import { untilStill } from '../support/settled';
import { keepSettings } from './keep-settings';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

// A pull up on the chapter line raises the dock (mw-fnvjof.17.417, docs/reach-timeline-split.md Story 3): a finger put down on the middle of the Reader's foot row and moved up 60 px or more within 600 ms,
// more up than across, opens what the Split button opens (the dock with what it held, or the sheet 'Beside Isaiah 8' on a phone that has docked nothing). It is one gesture of the row only: a short, slow or
// sideways pull, one from a side edge and one with a second finger do nothing and leave the line's tap (opens the chapter) and hold (copies it); a drag in the text scrolls the text; with the dock open, or standing
// at the side (844x390), the pull does nothing. A phone-width layout claim: 390x844, with touch.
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

interface Pull {
  /** px up (positive) */
  up?: number;
  /** px across */
  across?: number;
  /** how long the finger takes, on the page's clock */
  ms?: number;
  /** where it lands across the glass, instead of the middle */
  at?: number;
}

/** A finger down on the foot row, moved up, and lifted after a short rest, as a thumb pulls. */
async function pull(page: Page, { up = 90, across = 0, ms = 200, at }: Pull = {}): Promise<void> {
  const [x, y] = await rowMiddle(page);
  const from: [number, number] = [at ?? x, y];
  await drag(page, from, [from[0] + across, from[1] - up], { ms, steps: 6 });
}

/** A pull a second finger lands in: the first goes up 40 px, the second lands, then both go on. */
async function pullWithSecondFinger(page: Page): Promise<void> {
  const [x, y] = await rowMiddle(page);
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id?: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await pauseNow(page);
  try {
    await send('touchStart', [{ x, y, id: 1 }]);
    await send('touchMove', [{ x, y: y - 40, id: 1 }]);
    await send('touchStart', [{ x, y: y - 40, id: 1 }, { x: x + 80, y: y - 200, id: 2 }]);
    await send('touchMove', [{ x, y: y - 100, id: 1 }, { x: x + 80, y: y - 260, id: 2 }]);
    await send('touchEnd', []);
  } finally {
    await page.clock.resume();
    await cdp.detach();
  }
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

test.describe('a pull of 60 px or more in 600 ms, more up than across, from the middle of the foot row', () => {
  for (const hand of ['right', 'left'] as const) {
    test(`a phone that has docked nothing: the sheet Beside Isaiah 8 opens, Hand ${hand}`, async ({ page }) => {
      await openAt(page, 'b=isa&c=8', {}, { hand });
      await pull(page);
      await expect(sheet(page)).toBeVisible();
      await expect(sheet(page).getByRole('button', { name: /^Timeline/ })).toBeVisible();
      await shot(page, `dock-door-pull-sheet-${hand}`);
    });

    test(`the timeline held: the dock opens with it at its size, no sheet, Hand ${hand}`, async ({ page }) => {
      await openAt(page, 'b=isa&c=8', { splitTimeline: 'on', splitSize: '0.4' }, { hand });
      await expect(door(page)).toHaveAttribute('aria-pressed', 'false');
      await pull(page, { up: 60, ms: 590 });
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

  test('Turn pages: the same pull', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { readingMode: 'pages', splitTimeline: 'on' });
    await pull(page);
    await expect(dock(page)).toBeVisible();
    await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
  });

  test('the Immersive reader with the bars away: the same pull, and the bars stay away', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { immersiveReader: 'on', splitTimeline: 'on' });
    await page.locator('[data-reader]').evaluate((el) => void (el.scrollTop += 600));
    await expect(page.locator('[data-reader-chips]')).toBeHidden();
    await untilStill(page, ['[data-reader]', '.place-box']);
    await pull(page);
    await expect(dock(page)).toBeVisible();
    await expect(page.locator('[data-reader-chips]')).toBeHidden();
  });
});

test.describe('what is not a pull opens nothing, and the line still opens the chapter on a tap and copies it on a hold', () => {
  test('a pull of 30 px', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await pull(page, { up: 30 });
    await nothingOpened(page);
    await lineStillWorks(page);
  });

  test('a pull that takes over 600 ms', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await pull(page, { up: 90, ms: 700 });
    await nothingOpened(page);
    await lineStillWorks(page);
  });

  test('a move more across than up', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await pull(page, { up: 70, across: 100, at: 120 });
    await nothingOpened(page);
    await lineStillWorks(page);
  });

  test('a start within 24 px of either side edge', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await pull(page, { at: 12 });
    await nothingOpened(page);
    await pull(page, { at: 378 });
    await nothingOpened(page);
    await lineStillWorks(page);
  });

  test('a second finger landing', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await pullWithSecondFinger(page);
    await nothingOpened(page);
    await lineStillWorks(page);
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

test('with the dock open the pull does nothing; the pull on the handle row is the dock\'s own', async ({ page }) => {
  await openAt(page, 'b=isa&c=8', { readerSplit: 'on', splitTimeline: 'on' });
  await expect(dock(page)).toBeVisible();
  await pull(page);
  await untilStill(page, ['[data-reader]', '[data-dock]']);
  await expect(dock(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
});

test.describe('sideways, 844x390: the dock stands at the side', () => {
  test.use({ viewport: { width: 844, height: 390 } });
  test('the pull does nothing and the button opens it', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await pull(page, { up: 90 });
    await nothingOpened(page);
    await door(page).click();
    await expect(dock(page)).toBeVisible();
    await expect(door(page)).toHaveAttribute('aria-pressed', 'true');
    await shot(page, 'dock-door-pull-sideways');
  });
});

test.describe('Reduce motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the pull opens the dock with no slide', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { splitTimeline: 'on' });
    await pull(page);
    await expect(dock(page)).toBeVisible();
    // the app's own rule for Reduce motion (src/index.css) makes every transition and animation 0.01 ms: nothing is seen to slide
    const longest = await page.evaluate(() => Math.max(0, ...document.getAnimations().map((a) => Number(a.effect?.getTiming().duration ?? 0))));
    expect(longest, 'no slide: every animation under a millisecond').toBeLessThan(1);
    const transition = await dock(page).evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(transition.split(',').every((d) => parseFloat(d) < 0.001)).toBe(true);
    await shot(page, 'dock-door-pull-reduced-motion');
  });
});

/** The card of the first close: under Tips, drawn once. */
const card = (page: Page): Locator => page.locator('[data-hint-card="dock-pull"]');

test.describe('the hint of the pull', () => {
  test('the first time he closes the dock a Tip says the line can be pulled up; it is shown once', async ({ page }) => {
    await openAt(page, 'b=isa&c=8', { readerSplit: 'on', splitTimeline: 'on' }, { hints: true });
    await expect(card(page)).toHaveCount(0);
    await door(page).click();
    await expect(dock(page)).toBeHidden();
    await expect(card(page)).toBeVisible();
    await expect(card(page)).toContainText(/pull/i);
    await shot(page, 'dock-door-pull-hint');
    // opened again, the card is gone for good: a second close shows none
    await pull(page);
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
