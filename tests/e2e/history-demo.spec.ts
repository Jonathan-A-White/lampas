// The whole of Lampas History as the Governor will try it (mw-fi2wq9i.23; the epic mw-fi2wq9i's Demo, steps 1 to 6), walked in one run on the built app: two cross-references from Genesis 1, Back
// twice and another reference; the path with both its branches in Tools > History, and a stop tapped; the clock's last places, and Back held; the Shelf; the List with a slip in a word and 'yesterday';
// History beside the passage, a stop moving the passage while the thread stays. Each step's own spec holds its measures; this one holds that they are one thing. Step 7, the tutor and its switch, is
// proved in tests/unit/history-tutor.test.ts and features/history.feature. In light at 390 px, in dark at 360 px and with large text at 360 px. Shots: shots/history-demo-<look>-<step>.png.
import { expect, test, type Page } from '@playwright/test';
import { DAY, go, made, MIN } from '../support/history-samples';
import { nextMorning, openWith, put } from './history-store';
import { openTool } from './openSettings';
import { shot } from './shot';

const LOOKS = [
  { look: 'light', width: 390, height: 844, scheme: 'light', percent: 100 },
  { look: 'dark', width: 360, height: 740, scheme: 'dark', percent: 100 },
  { look: 'large', width: 360, height: 740, scheme: 'light', percent: 160 },
] as const;

const arrow = (page: Page, way: 'back' | 'forward' | 'clock') => page.locator(`[data-foot-nav] [data-way="${way}"]`);
const views = (page: Page) => page.getByRole('navigation', { name: 'Places view' });
const xrefs = (page: Page) => page.locator('[data-xref-sheet]');
const dock = (page: Page) => page.locator('[data-dock]');

/** The Reader stands on this chapter, its text drawn. */
async function on(page: Page, name: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
  await expect(page.locator('[data-reader] [data-verse="1"]').first()).toBeAttached();
}

/** Follows a cross-reference: the letter of a verse (`again`: Back has opened its list), its passage in the list, Open on the card. */
async function follow(page: Page, verse: number, phrase: RegExp, passage: RegExp, arrives: string, again = false): Promise<void> {
  const list = xrefs(page);
  if (!again) await page.locator(`[data-reader] [data-verse="${verse}"] [data-xref]`).first().tap();
  await expect(list).toBeVisible();
  const chip = list.locator('a[data-xref-chip]').filter({ hasText: passage });
  if (!(await chip.first().isVisible())) await list.getByRole('button', { name: phrase }).tap();
  await chip.first().tap();
  await page.locator('[data-reference-card]').getByRole('button', { name: 'Open', exact: true }).tap();
  await on(page, arrives);
}

/** A picture of the screen once it stands, with nothing past the edge of the glass. */
async function look(page: Page, name: string): Promise<void> {
  await page.clock.runFor(2500);
  // the thread draws itself in by the browser's own time, not the page's clock; the glow about 'You are here' never ends
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} fits the glass`).toBe(true);
  await shot(page, `history-demo-${name}`);
}

for (const { look: name, width, height, scheme, percent } of LOOKS) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: true, colorScheme: scheme, actionTimeout: 30_000 });

    test(`the Demo's six steps in one walk: ${name}, ${width} px, text at ${percent}%`, async ({ page }) => {
      test.setTimeout(180_000);
      const now = nextMorning();
      await page.clock.install({ time: now });
      await openWith(page, '#/history', made(now - DAY, [go('1co 13:1', 4 * MIN, 'The Way of Love', { id: 'love' }), go('rom 8', 25 * MIN, 'Life in the Spirit', { id: 'spirit' })]));
      await put(page, 'settings', [
        { key: 'crossRefs', value: 'on' },
        { key: 'immersiveHint', value: 'off' },
        { key: 'textSize', value: String(percent) },
      ]);

      // 1. Genesis 1, a cross-reference, another from there; the left arrow twice; a different reference
      await page.goto('/#/?b=gen&c=1&view=english&weave=off');
      await page.reload();
      await on(page, 'Genesis 1');
      await page.clock.runFor(2 * MIN);
      await follow(page, 1, /beginning/, /^John\s1:1/, 'John 1');
      await page.clock.runFor(MIN);
      await follow(page, 10, /made through Him/, /^Heb\s11:3$/, 'Hebrews 11');
      await page.clock.runFor(MIN);
      await expect(arrow(page, 'back')).toHaveAttribute('aria-label', 'Back to John 1:10');
      await look(page, `${name}-1-foot`);
      await arrow(page, 'back').tap();
      await on(page, 'John 1');
      // Back opens the list he left open (mw-fi2wq9i.4), which lies over the foot row: he puts it away before the second tap
      await expect(xrefs(page)).toBeVisible();
      await look(page, `${name}-1-back`);
      await xrefs(page).getByRole('button', { name: 'Close', exact: true }).tap();
      await expect(xrefs(page)).toHaveCount(0);
      await page.clock.runFor(1000);
      await expect(arrow(page, 'back')).toHaveAttribute('aria-label', 'Back to Genesis 1:1');
      await arrow(page, 'back').tap();
      await on(page, 'Genesis 1');
      await page.clock.runFor(3000);
      await follow(page, 1, /beginning/, /^1\sJohn\s1:1$/, '1 John 1', true);
      await page.clock.runFor(MIN);

      // 2. Menu, Tools, History: the path with both branches, and You are here; a stop tapped is where he is
      await openTool(page, 'History');
      const here = page.locator('button[data-stop][aria-current="location"]');
      const stop = (place: RegExp) => page.getByRole('button', { name: place }).and(page.locator('button[data-stop]')).first();
      await expect(here).toHaveAttribute('aria-label', /^1 John 1:1, .*you are here/);
      await expect(page.getByText('You are here')).toHaveCount(1);
      const genesis = await stop(/^Genesis 1/).getAttribute('data-stop');
      await expect(page.locator(`path[data-parent="${genesis}"]`)).toHaveCount(2);
      for (const place of [/^John 1/, /^Hebrews 11:3/]) await expect(stop(place)).toBeAttached();
      await look(page, `${name}-2-journey`);
      await page.getByRole('button', { name: 'Talks', exact: true }).tap();
      await expect(page.getByRole('searchbox', { name: 'Search conversations' })).toBeVisible();
      await look(page, `${name}-2-talks`);
      await page.getByRole('button', { name: 'Places', exact: true }).tap();
      await stop(/^John 1/).tap();
      await on(page, 'John 1');
      await page.clock.runFor(MIN);

      // 3. the clock: the last few places; the left arrow held: where he started
      await arrow(page, 'clock').tap();
      const recent = page.getByRole('dialog', { name: 'Recent places' });
      await expect(recent.locator('[data-stop]').first()).toBeVisible();
      await expect(recent.getByText('You are here')).toHaveCount(1);
      await look(page, `${name}-3-clock`);
      await page.keyboard.press('Escape');
      await expect(recent).toHaveCount(0);
      await page.clock.runFor(1000);
      const b = (await arrow(page, 'back').boundingBox())!;
      const touch = await page.context().newCDPSession(page);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
      await page.clock.runFor(700);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await touch.detach();
      await on(page, 'Genesis 1');
      // where today's sitting began; yesterday's last place is one more tap away
      await expect(arrow(page, 'back')).toHaveAttribute('aria-label', 'Back to Romans 8');
      await page.clock.runFor(3000);

      // 4. History, Shelf: bright where he read, in his Book order
      await page.goto('/#/history?show=all');
      await views(page).getByRole('button', { name: 'Shelf' }).tap();
      const spine = (code: string) => page.locator(`button[data-book="${code}"]`);
      await expect(page.locator('button[data-book]')).toHaveCount(66);
      const order = await page.locator('button[data-book]').evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset.book));
      expect([order[0], order[65]]).toEqual(['gen', 'rev']);
      const level = async (code: string) => Number(await spine(code).getAttribute('data-level'));
      for (const read of ['gen', 'jhn', 'heb', '1jn', '1co']) expect(await level(read), read).toBeGreaterThan(0);
      expect(await level('rom')).toBeGreaterThan(await level('jhn'));
      expect(await level('exo')).toBe(0);
      await look(page, `${name}-4-shelf`);

      // 5. List: a heading's word with a slip in it, then 'yesterday'
      await views(page).getByRole('button', { name: 'List' }).tap();
      const search = page.getByRole('searchbox', { name: 'Search places' });
      const titles = () => page.locator('[data-place] [data-title]').allInnerTexts().then((all) => all.map((t) => t.trim()));
      await search.fill('asurance');
      await expect.poll(titles).toEqual(['Hebrews 11:3']);
      await look(page, `${name}-5-slip`);
      await search.fill('yesterday');
      await expect.poll(titles).toEqual(['Romans 8', '1 Corinthians 13:1']);
      await look(page, `${name}-5-yesterday`);

      // 6. Split at the foot, History, a stop: the passage moves and the thread stays
      await page.goto('/#/?b=gen&c=1&view=english&weave=off');
      await on(page, 'Genesis 1');
      await page.getByRole('button', { name: 'Split', exact: true }).tap();
      await page.getByRole('dialog', { name: 'Beside Genesis 1' }).getByRole('button', { name: /^History\s*Where you have been/ }).tap();
      await expect(dock(page).locator('[data-dock-title]')).toHaveText('History');
      await expect(dock(page).getByText('You are here')).toHaveCount(1);
      await look(page, `${name}-6-split`);
      const hebrews = dock(page).locator('button[data-stop]').and(page.getByRole('button', { name: /^Hebrews 11:3/ })).first();
      await hebrews.tap();
      await on(page, 'Hebrews 11');
      await expect(dock(page).locator('[data-dock-title]')).toHaveText('History');
      await expect(dock(page).locator('button[data-stop][aria-current="location"]')).toHaveAttribute('aria-label', /^Hebrews 11/);
      await look(page, `${name}-6-moved`);
    });
  });
}
