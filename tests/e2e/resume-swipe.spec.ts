// tests/e2e/resume-swipe.spec.ts — a swipe up on the Reader's 'Resume · <place>' bar puts it away (mw-fnvjof.17.390): the bar slides up and fades, the first line of the chapter moves up
// into the room the bar had (no empty strip is left), and the saved place is forgotten for good (mw-fnvjof.17.399): the bar is not drawn again when the chapter is opened again.
// The bar carries a small grab handle, the hint that it can be swiped.
// A phone-width layout claim (390x844).
import { expect, test } from '@playwright/test';
import { settledBox, swipe } from '../support/gesture';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

// The app times a swipe by the page's clock (SWIPE_MAX_MS): tests/support/gesture.ts swipe drives it, so the page clock is installed before the page opens.
test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

const PLACES = 'lampas.passagePlaces';

test('a swipe up on the Resume bar puts it away, the first verse moves up into its room, and the place is forgotten for good', async ({ page }) => {
  await page.addInitScript(
    ([key]) => {
      // Isaiah 5 left at verse 12 (src/speech/passagePlace.ts chapterKey)
      if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, JSON.stringify({ 'chapter:isa.5': { heading: 'Isaiah 5', verse: 12, label: 'Isaiah 5:12' } }));
    },
    [PLACES],
  );
  await openUnlocked(page);
  await page.goto('/#/?b=isa&c=5&view=english&weave=off');
  await expect(page.getByRole('heading', { name: 'Isaiah 5', level: 1 })).toBeVisible();
  const bar = page.locator('[data-resume-offer]');
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('Resume · Isaiah 5:12');
  // the hint: a grab handle on the bar's top edge, inside the bar and drawn
  const hint = bar.locator('[data-swipe-hint]');
  await expect(hint).toBeVisible();
  const hintBox = (await hint.boundingBox())!;
  expect(hintBox.width).toBeGreaterThan(16);
  expect(hintBox.height).toBeLessThan(8);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const first = page.locator('[data-verse="1"]');
  await expect(first).toBeVisible();
  const barBox = await settledBox(bar);
  const before = await settledBox(first);
  await shot(page, 'resume-swipe-before');
  expect(await settledBox(bar)).toEqual(barBox);

  // a finger swipe up from the middle of the bar's right edge (not on a button; a press near the bar's lower edge is the text's) to above it, 60 px or more
  await swipe(page, [barBox.x + barBox.width - 20, barBox.y + barBox.height / 2], [barBox.x + barBox.width - 24, 20], { with: 'touch' });
  await expect(bar).toHaveCount(0);
  // the verse moved up by the bar's own height: no empty strip is left
  await expect
    .poll(async () => before.y - (await first.boundingBox())!.y, { intervals: [200] })
    .toBeGreaterThanOrEqual(barBox.height - 1);
  await shot(page, 'resume-swipe-after');
  // the place is forgotten: it is no longer in the device's store, and the chapter opened again offers nothing
  expect(await page.evaluate((key) => window.localStorage.getItem(key) ?? '', PLACES)).not.toContain('Isaiah 5:12');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Isaiah 5', level: 1 })).toBeVisible();
  await expect(page.locator('[data-resume-offer]')).toHaveCount(0);
});
