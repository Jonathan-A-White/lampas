// The Shelf of History on his phone (mw-fi2wq9i.7, src/history/ShelfView.tsx): from the thread to the Shelf, a tapped book's chapters, a tapped chapter's three visits newest first, Open into the Reader
// on that visit's verse, and the phone's Back up again: visits, chapters, shelf. Every book's name reads at 360 px and with large text, and each control is a fingertip, named and worked by keyboard.
// Shots: shots/history-shelf.png, history-shelf-book.png, history-shelf-visits.png, history-shelf-jewish.png, history-shelf-360-*.png.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { EXCLUDED_RULES } from '../support/axe-excluded';
import { go, made, MIN, HOUR, DAY } from '../support/history-samples';
import { openWith, put } from './history-store';
import { shot } from './shot';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

/** John 1 three times on three days, a few other places, so that the shelf glows unevenly. */
const seeded = (now: number) => [
  made(now - 2 * DAY, [go('jhn 1:40', 9 * MIN, 'The First Disciples', { id: 'first', means: 'reference' })]),
  made(now - DAY, [go('jhn 1', 4 * MIN, 'The Beginning', { id: 'second', means: 'picker' }), go('gen 1', 2 * HOUR, 'The Creation', { id: 'gen' })]),
  made(now - 3 * HOUR, [go('jhn 1:14', 2 * MIN, 'The Word Became Flesh', { id: 'third', means: 'search' }), go('jhn 3:16', MIN, undefined, { id: 'other' }), go('psa 23', 40 * MIN, undefined, { id: 'psa' })]),
];

const spine = (page: Page, code: string) => page.locator(`button[data-book="${code}"]`);
const visits = (page: Page) => page.getByRole('list', { name: 'Visits to John 1' }).getByRole('listitem');
const drawer = (page: Page) => page.getByRole('region', { name: 'John, chapters read' });

const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules([...EXCLUDED_RULES]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary}`);

/** Each control of the screen that is smaller than a fingertip (the spines aside: a touch takes the nearest one), has no name or is cut by the edge. */
const small = (page: Page) =>
  page.locator('#root button:not([data-book]), #root input').evaluateAll((all) =>
    all.flatMap((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0) return [];
      const name = el.getAttribute('aria-label') ?? el.textContent?.trim();
      return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && name ? [] : [`${name}: ${r.width} x ${r.height} at ${r.left}`];
    }),
  );

test('shelf, book, chapter, visits, the Reader, and Back up again', async ({ page }) => {
  await openWith(page, '#/history?show=all', ...seeded(Date.now()));
  await page.getByRole('navigation', { name: 'Places view' }).getByRole('button', { name: 'Shelf' }).tap();
  await expect(page.locator('button[data-book]')).toHaveCount(66);
  await expect(spine(page, 'jhn')).toHaveAttribute('aria-label', 'John, 16 minutes');
  expect(await small(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-shelf');

  await spine(page, 'jhn').tap();
  await expect(drawer(page).getByRole('button')).toHaveText(['1 15 min', '3 1 min']);
  await expect(spine(page, 'jhn')).toHaveAttribute('aria-current', 'true');
  await expect(spine(page, 'jhn')).toBeInViewport();
  for (const button of await drawer(page).getByRole('button').all()) {
    const box = (await button.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  expect(await small(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-shelf-book');

  await drawer(page).getByRole('button', { name: /^John 1,/ }).tap();
  await expect(visits(page)).toHaveCount(3);
  const rows = await visits(page).allInnerTexts();
  expect(rows[0]).toMatch(/John 1:14[\s\S]*By a search/);
  expect(rows[0]).toContain('2 min');
  expect(rows[1]).toMatch(/John 1\b[\s\S]*From Choose a chapter/);
  expect(rows[1]).toContain('4 min');
  expect(rows[2]).toMatch(/John 1:40[\s\S]*By a reference/);
  expect(rows[2]).toContain('9 min');
  for (const row of rows) expect(row).toMatch(/(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day, \w+ \d+/);
  expect(await small(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-shelf-visits');

  // the earliest of them, to its own verse, far down the chapter
  await visits(page).nth(2).getByRole('button', { name: /^Open John 1:40/ }).tap();
  await expect(page.getByRole('heading', { level: 1, name: 'John 1' })).toBeVisible();
  await expect(page.locator('[data-reader] [data-verse="40"]').first()).toBeInViewport();

  // Back to the visits, where that opening is now the newest of them: every jump is kept
  await page.goBack();
  await expect(visits(page)).toHaveCount(4);
  await expect(visits(page).first()).toContainText('John 1:40');
  await page.goBack();
  await expect(drawer(page)).toBeVisible();
  await expect(spine(page, 'jhn')).toHaveAttribute('aria-current', 'true');
  await page.goBack();
  await expect(drawer(page)).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Shelf' })).toBeVisible();
});

test('works by the keyboard, and another book takes the place of the one open', async ({ page }) => {
  await openWith(page, '#/history?show=all&view=shelf', ...seeded(Date.now()));
  await spine(page, 'gen').focus();
  await page.keyboard.press('ArrowRight');
  await expect(spine(page, 'exo')).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Genesis, chapters read' })).toBeVisible();
  await spine(page, 'jhn').tap();
  await expect(drawer(page)).toBeVisible();
  await drawer(page).getByRole('button', { name: /^John 3,/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('list', { name: 'Visits to John 3' }).getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: /^Open John 3:16/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'John 3' })).toBeVisible();
  await page.goBack();
  await page.goBack();
  await page.goBack();
  // one Back closes the books, however many he has tried
  await expect(page.getByRole('region', { name: /chapters read/ })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Shelf' })).toBeVisible();
});

test('sliding along the shelf changes the book', async ({ page }) => {
  await openWith(page, '#/history?show=all&view=shelf', ...seeded(Date.now()));
  const from = (await spine(page, 'gen').boundingBox())!;
  const to = (await spine(page, 'lev').boundingBox())!;
  const y = from.y + from.height / 2;
  await page.mouse.move(from.x + from.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, y, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('region', { name: 'Leviticus, chapters read' })).toBeVisible();
});

test('the Book order set in Settings is the shelf’s', async ({ page }) => {
  await openWith(page, '#/history?show=all&view=shelf', ...seeded(Date.now()));
  await page.evaluate(() => window.localStorage.setItem('lampas.otOrder', 'jewish'));
  await page.reload();
  for (const name of ['Torah (Law)', "Nevi'im (Prophets)", 'Ketuvim (Writings)', 'New Testament']) await expect(page.getByRole('group', { name })).toBeAttached();
  await expect(page.locator('button[data-book]')).toHaveCount(66);
  await shot(page, 'history-shelf-jewish');
});

for (const { name, percent, scheme } of [
  { name: 'light', percent: 100, scheme: 'light' },
  { name: 'large', percent: 160, scheme: 'dark' },
] as const) {
  test.describe(`at 360 px, ${name}`, () => {
    test.use({ viewport: { width: 360, height: 740 }, colorScheme: scheme });

    test('every book’s name reads, whole and inside its spine', async ({ page }) => {
      await openWith(page, '#/history?show=all&view=shelf', ...seeded(Date.now()));
      await put(page, 'settings', [{ key: 'textSize', value: String(percent) }]);
      await page.reload();
      await expect(page.locator('button[data-book]')).toHaveCount(66);
      const cut = await page.locator('button[data-book]').evaluateAll((all) =>
        all.flatMap((el) => {
          const b = el.getBoundingClientRect();
          const n = el.querySelector('.lp-shelf-name')!.getBoundingClientRect();
          const inside = n.width > 0 && n.left >= b.left - 0.5 && n.right <= b.right + 0.5 && n.top >= b.top - 0.5 && n.bottom <= b.bottom + 0.5 && b.left >= 0 && b.right <= innerWidth;
          return inside ? [] : [el.getAttribute('aria-label')];
        }),
      );
      expect(cut).toEqual([]);
      await shot(page, `history-shelf-360-${name}`);
      await spine(page, 'jhn').tap();
      await expect(drawer(page)).toBeVisible();
      await expect(spine(page, 'jhn')).toBeInViewport();
      expect(await small(page)).toEqual([]);
      await shot(page, `history-shelf-360-${name}-book`);
    });
  });
}
