// tests/e2e/timeline-door.spec.ts — Timeline is a word of the Verse view's line, beside Maps and Split (mw-fnvjof.17.413, docs/reach-timeline-split.md Story 1). The doors that put something
// beside the verse stand first after Copy and Share: Maps · N, Timeline, Split, then the others in their old order. A tap on Timeline closes the Verse view and docks the timeline at the
// verse. A phone-width layout claim: 390x844, with touch, Hand right and left.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { makeFakePostern } from '../support/fake-postern';
import { routePostern } from '../support/playwright-postern';
import { shot } from './shot';
import { keepHand } from './tutor-door';
import { openUnlocked } from './unlocked';
import { openVerseView } from './verse-view';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: () => Promise.resolve(), configurable: true }));
  await routePostern(page, makeFakePostern());
});

/** The names of the line's doors, left to right. */
const names = async (tools: Locator): Promise<string[]> => (await tools.getByRole('button').allTextContents()).map((n) => n.replace(/\s+/g, ' ').trim());

/** Opens the Verse view of a verse with the hand kept, the Reader on its chapter first. */
async function open(page: Page, at: string, verse: number, hand: 'left' | 'right' = 'right') {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keepHand(page, hand);
  await page.goto(`/#/?${at}`);
  await page.reload();
  await expect(page.locator(`[data-verse="${verse}"]`).first()).toBeAttached();
  return openVerseView(page, verse);
}

/** The door is whole inside the line's box and the window, with no scroll of the line. */
async function wholeInLine(view: Locator, door: Locator) {
  const line = (await view.locator('[data-verse-tools-line]').boundingBox())!;
  const box = (await door.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(line.x - 0.5);
  expect(box.x + box.width).toBeLessThanOrEqual(line.x + line.width + 0.5);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.height).toBeGreaterThanOrEqual(43.5);
  expect(await view.locator('[data-verse-tools-line]').evaluate((el) => el.scrollLeft)).toBe(0);
}

for (const hand of ['right', 'left'] as const) {
  test(`Isaiah 8:8, ${hand}-handed: the line reads Copy, Share, Maps · 4, Timeline, Split, then the others; Maps and Timeline are whole with no scroll`, async ({ page }) => {
    const view = await open(page, 'b=isa&c=8', 8, hand);
    const tools = view.getByRole('group', { name: 'Tools', exact: true });
    await expect(tools.getByRole('button', { name: 'Maps · 4', exact: true })).toBeVisible();
    const found = await names(tools);
    expect(found.slice(0, 5)).toEqual(['Copy', 'Share', 'Maps · 4', 'Timeline', 'Split']);
    expect(found.slice(5).length).toBeGreaterThan(0);
    await wholeInLine(view, tools.getByRole('button', { name: 'Maps · 4', exact: true }));
    await wholeInLine(view, tools.getByRole('button', { name: 'Timeline', exact: true }));
    await shot(page, `timeline-door-isaiah-8-${hand}`);
  });
}

test('a tap on Timeline closes the Verse view and shows the Reader with the timeline docked and verse 8 in the passage', async ({ page }) => {
  const view = await open(page, 'b=isa&c=8', 8);
  await view.getByRole('group', { name: 'Tools', exact: true }).getByRole('button', { name: 'Timeline', exact: true }).click();
  await expect(view).toBeHidden();
  await expect(page.locator('[data-timeline-strip]')).toHaveAttribute('data-timeline-loaded', '');
  await expect(page.locator('[data-dock-handle] [data-dock-title]')).toHaveText('Timeline');
  // verse 8 is inside the passage's box, above the dock
  const passage = (await page.locator('[data-reader-box]').boundingBox())!;
  const dock = (await page.locator('[data-dock]').boundingBox())!;
  const verse = (await page.locator('[data-verse="8"]').first().boundingBox())!;
  expect(verse.y).toBeGreaterThanOrEqual(passage.y - 1);
  expect(verse.y + verse.height).toBeLessThanOrEqual(dock.y + 1);
  await shot(page, 'timeline-door-docked');
});

test('a chapter with no maps shows Timeline and Split after Copy and Share', async ({ page }) => {
  const view = await open(page, 'b=nam&c=2', 1);
  const tools = view.getByRole('group', { name: 'Tools', exact: true });
  await expect(tools.getByRole('button', { name: 'Split', exact: true })).toBeVisible();
  await expect(tools.getByRole('button', { name: /^Maps · / })).toHaveCount(0);
  expect((await names(tools)).slice(0, 4)).toEqual(['Copy', 'Share', 'Timeline', 'Split']);
  await shot(page, 'timeline-door-no-maps');
});
