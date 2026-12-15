// tests/e2e/resume-swipe.spec.ts — a swipe up on the Reader's 'Resume · <place>' bar puts it away (mw-fnvjof.17.390): the bar slides up and fades, the first line of the chapter moves up
// into the room the bar had (no empty strip is left), and the saved place is forgotten for good (mw-fnvjof.17.399): the bar is not drawn again when the chapter is opened again.
// The bar carries a small grab handle, the hint that it can be swiped.
// A reference card's Resume pair (mw-fnvjof.17.447) in the installed app's 48 px floor: it lies wholly above that floor, so a swipe up that starts in the floor (Android's swipe up for Home) is not on it and leaves
// the saved place kept, while a swipe up that starts on the pair forgets it.
// A phone-width layout claim (390x844).
import { expect, test, type Page } from '@playwright/test';
import { settledBox, swipe } from '../support/gesture';
import { asInstalledApp } from './installed';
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

test.describe('a reference card\'s Resume pair in the installed app', () => {
  const NAV_BAR = 48;
  const HEADING = '1 Peter 4:11';

  /** The installed app on a phone that does not report its bar (the 48 px floor), the card of 1 Peter 4:11 opened from a share, with a place kept for it. */
  async function openCard(page: Page) {
    await asInstalledApp(page);
    await page.addInitScript(
      ([key, heading]) => {
        if (!window.localStorage.getItem(key)) window.localStorage.setItem(key, JSON.stringify({ [`ref:${heading}`]: { heading, verse: 11, label: heading } }));
      },
      [PLACES, HEADING],
    );
    await openUnlocked(page);
    await page.goto('/');
    await expect(page.locator('[data-verse]').first()).toBeVisible();
    await page.evaluate(
      (text) =>
        new Promise<void>((resolve, reject) => {
          const open = indexedDB.open('lampas');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction(['shares'], 'readwrite');
            tx.objectStore('shares').add({ id: 'peter', createdAt: Date.now(), text, files: [] });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
        }),
      `If anyone speaks, as one who speaks oracles of God (${HEADING}).`,
    );
    await page.goto('/#/share?s=peter');
    await page.getByRole('link', { name: HEADING, exact: true }).tap();
    const card = page.getByRole('dialog', { name: HEADING, exact: true });
    await expect(card).toBeVisible();
    const resume = card.getByRole('button', { name: `Resume · ${HEADING}` });
    await expect(resume).toBeVisible();
    // the card is placed again when its chapter arrives: wait for it to stand still
    return { card, resume, box: await settledBox(resume) };
  }

  const kept = (page: Page) => page.evaluate((key) => window.localStorage.getItem(key) ?? '', PLACES);

  // a short window too (the card takes the whole layer there, over its reference): the pair still stands above the floor
  for (const windowHeight of [844, 560]) {
    test(`at 390x${windowHeight}: a swipe up that starts in the bottom 48 px, under the pair, leaves the place kept`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: windowHeight });
      await swipeFromTheFloor(page);
    });
  }

  async function swipeFromTheFloor(page: Page) {
    const { card, resume, box } = await openCard(page);
    const height = await page.evaluate(() => window.innerHeight);
    // the pair is wholly above the floor the phone's bar covers: nothing of it is where Android's swipe up for Home starts
    expect(box.y + box.height).toBeLessThanOrEqual(height - NAV_BAR);
    await shot(page, 'resume-swipe-card-before');
    // a finger from the floor under the pair, straight up past it, 60 px or more
    await swipe(page, [box.x + box.width / 2, height - 10], [box.x + box.width / 2, box.y - 20], { with: 'touch' });
    await page.clock.runFor(1000); // the slide takes 200 ms of the page's clock: past it, nothing has gone
    await expect(card).toBeVisible();
    await expect(resume).toBeVisible();
    expect(await kept(page)).toContain(HEADING);
  }

  test('a swipe up that starts on the pair forgets the place: Play is left', async ({ page }) => {
    const { card, resume, box } = await openCard(page);
    await swipe(page, [box.x + box.width / 2, box.y + box.height / 2], [box.x + box.width / 2, box.y - 60], { with: 'touch' });
    await page.clock.runFor(1000);
    await expect(resume).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    expect(await kept(page)).not.toContain(`ref:${HEADING}`);
    await shot(page, 'resume-swipe-card-after');
  });
});
