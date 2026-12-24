// The List of History's places and its search on his phone (mw-fi2wq9i.8, src/history/PlacesList.tsx): from the thread to the List, newest first, a heading typed with a letter missed, 'yesterday' and a
// book's short form, a tap into the Reader and Back to the same search, and a search that finds nothing. Each control is a fingertip, named and worked by keyboard, and nothing is cut at 360 px with large
// text. The words for time are read in his zone. Shots: shots/history-list.png, history-list-search.png, history-list-none.png, history-list-360.png.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { spanOf } from '../../src/history/window';
import { EXCLUDED_RULES } from '../support/axe-excluded';
import { DAY, go, HOUR, made, MIN } from '../support/history-samples';
import { openWith, put } from './history-store';
import { shot } from './shot';

const ZONE = 'America/Denver';
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, timezoneId: ZONE, locale: 'en-US' });

/** Tomorrow at half past three in the afternoon in Denver: the page's clock is never behind the real one, where the licence is stamped. */
const afternoon = (): number => spanOf('day', Date.now() + DAY, ZONE).from + 15 * HOUR + 30 * MIN;

/** '3:30 PM', 'Tuesday', '12 December', as his zone has them. */
const inZone = (at: number, options: Intl.DateTimeFormatOptions, locale = 'en-US') => new Intl.DateTimeFormat(locale, { ...options, timeZone: ZONE }).format(at);
const clockOf = (at: number) => inZone(at, { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '\\s');

const seeded = (now: number) => [
  made(now - 12 * DAY, [go('1co 13:1', 4 * MIN, 'The Way of Love', { id: 'love' })]),
  made(now - 2 * DAY, [go('jhn 1:1', 6 * MIN, 'The Beginning', { id: 'john' })]),
  made(now - DAY, [go('gen 1:1', 9 * MIN, 'The Creation', { id: 'gen' }), go('heb 11:3', 3 * MIN, 'Faith and Assurance', { id: 'faith' })]),
  made(now - 2 * HOUR, [go('col 1:16', 2 * MIN, 'The Supremacy of the Son', { id: 'son' })]),
];

const rows = (page: Page) => page.getByRole('list', { name: 'Places' }).getByRole('button');
const titles = (page: Page) => page.locator('[data-place] [data-title]').allInnerTexts().then((all) => all.map((t) => t.trim()));
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search places' });
const views = (page: Page) => page.getByRole('navigation', { name: 'Places view' });

const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules([...EXCLUDED_RULES]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary}`);

/** Each control of the screen that is smaller than a fingertip, has no name or is cut by the edge. */
const small = (page: Page) =>
  page.locator('#root button, #root input').evaluateAll((all) =>
    all.flatMap((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0) return [];
      const name = el.getAttribute('aria-label') ?? el.textContent?.trim();
      return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && name ? [] : [`${name}: ${r.width} x ${r.height} at ${r.left}`];
    }),
  );

/** A line of a row's words that runs over another, or past the edge. */
const overlaps = (page: Page) =>
  page.locator('[data-place]').evaluateAll((all) =>
    all.flatMap((button) => {
      const lines: DOMRect[] = [];
      const walk = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walk.currentNode);
        lines.push(...[...range.getClientRects()].filter((r) => r.width > 8));
      }
      const meet = lines.some((a, i) => lines.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4));
      return meet || lines.some((r) => r.right > innerWidth) ? [button.textContent] : [];
    }),
  );

/** Opens History over the sample places; gives the moment the page takes for now. */
async function open(page: Page, hash = '#/history?view=list'): Promise<number> {
  const now = afternoon();
  await page.clock.install({ time: now });
  await openWith(page, hash, ...seeded(now));
  return now;
}

test('the List is newest first, finds by heading, time and book, and one tap goes there', async ({ page }) => {
  const now = await open(page, '#/history');
  await views(page).getByRole('button', { name: 'List' }).tap();
  await expect(views(page).getByRole('button', { name: 'List' })).toHaveAttribute('aria-current', 'page');
  // the List is of every day: the Journey's Day, Week and Month are not over it
  await expect(page.getByRole('group', { name: 'Days shown' })).toHaveCount(0);
  await expect.poll(() => titles(page)).toEqual(['Colossians 1:16', 'Hebrews 11:3', 'Genesis 1:1', 'John 1:1', '1 Corinthians 13:1']);
  const yesterday = new RegExp(`Yesterday ${clockOf(now - DAY + 9 * MIN)} · 3 min`);
  await expect(rows(page).nth(1)).toHaveText(/Hebrews 11:3\s+Faith and Assurance/);
  await expect(rows(page).nth(1)).toHaveText(yesterday);
  expect(await small(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-list');

  await search(page).pressSequentially('faith asurance');
  await expect.poll(() => titles(page)).toEqual(['Hebrews 11:3']);
  await shot(page, 'history-list-search');
  for (const [query, want] of [
    ['yesterday', ['Hebrews 11:3', 'Genesis 1:1']],
    [inZone(now - 2 * DAY, { weekday: 'long' }), ['John 1:1']],
    [inZone(now - 12 * DAY, { day: 'numeric', month: 'long' }, 'en-GB'), ['1 Corinthians 13:1']],
    ['jn', ['John 1:1']],
    ['1 cor 13', ['1 Corinthians 13:1']],
    ['genesis yesterday', ['Genesis 1:1']],
  ] as const) {
    await search(page).fill(query);
    await expect.poll(() => titles(page), query).toEqual([...want]);
  }

  await search(page).fill('faith');
  await rows(page).first().tap();
  await expect(page.getByRole('heading', { level: 1, name: 'Hebrews 11' })).toBeVisible();
  await page.goBack();
  await expect(search(page)).toHaveValue('faith');
  // it was on no line he is on, so the tap was a jump: a new place today, with yesterday's still below it
  await expect.poll(() => titles(page)).toEqual(['Hebrews 11:3', 'Hebrews 11:3']);
  await expect(rows(page).first()).toHaveText(/Today 3:30\sPM/);
  await expect(rows(page).last()).toHaveText(yesterday);
});

test('no match says so and offers to clear the search, all by the keyboard', async ({ page }) => {
  await open(page);
  await expect(rows(page)).toHaveCount(5);
  await views(page).getByRole('button', { name: 'List' }).focus();
  await search(page).focus();
  await page.keyboard.type('zzzz');
  await expect(page.getByText('No place matches “zzzz”.')).toBeVisible();
  expect(await small(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-list-none');
  await page.keyboard.press('Tab');
  const clear = page.getByRole('button', { name: 'Clear the search' });
  await expect(clear).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(search(page)).toHaveValue('');
  await expect(search(page)).toBeFocused();
  await expect(rows(page)).toHaveCount(5);
  await page.keyboard.press('Tab');
  await expect(rows(page).first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Colossians 1' })).toBeVisible();
});

test('a long history draws a hundred rows and more on asking', async ({ page }) => {
  const now = afternoon();
  await page.clock.install({ time: now });
  const many = Array.from({ length: 130 }, (_, i) => made(now - (i + 1) * HOUR, [go('rom 8', MIN, 'Life in the Spirit', { id: `s${i}` })]));
  await openWith(page, '#/history?view=list', ...many);
  await expect(page.getByText('130 places')).toBeVisible();
  await expect(rows(page)).toHaveCount(100);
  await page.getByRole('button', { name: 'Show more' }).tap();
  await expect(rows(page)).toHaveCount(130);
  await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0);
});

test.describe('at 360 px with large text', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('nothing is cut, and the list scrolls in its own box', async ({ page }) => {
    await open(page);
    await put(page, 'settings', [{ key: 'textSize', value: '160' }]);
    await page.reload();
    await expect(rows(page)).toHaveCount(5);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('25.6px');
    expect(await small(page)).toEqual([]);
    expect(await overlaps(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await rows(page).last().scrollIntoViewIfNeeded();
    await expect(rows(page).last()).toBeInViewport();
    await expect(search(page)).toBeInViewport();
    await shot(page, 'history-list-360');
  });
});
