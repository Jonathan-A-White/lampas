// tests/e2e/today-slots.spec.ts — Today's devotional rows, one for each On slot (mw-r9xo1pj.22, slice 3 of 3 of mw-r9xo1pj.12) at 390x844: Morning, Midday and Evening each a labelled row with its own Seen and Another,
// two slots on Morning RePhil showing two different episodes, and the Reader's Today chip counting each On slot once.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { shot } from './shot';
import { openToday, todayChip } from './today-chip';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

interface Episode {
  id: string;
  title: string;
}
const EPISODES = JSON.parse(readFileSync('data/daily/morning-rephil.json', 'utf8')) as Episode[];
const newest = EPISODES[EPISODES.length - 1];
const before = EPISODES[EPISODES.length - 2];
const oldest = EPISODES[0];
const next = EPISODES[1];

/** The Daily pieces other than the devotional, Off, and Logos On (the default Morning devotional is a Logos book). */
const BASE = [
  { key: 'resource.logos', value: 'on' },
  { key: 'dailyReview', value: 'off' },
  { key: 'dailyMemorize', value: 'off' },
  { key: 'dailyPlan', value: 'off' },
  { key: 'dailyPsalms', value: 'off' },
  { key: 'dailyDevotional', value: 'on' },
];
const slot = (choice: string, extra: Record<string, unknown> = {}) => ({ on: true, choice, draw: 'all', order: 'oldest', backup: 'LLS:20.10.1', ...extra });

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

test('Midday on Random and Evening on Morning RePhil, Newest first, show three labelled rows, and Seen and Another on one row act on that row only', async ({ page }) => {
  const day = new Date();
  const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  await start(page, [
    { key: 'devotionalSlots', value: JSON.stringify({ midday: slot('random'), evening: slot('rephil:morning', { order: 'newest' }) }) },
    // Midday's Random draw today is a Logos book, so its row has Another and no Seen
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
  await expect(evening).toContainText(newest.title);
  await expect(page.getByRole('region', { name: 'Devotional', exact: true }).getByRole('button', { name: 'Seen', exact: true })).toHaveCount(1);
  for (const button of await page.getByRole('region', { name: 'Devotional', exact: true }).getByRole('button').all()) expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(43.5);
  await shot(page, 'today-slots');

  // Seen on Evening moves Evening to the next episode and nothing else
  const morningText = await morning.innerText();
  const middayText = await midday.innerText();
  await evening.getByRole('button', { name: 'Seen', exact: true }).click();
  await expect(evening).toContainText(before.title);
  expect(await morning.innerText()).toBe(morningText);
  expect(await midday.innerText()).toBe(middayText);

  // Another on Midday draws a different devotional there and nothing else moves
  const eveningText = await evening.innerText();
  await midday.getByRole('button', { name: 'Another devotional', exact: true }).click();
  await expect.poll(async () => await midday.innerText()).not.toBe(middayText);
  expect(await morning.innerText()).toBe(morningText);
  expect(await evening.innerText()).toBe(eveningText);

  // the chip counts each On slot once: Morning, Midday and Evening
  await page.getByRole('button', { name: '‹ Reader' }).click();
  await expect(todayChip(page)).toHaveText('Today · 0 of 3');
});

test('Morning and Evening both on Morning RePhil show two different episodes, and Seen on Morning leaves Evening where it is', async ({ page }) => {
  await start(page, [
    { key: 'devotional', value: 'rephil:morning' },
    { key: 'devotionalSlots', value: JSON.stringify({ evening: slot('rephil:morning') }) },
  ]);
  await openToday(page);
  const morning = rowOf(page, 'devotional');
  const evening = rowOf(page, 'devotional.evening');
  await expect(morning).toContainText(oldest.title);
  await expect(evening).toContainText(next.title);
  expect(await morning.innerText()).not.toBe(await evening.innerText());
  await shot(page, 'today-slots-rephil');
  await morning.getByRole('button', { name: 'Seen', exact: true }).click();
  await expect(morning).toContainText(EPISODES[2].title);
  await expect(evening).toContainText(next.title);
});
