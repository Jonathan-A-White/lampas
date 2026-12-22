// tests/e2e/today-slots.spec.ts — Today's devotional rows, one for each On slot (mw-r9xo1pj.22, slice 3 of 3 of mw-r9xo1pj.12) at 390x844: Morning, Midday and Evening each a labelled row with its own Another,
// and the Reader's Today chip counting each On slot once; a device saved on the removed devotional opens on the default (mw-qtu3zvz.317).
import { expect, test, type Page } from '@playwright/test';
import { shot } from './shot';
import { openToday, todayChip } from './today-chip';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

/** The Daily pieces other than the devotional, Off, and Logos On (the default Morning devotional is a Logos book). */
const BASE = [
  { key: 'resource.logos', value: 'on' },
  { key: 'dailyReview', value: 'off' },
  { key: 'dailyMemorize', value: 'off' },
  { key: 'dailyPlan', value: 'off' },
  { key: 'dailyPsalms', value: 'off' },
  { key: 'dailyDevotional', value: 'on' },
];
const slot = (choice: string, extra: Record<string, unknown> = {}) => ({ on: true, choice, draw: 'all', ...extra });

/** Puts rows in the app's own settings store through raw IndexedDB, as the app wrote them, and reloads so the app reads them. */
async function putSettings(page: Page, rows: { key: string; value: string }[]) {
  await page.evaluate(
    (list) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const idb = open.result;
          const tx = idb.transaction('settings', 'readwrite');
          for (const row of list) tx.objectStore('settings').put(row);
          tx.oncomplete = () => {
            idb.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    rows,
  );
  await page.reload();
}

async function start(page: Page, rows: { key: string; value: string }[]) {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await putSettings(page, [...BASE, ...rows]);
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
}

const rowOf = (page: Page, piece: string) => page.getByRole('region', { name: 'Devotional', exact: true }).locator(`li[data-piece="${piece}"]`);

test('Midday on Random and Evening on a named devotional show three labelled rows, and Another on one row acts on that row only', async ({ page }) => {
  const day = new Date();
  const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  await start(page, [
    { key: 'devotionalSlots', value: JSON.stringify({ midday: slot('random'), evening: slot('LLS:20.10.2') }) },
    // Midday's Random draw today is a Logos book, so its row has Another
    { key: 'dailyDone', value: JSON.stringify({ [date]: { ticked: [], opened: [], slots: { midday: { devotional: 'LLS:20.10.2' } } } }) },
  ]);
  await openToday(page);
  const morning = rowOf(page, 'devotional');
  const midday = rowOf(page, 'devotional.midday');
  const evening = rowOf(page, 'devotional.evening');
  await expect(morning.getByText('Morning', { exact: true })).toBeVisible();
  await expect(midday.getByText('Midday', { exact: true })).toBeVisible();
  await expect(evening.getByText('Evening', { exact: true })).toBeVisible();
  await expect(morning).toContainText('Morning and Evening');
  await expect(midday).toContainText('My Utmost for His Highest');
  await expect(evening).toContainText('My Utmost for His Highest');
  await expect(page.getByRole('region', { name: 'Devotional', exact: true }).getByRole('button', { name: 'Seen', exact: true })).toHaveCount(0);
  for (const button of await page.getByRole('region', { name: 'Devotional', exact: true }).getByRole('button').all()) expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(43.5);
  await shot(page, 'today-slots');

  // Another on Midday draws a different devotional there and nothing else moves
  const morningText = await morning.innerText();
  const middayText = await midday.innerText();
  const eveningText = await evening.innerText();
  await midday.getByRole('button', { name: 'Another devotional', exact: true }).click();
  await expect.poll(async () => await midday.innerText()).not.toBe(middayText);
  expect(await morning.innerText()).toBe(morningText);
  expect(await evening.innerText()).toBe(eveningText);

  // the chip counts each On slot once: Morning, Midday and Evening
  await page.getByRole('button', { name: '‹ Reader' }).click();
  await expect(todayChip(page)).toHaveText('Today · 0 of 3');
});

test('a device saved on the removed devotional opens Morning and Evening on the default devotional, with a link and no error (mw-qtu3zvz.317)', async ({ page }) => {
  const old = ['rephil', 'morning'].join(':');
  await start(page, [
    { key: 'devotional', value: old },
    { key: 'devotionalSlots', value: JSON.stringify({ evening: slot(old, { order: 'newest', backup: 'LLS:20.10.2' }) }) },
  ]);
  await openToday(page);
  const morning = rowOf(page, 'devotional');
  const evening = rowOf(page, 'devotional.evening');
  await expect(morning).toContainText('Morning and Evening');
  await expect(evening).toContainText('Morning and Evening');
  await expect(morning.getByRole('link')).toHaveCount(1);
  await shot(page, 'today-slots-default');
});
