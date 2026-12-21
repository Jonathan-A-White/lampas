// tests/e2e/chapter-picker-search-overlap.spec.ts (mw-fnvjof.17.478): his picture of Choose a book, keyboard up, showed a book row scrolled up drawn through the yellow search field's
// bottom edge. The field's focus ring stands 2 px off its border plus a 2 px outline (src/index.css :focus-visible), and the list's box began at the field's own bottom edge, so a row
// scrolled to the top of the list was painted over the ring. The field's room is its box and its ring: no row's visible part may enter it.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { shot } from './shot';
import { holdPlace } from '../support/settled';
import { openUnlocked } from './unlocked';

// the ring: 2 px outline + 2 px offset round the field's border box (src/index.css :focus-visible)
const RING = 4;

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function openPicker(page: Page): Promise<Locator> {
  await openUnlocked(page);
  await page.goto('/#/?b=psa&c=23');
  await page.getByRole('heading', { name: 'Psalms 23', level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await expect(picker.getByRole('searchbox', { name: 'Search books' })).toBeFocused();
  return picker;
}

/** The part of each row the list's box shows (a row's box clipped by the box it scrolls in) against the field and its ring: the lowest edge any row shows above the ring's foot. */
async function rowIntrusion(picker: Locator): Promise<{ intruding: string[]; fieldFoot: number; listTop: number }> {
  return picker.evaluate((dialog, ring) => {
    const field = dialog.querySelector('input[type="search"]')!.getBoundingClientRect();
    const list = dialog.querySelector('[data-testid="chapter-picker-box"]')!.getBoundingClientRect();
    const intruding: string[] = [];
    for (const row of dialog.querySelectorAll('[data-book-row]')) {
      const r = row.getBoundingClientRect();
      const top = Math.max(r.top, list.top);
      const bottom = Math.min(r.bottom, list.bottom);
      if (bottom <= top) continue; // scrolled out of the box: not drawn
      if (top < field.bottom + ring && bottom > field.top - ring) intruding.push(row.getAttribute('data-book-row')!);
    }
    return { intruding, fieldFoot: field.bottom, listTop: list.top };
  }, RING);
}

for (const height of [844, 480]) {
  test(`no book row is drawn inside the search field or its ring, the list scrolled, keyboard ${height === 480 ? 'up' : 'down'} (390x${height})`, async ({ page }) => {
    const picker = await openPicker(page);
    if (height !== 844) await page.setViewportSize({ width: 390, height });
    const list = picker.getByTestId('chapter-picker-box');
    // the sheet's slide-in moves it for 240 ms: measure after it ends
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
    // a row scrolled up under the field: the list's top edge sits mid-row at every step of a scroll through the whole list
    const max = await list.evaluate((el) => el.scrollHeight - el.clientHeight);
    for (let top = 0; top <= max; top += 37) {
      await list.evaluate((el, t) => { el.scrollTop = t; }, top);
      const { intruding } = await rowIntrusion(picker);
      expect(intruding, `rows drawn in the field's room with the list scrolled to ${top}`).toEqual([]);
    }
    // Zechariah's row, as in his picture, scrolled to the list's very top (10 px under it): put there again at every look until two looks in a row find it there (one scroll is not a place while fonts arrive late)
    await holdPlace(
      () =>
        list.evaluate((el) => {
          const row = el.querySelector('[data-book-row="zec"]')!;
          const where = () => row.getBoundingClientRect().top - el.getBoundingClientRect().top + 10;
          const gap = where();
          if (Math.abs(gap) > 1) el.scrollTop += gap;
          return { gap, held: Math.abs(where()) <= 1 };
        }),
      "Zechariah's row is at the list's top and the list has stopped moving",
    );
    expect((await rowIntrusion(picker)).intruding).toEqual([]);
    await shot(page, `chapter-picker-search-overlap-390x${height}`);
  });
}
