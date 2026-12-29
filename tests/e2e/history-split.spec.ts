// History beside the passage (mw-fi2wq9i.10, src/reader/split/HistoryDock.tsx; the vault's plans/lampas-history-2026-12-23, split/split.png): Split at the foot, History, the thread under the passage;
// a tap on a stop moves the passage while the thread stays, 'Shelf' changes it for the short shelf, every spine of which is reached, and the clock shows 'You are here' and opens nothing. Upright,
// sideways and wide, with no control over another. Shots: shots/history-split.png, history-split-shelf.png, history-split-chapters.png, history-split-sideways.png, history-split-wide.png.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { EXCLUDED_RULES } from '../support/axe-excluded';
import { DAY, go, made, MIN } from '../support/history-samples';
import { expectApartFromDoor } from './door-clear';
import { handleRow } from './dock-row';
import { openWith, put } from './history-store';
import { asInstalledApp } from './installed';
import { shot } from './shot';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
// laid out as the installed app is, with the room a phone's three-button bar takes
test.beforeEach(async ({ page }) => asInstalledApp(page));

/** A morning's reading with a branch (Hebrews), and an older day so the shelf glows unevenly; the last stop is Colossians. */
const seeded = (now: number) => [
  made(now - 2 * DAY, [go('rom 8', 40 * MIN, 'Life in the Spirit', { id: 'rom' }), go('psa 23', 10 * MIN, undefined, { id: 'psa' })]),
  made(now - 30 * MIN, [go('gen 1:1', 5 * MIN, 'The Creation', { id: 'gen' }), go('jhn 1:1', 9 * MIN, 'The Beginning', { id: 'jhn' }), go('col 1:16', 4 * MIN, 'The Supremacy of the Son', { id: 'col' })]),
];

const dock = (page: Page) => page.locator('[data-dock]');
const stop = (page: Page, name: RegExp) => dock(page).locator('button[data-stop]').and(page.getByRole('button', { name }));
const here = (page: Page) => dock(page).locator('button[data-stop][aria-current="location"]');
const shelfButton = (page: Page) => dock(page).getByRole('button', { name: 'Shelf', exact: true });
const spines = (page: Page) => dock(page).locator('button[data-book]');
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });

const axe = async (page: Page) => (await new AxeBuilder({ page }).include('[data-dock]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules([...EXCLUDED_RULES]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary}`);

/** Opens John 1 over a history, and docks History by the Split button at the foot. */
async function dockHistory(page: Page, more: object[] = [], older: ReturnType<typeof seeded> = []): Promise<void> {
  await openWith(page, '#/history', ...older, ...seeded(Date.now()));
  await put(page, 'settings', [{ key: 'immersiveHint', value: 'off' }, ...more]);
  await page.goto('/#/?b=jhn&c=1');
  await page.reload();
  await expect(title(page, 'John 1')).toBeVisible();
  await page.getByRole('button', { name: 'Split', exact: true }).tap();
  await page.getByRole('dialog', { name: 'Beside John 1' }).getByRole('button', { name: /^History\s*Where you have been/ }).tap();
  await expect(dock(page).locator('[data-dock-title]')).toHaveText('History');
  await expect(here(page)).toBeInViewport();
}

/** The controls of the dock's handle row and body and of the foot row that are smaller than a fingertip or have no name (a spine aside: a touch takes the nearest), and every two that meet. */
const faults = (page: Page) =>
  page.evaluate(() => {
    const shown = [...document.querySelectorAll<HTMLElement>('[data-dock] button, [data-dock] [role="separator"], [data-place-line] button, [data-foot-nav] button')]
      .filter((el) => !el.matches('[data-book]'))
      .map((el) => {
        const r = el.getBoundingClientRect();
        const clip = el.closest('[data-dock-body]')?.getBoundingClientRect();
        const name = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
        return { name, r, top: Math.max(r.top, clip?.top ?? -Infinity), bottom: Math.min(r.bottom, clip?.bottom ?? Infinity) };
      })
      // what has scrolled out of the dock's box is not on the screen
      .filter(({ r, top, bottom }) => r.width > 0 && bottom > top);
    const small = shown
      // the chapter line's own words are a line of the foot row, not a new control
      .filter(({ name, r }) => !/\d+%$/.test(name) && (!name || r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth))
      .map(({ name, r }) => `small: ${name} ${r.width} x ${r.height}`);
    const meet = shown.flatMap((a, i) =>
      shown.slice(i + 1).flatMap((b) => (a.r.left < b.r.right - 0.5 && b.r.left < a.r.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5 ? [`meet: ${a.name} and ${b.name}`] : [])),
    );
    // the chapter line lies across the whole foot row, under the arrows and Split that stand on it
    return [...small, ...meet.filter((m) => !/\d+%/.test(m))];
  });

/** Each spine can be brought to where a touch at its middle reaches it: not under another spine, the ?, the handle row or the edge. */
async function unreached(page: Page): Promise<string[]> {
  await expect(spines(page)).toHaveCount(66);
  return spines(page).evaluateAll((all) =>
    all.flatMap((el) => {
      const reached = (['nearest', 'start', 'center', 'end'] as const).some((block) => {
        el.scrollIntoView({ block });
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
      return reached ? [] : [el.getAttribute('aria-label')!];
    }),
  );
}

test('upright: a stop moves the passage while the thread stays, the clock shows You are here, and the short shelf reaches every book', async ({ page }) => {
  await dockHistory(page);
  await expect(here(page)).toContainText('You are here');
  expect(await faults(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await expectApartFromDoor(page, shelfButton(page), 'Shelf');
  await expectApartFromDoor(page, dock(page).getByRole('button', { name: 'Close' }), 'Close');
  await shot(page, 'history-split');

  await stop(page, /^Genesis 1:1,/).tap();
  await expect(title(page, 'Genesis 1')).toBeVisible();
  await expect(dock(page).locator('[data-dock-title]')).toHaveText('History');
  await expect(here(page)).toHaveAttribute('aria-label', /^Genesis 1/);
  await expect(here(page)).toContainText('You are here');
  await expect(here(page)).toBeInViewport();

  // by the keyboard too
  await stop(page, /^Colossians 1:16,/).focus();
  await page.keyboard.press('Enter');
  await expect(title(page, 'Colossians 1')).toBeVisible();
  await expect(here(page)).toHaveAttribute('aria-label', /^Colossians 1/);

  // scrolled away from You are here, the clock brings it back and opens nothing
  const body = dock(page).locator('[data-dock-body]');
  await page.getByRole('separator', { name: 'Split size' }).press('Home');
  await body.evaluate((el) => el.scrollTo(0, 0));
  await expect(here(page)).not.toBeInViewport();
  await page.getByRole('button', { name: 'Show where you are' }).tap();
  await expect(here(page)).toBeInViewport();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('separator', { name: 'Split size' }).press('ArrowUp');

  // Thread and Shelf in one tap each way
  await shelfButton(page).tap();
  await expect(shelfButton(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(spines(page)).toHaveCount(66);
  await shelfButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(here(page)).toBeVisible();
  await shelfButton(page).tap();

  // at Half, its size the first time
  await page.getByRole('separator', { name: 'Split size' }).press('Home');
  for (let i = 0; i < 3; i += 1) await page.getByRole('separator', { name: 'Split size' }).press('ArrowUp');
  expect(await unreached(page)).toEqual([]);
  await body.evaluate((el) => el.querySelector('.lp-shelf')!.scrollTo(0, 0));
  expect(await faults(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-split-shelf');

  // a spine brings out the book's chapters, and a chapter opens in the passage
  await dock(page).locator('button[data-book="rom"]').press('Enter');
  const chapter = dock(page).getByRole('button', { name: /^Romans 8, / });
  await expect(chapter).toBeVisible();
  expect(await faults(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-split-chapters');
  await chapter.tap();
  await expect(title(page, 'Romans 8')).toBeVisible();
  await expect(dock(page).locator('[data-dock-title]')).toHaveText('History');
  await dock(page).getByRole('button', { name: '‹ All books' }).tap();
  await expect(spines(page)).toHaveCount(66);

  // kept, like the other choices
  await page.reload();
  await expect(dock(page).locator('[data-dock-title]')).toHaveText('History');
  await expect(spines(page)).toHaveCount(66);
});

for (const [name, viewport] of [['sideways', { width: 844, height: 390 }], ['wide', { width: 1024, height: 768 }]] as const) {
  test(`${name}: History stands beside the passage with no control over another`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await dockHistory(page);
    await expect(dock(page)).toHaveAttribute('data-axis', 'row');
    expect(await faults(page)).toEqual([]);
    expect(await axe(page)).toEqual([]);
    await expectApartFromDoor(page, shelfButton(page), 'Shelf');
    await shot(page, `history-split-${name}`);

    await stop(page, /^Genesis 1:1,/).tap();
    await expect(title(page, 'Genesis 1')).toBeVisible();
    await expect(here(page)).toHaveAttribute('aria-label', /^Genesis 1/);

    await shelfButton(page).tap();
    expect(await unreached(page)).toEqual([]);
    await dock(page).locator('.lp-shelf').evaluate((el) => el.scrollTo(0, 0));
    expect(await faults(page)).toEqual([]);

    // at its narrowest the handle row still holds its controls apart
    await page.getByRole('separator', { name: 'Split size' }).press('Home');
    expect(await faults(page)).toEqual([]);
  });
}

test('upright at 160% text on a 360 px phone the name History reads whole and no control of the row is over another', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await dockHistory(page, [{ key: 'textSize', value: '160' }]);
  await expect(shelfButton(page)).toBeVisible();
  const row = await handleRow(page);
  expect(row.faults, JSON.stringify(row)).toEqual([]);
  expect(row.cut, JSON.stringify(row)).toBe(false);
  await shot(page, 'history-split-row-160');
});

test('upright at 200% text the name of a Shelf book reads whole over its chapters, and every chapter is reached', async ({ page }) => {
  const chapters = (book: string, count: number) => Array.from({ length: count }, (_, i) => go(`${book} ${i + 1}`, 10 * MIN));
  await dockHistory(page, [{ key: 'textSize', value: '200' }], [made(Date.now() - 3 * DAY, [...chapters('psa', 12), ...chapters('1th', 5)])]);
  await shelfButton(page).tap();

  for (const [code, name] of [['psa', /^Psalms?/], ['1th', /^1 Thessalonians/]] as const) {
    await dock(page).locator(`button[data-book="${code}"]`).press('Enter');
    const heading = dock(page).getByRole('heading', { level: 2 });
    await expect(heading).toHaveText(name);
    const look = await heading.evaluate((el) => {
      const a = el.getBoundingClientRect();
      const b = el.previousElementSibling!.getBoundingClientRect();
      const box = el.closest('[data-dock]')!.getBoundingClientRect();
      return {
        cut: el.scrollWidth > el.clientWidth,
        ellipsis: getComputedStyle(el).textOverflow === 'ellipsis',
        inside: a.left >= box.left - 0.5 && a.right <= box.right + 0.5,
        overButton: a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5,
      };
    });
    expect(look, code).toEqual({ cut: false, ellipsis: false, inside: true, overButton: false });
    await shot(page, `history-split-chapters-200-${code}`);

    const last = dock(page).locator('section ul button').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    expect(await last.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }), code).toBe(true);
    await dock(page).getByRole('button', { name: '‹ All books' }).tap();
  }
});
