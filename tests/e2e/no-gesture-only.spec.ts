import { expect, test, type Page } from '@playwright/test';
import { honestSpeech, spoken } from '../support/honest-fakes';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

// No gesture-only action (mw-cwf538.4, the epic 'Lampas for every age and every ability'): the Reader's two-finger tap, its page-turning tap and swipe, and
// the long press on a word each have a control with an accessible name, reached here by the keyboard alone (no touch, no pointer gesture). The list of
// them and the control of each is docs/accessibility.md 'Gesture-only actions'. A phone-width layout claim (the controls show only while focused): 390x844.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: false });

/** Puts settings in the app's store through raw IndexedDB, as the app wrote them. */
async function keep(page: Page, values: Record<string, string>) {
  await page.evaluate(
    (pairs) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('settings', 'readwrite');
          for (const [key, value] of Object.entries(pairs)) tx.objectStore('settings').put({ key, value });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    values,
  );
}

async function openMark12(page: Page, settings: Record<string, string>) {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, settings);
  await page.goto('/#/?b=mrk&c=12');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mark 12', level: 1 })).toBeVisible();
  await expect(page.locator('[data-verse="1"]')).toBeVisible();
}

/** Presses a control with the keyboard: focus, then Enter. */
async function press(page: Page, name: string) {
  const control = page.getByRole('button', { name, exact: true });
  await control.focus();
  await page.keyboard.press('Enter');
}

const away = (page: Page) => page.locator('[data-away]');

test('with no gesture the Immersive reader can be left and entered, and its bars put away and brought back', async ({ page }) => {
  await openMark12(page, { immersiveReader: 'on', immersiveHint: 'off' });
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-immersive', 'on');
  await expect(away(page)).toHaveCount(0);

  // the controls are out of sight until the keyboard reaches them
  const toggle = page.getByRole('button', { name: 'Put the bars away', exact: true });
  const group = page.getByRole('group', { name: 'Reading controls' });
  expect((await group.boundingBox())?.height).toBeLessThanOrEqual(2);
  await toggle.focus();
  expect((await group.boundingBox())?.height).toBeGreaterThan(40);
  await shot(page, 'no-gesture-immersive-controls');

  await page.keyboard.press('Enter');
  await expect(away(page).first()).toBeAttached();
  await expect(page.getByRole('button', { name: 'Show the bars', exact: true })).toBeAttached();
  await press(page, 'Show the bars');
  await expect(away(page)).toHaveCount(0);

  await press(page, 'Leave immersive reading');
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-immersive', 'off');
  await expect(page.getByRole('button', { name: 'Start immersive reading', exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Put the bars away' })).toHaveCount(0);

  await press(page, 'Start immersive reading');
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-immersive', 'on');
  await expect(page.getByRole('button', { name: 'Put the bars away', exact: true })).toBeAttached();
});

test('with no gesture a word can be heard', async ({ page }) => {
  await honestSpeech(page, { langs: ['en-US', 'el-GR'] });
  await openMark12(page, {});
  const word = page.locator('[data-verse="1"] [data-chunk="0"]');
  await word.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Word', exact: true })).toBeVisible();
  const heard = page.getByRole('button', { name: 'Hear it', exact: true }).first();
  await heard.focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThan(0);
  const said = (await spoken(page)).at(-1);
  expect(said?.lang).toMatch(/^el/);
});

test('with no gesture a page can be turned, forward and back, and a chapter opened', async ({ page }) => {
  await openMark12(page, { readingMode: 'pages' });
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-paging', 'pages');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const place = page.locator('[data-place-line]');
  const pageOf = async () => Number(((await place.textContent()) ?? '').match(/Page (\d+) of/)?.[1]);
  await expect.poll(async () => ((await place.textContent()) ?? '').match(/of (\d+)$/)?.[1] ?? '1').not.toBe('1');
  expect(await pageOf()).toBe(1);

  await press(page, 'Next page');
  await expect.poll(pageOf).toBe(2);
  await press(page, 'Next page');
  await expect.poll(pageOf).toBe(3);
  await press(page, 'Previous page');
  await expect.poll(pageOf).toBe(2);
  await shot(page, 'no-gesture-pages');
});

test('with no gesture the chapter after this one opens (the swipe has its buttons)', async ({ page }) => {
  await openMark12(page, {});
  const next = page.getByRole('navigation', { name: 'Chapters', exact: true }).getByRole('button', { name: /Mark 13/ });
  await next.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Mark 13', level: 1 })).toBeVisible();
});

test('with no gesture the split can be made larger and smaller, moved with the keys, and closed (the drag of its handle has its buttons)', async ({ page }) => {
  await openMark12(page, { readerSplit: 'on' });
  const dock = page.locator('[data-dock]');
  await expect(dock).toBeVisible();
  const reader = (await page.locator('[data-reader-box]').boundingBox())!;
  const height = async () => (await dock.boundingBox())!.height;
  const bar = page.getByRole('separator', { name: 'Split size' });
  const min = Number(await bar.getAttribute('aria-valuemin'));
  const max = Number(await bar.getAttribute('aria-valuemax'));
  const half = await height();
  expect(Math.abs(half - reader.height / 2)).toBeLessThanOrEqual(10);

  // the buttons are out of sight until focus reaches them, and each moves the divider by a tenth of the box
  const group = page.getByRole('group', { name: 'Reading controls' });
  expect((await group.boundingBox())?.height).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: 'Larger split', exact: true }).focus();
  expect((await group.boundingBox())?.height).toBeGreaterThan(40);
  await shot(page, 'no-gesture-split-controls');
  await page.keyboard.press('Enter');
  await expect.poll(async () => Math.abs((await height()) - (half + reader.height / 10))).toBeLessThanOrEqual(2);
  await press(page, 'Smaller split');
  await press(page, 'Smaller split');
  await expect.poll(async () => Math.abs((await height()) - (half - reader.height / 10))).toBeLessThanOrEqual(2);

  // the focused handle: the arrow keys move it by a tenth, Home and End go to the bounds
  await bar.focus();
  const before = await height();
  await page.keyboard.press('ArrowUp');
  await expect.poll(async () => Math.abs((await height()) - (before + reader.height / 10))).toBeLessThanOrEqual(2);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => Math.abs((await height()) - (before - reader.height / 10))).toBeLessThanOrEqual(2);
  await page.keyboard.press('Home');
  await expect.poll(async () => Math.abs((await height()) - min)).toBeLessThanOrEqual(2);
  await page.keyboard.press('End');
  await expect.poll(async () => Math.abs((await height()) - max)).toBeLessThanOrEqual(2);

  await press(page, 'Close the split');
  await expect(dock).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Larger split' })).toHaveCount(0);
});

test('with no gesture the dock comes back from the foot: the Split button on the chapter line opens it with what it held and closes it, by the keyboard alone', async ({ page }) => {
  await openMark12(page, { splitTimeline: 'on' });
  const dock = page.locator('[data-dock]');
  await expect(dock).toHaveCount(0);
  const split = page.getByRole('button', { name: 'Split', exact: true });
  await expect(split).toHaveAttribute('aria-pressed', 'false');
  await split.focus();
  await page.keyboard.press('Enter');
  await expect(dock).toBeVisible();
  await expect(page.locator('[data-timeline-strip]')).toBeVisible();
  await expect(split).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'no-gesture-split-door');
  await split.focus();
  await page.keyboard.press('Enter');
  await expect(dock).toHaveCount(0);
  await expect(split).toHaveAttribute('aria-pressed', 'false');
});

test('with no gesture the timeline moves through time and zooms: Earlier and Later, Zoom in and Zoom out, and on the focused strip the arrows, + and - and Home (mw-fnvjof.17.317.2)', async ({ page }) => {
  await openMark12(page, { readerSplit: 'on', splitTimeline: 'on' });
  const strip = page.locator('[data-timeline-strip]');
  await expect(strip).toHaveAttribute('data-timeline-loaded', '');
  // where the strip stands is its description: what a screen reader hears with its name
  const stands = async () => ((await strip.getAttribute('aria-describedby').then((id) => page.locator(`[id="${id}"]`).textContent())) ?? '').trim();
  await expect.poll(stands).toMatch(/, Mark 12$/);
  const home = await stands();

  // Earlier and Later are among the Reader's controls, out of sight until the keyboard reaches them
  const group = page.getByRole('group', { name: 'Reading controls' });
  expect((await group.boundingBox())?.height).toBeLessThanOrEqual(2);
  await page.getByRole('button', { name: 'Later', exact: true }).focus();
  expect((await group.boundingBox())?.height).toBeGreaterThan(40);
  await page.keyboard.press('Enter');
  await expect.poll(stands).not.toBe(home);
  await press(page, 'Earlier');
  await expect.poll(stands).toBe(home);

  // the zoom's own buttons, at the ruler's end
  // (out first: Mark 12 opens zoomed to days, a step short of the closest zoom, so a step in and a step out would not come back)
  await press(page, 'Zoom out');
  await expect.poll(stands).not.toBe(home);
  await press(page, 'Zoom in');
  await expect.poll(stands).toBe(home);

  // the strip itself takes focus, and its keys do the same
  await strip.focus();
  await expect(strip).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect.poll(stands).not.toBe(home);
  await page.keyboard.press('Home');
  await expect.poll(stands).toBe(home);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(stands).not.toBe(home);
  await page.keyboard.press('ArrowRight');
  await expect.poll(stands).toBe(home);
  await page.keyboard.press('-');
  await expect.poll(stands).not.toBe(home);
  await page.keyboard.press('+');
  await expect.poll(stands).toBe(home);

  // the long way out and back is a button of the dock's row
  await press(page, 'Whole Bible');
  await expect.poll(stands).toBe('4004 BC to AD 100');
  await expect(page.getByRole('button', { name: 'Whole Bible', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await press(page, 'Whole Bible');
  await expect.poll(stands).toBe(home);
  await shot(page, 'no-gesture-timeline');
});

test('with no gesture the way back to a verse left for a cross-reference: Back to Ezra 3:11 among the Reading controls (mw-fnvjof.17.431)', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, { crossRefs: 'on' });
  await page.goto('/#/?b=ezr&c=3&view=english&weave=off');
  await page.reload();
  const letter = page.locator('[data-reader] [data-verse="11"] [data-xref]').filter({ hasText: /^b$/ });
  await letter.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'Cross-references for Ezra 3:11' });
  await expect(sheet).toBeVisible();
  await sheet.locator('a[data-xref-chip="Ps 106:1"]').focus();
  await page.keyboard.press('Enter');
  const open = page.locator('[data-reference-card]').getByRole('button', { name: 'Open', exact: true });
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/b=psa&c=106/);

  const back = page.getByRole('group', { name: 'Reading controls' }).getByRole('button', { name: 'Back to Ezra 3:11', exact: true });
  await back.focus();
  // it shows while focused, as the row's other controls do
  await expect(back).toBeInViewport();
  const length = await page.evaluate(() => window.history.length);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/b=ezr&c=3/);
  await expect(sheet).toBeVisible();
  expect(await page.evaluate(() => window.history.length)).toBe(length);
});
