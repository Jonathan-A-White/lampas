// The look of the 'RP 2026' mark inside a poetry line at 360 x 800 (mw-9ji6ek0.48): a poetry line hangs its first row 1.5em out (text-indent -1.5em, src/index.css [data-line]), and an inline-flex box
// inherits it and pushes the letters out of their own border (the fault of the variant siglum, mw-9ji6ek0.47, a span with role button, and of the cross-reference letter, mw-fnvjof.17.429). The mark is a real
// <button>, whose user-agent style sets text-indent 0, so it does not have the fault; this spec holds that (with the indent forced to inherit it fails: the letters start 25 px left of the border). No verse of the shipped
// data is both poetry and a place the 2026 Greek changes (Philemon 1:1 is the one place and is prose), so the chapter file of Philemon is answered by route with the first verse set in two
// lines (`Verse.l`, docs/data.md 'Poetry lines'). Shot: shots/rp2026-mark-look.png.
import { expect, test, type Page } from '@playwright/test';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 360, height: 800 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

const setting = (page: Page) => page.getByRole('group', { name: 'English from the 2026 Greek', exact: true });

/** Philemon's chapter with verse 1 set as poetry: the lines start at chunks 0 and 4 of the verse once the 2026 English is laid (chunk 2 is Lampas's 'of Jesus Christ,', the mark's). */
async function poetryPhilemon(page: Page): Promise<void> {
  await page.route('**/data/phm/1.json*', async (route) => {
    const response = await route.fetch();
    const chapter = (await response.json()) as { verses: { n: number; l?: [number, 0 | 1 | 2, 0 | 1][] }[] };
    const first = chapter.verses.find((v) => v.n === 1)!;
    first.l = [[0, 1, 0], [4, 1, 0]];
    await route.fulfill({ response, json: chapter });
  });
}

test('Philemon 1:1 set in poetry lines, On: the RP 2026 mark holds its letters inside its border', async ({ page }) => {
  await poetryPhilemon(page);
  await openUnlocked(page);
  await page.goto('/#/settings?group=reading');
  await setting(page).getByRole('button', { name: 'On', exact: true }).click();
  await expect(setting(page).getByRole('button', { name: 'On', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/#/?b=phm&c=1');

  const verse = page.locator('[data-verse="1"]');
  await expect(verse.locator('[data-text][data-poetry]')).toBeVisible();
  const mark = verse.locator('[data-line] [data-rp2026-mark]');
  await expect(mark).toHaveCount(1);
  await expect(mark).toHaveText('RP 2026');
  await mark.scrollIntoViewIfNeeded();

  const look = await mark.evaluate((el) => {
    const inner = el.firstElementChild as HTMLElement;
    const range = document.createRange();
    range.selectNodeContents(inner);
    const t = range.getBoundingClientRect();
    const b = inner.getBoundingClientRect();
    return { letters: { x: t.x, y: t.y, w: t.width, h: t.height }, border: { x: b.x, y: b.y, w: b.width, h: b.height }, indent: getComputedStyle(el).textIndent };
  });
  const { letters: t, border: b } = look;
  expect(t.x, 'the letters start left of their border').toBeGreaterThanOrEqual(b.x - 0.5);
  expect(t.x + t.w, 'the letters end right of their border').toBeLessThanOrEqual(b.x + b.w + 0.5);
  expect(t.y, 'the letters stand above their border').toBeGreaterThanOrEqual(b.y - 0.5);
  expect(t.y + t.h, 'the letters stand below their border').toBeLessThanOrEqual(b.y + b.h + 0.5);
  expect(look.indent, 'the mark does not take the line’s hanging indent').toBe('0px');
  await shot(page, 'rp2026-mark-look');
});
