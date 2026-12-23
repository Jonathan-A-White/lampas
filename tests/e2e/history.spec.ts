// What Lampas History keeps of the ways in that change no address (mw-fi2wq9i.3), at 390x844 in a real browser, where a sheet's step back lands when it lands: a cross-reference's Open keeps the
// verse it goes to and the verse he left from; Go to a verse of the chapter on screen, from the chapter picker's sheet, is a stop of its own that stays 'here' once the sheet has gone.
// Shot: shots/history.png.
import { expect, test, type Page } from '@playwright/test';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

interface Kept {
  id: string;
  place: { book: string; chapter: number; verse?: number };
  from?: { book: string; chapter: number; verse?: number };
  means: string;
  visits: Array<{ start: number }>;
}

/** The stops kept, the one visited last at the end. */
const stops = (page: Page): Promise<Kept[]> =>
  page.evaluate(
    () =>
      new Promise<Kept[]>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const all = db.transaction('stops').objectStore('stops').getAll();
          all.onsuccess = () => {
            db.close();
            resolve((all.result as Kept[]).sort((a, b) => a.visits[a.visits.length - 1].start - b.visits[b.visits.length - 1].start));
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );

const newest = async (page: Page) => (await stops(page)).at(-1);
const entry = (page: Page) => page.evaluate(() => window.history.state as { historyStop?: string; sheet?: number } | null);

test('a cross-reference and a Go to a verse of the chapter on screen are kept as stops', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/#/?b=jhn&c=1&view=english&weave=off');
  await expect(page.locator('[data-reader] [data-verse]').first()).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('settings', 'readwrite');
          tx.objectStore('settings').put({ key: 'crossRefs', value: 'on' });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.reload();

  // John 1:10, 'made through Him', lists Hebrews 11:3
  await page.locator('[data-reader] [data-verse="10"] [data-xref]').first().click();
  const list = page.locator('[data-xref-sheet]');
  await expect(list).toBeVisible();
  const chip = list.locator('a[data-xref-chip="Heb 11:3"]');
  if (!(await chip.isVisible())) await list.getByRole('button', { name: /made through Him/ }).click();
  await chip.click();
  await page.locator('[data-reference-card]').getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page).toHaveURL(/b=heb&c=11/);
  await expect.poll(async () => (await newest(page))?.place).toEqual({ book: 'heb', chapter: 11, verse: 3 });
  expect(await newest(page)).toMatchObject({ means: 'reference', from: { book: 'jhn', chapter: 1, verse: 10 } });

  // Go to a verse of the chapter on screen: no address changes, and the picker's sheet steps back afterwards
  await page.getByRole('heading', { level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await picker.getByRole('searchbox', { name: 'Search books' }).fill('Hebrews 11:20');
  await picker.getByRole('button', { name: 'Go to Hebrews 11:20' }).click();
  await expect(picker).toHaveCount(0);
  await expect.poll(async () => (await entry(page))?.sheet ?? 0).toBe(0);
  await expect.poll(async () => (await newest(page))?.place).toEqual({ book: 'heb', chapter: 11, verse: 20 });
  const go = (await newest(page))!;
  expect(go.means).toBe('go-to');
  // 'here' stays on it once the sheet has gone: its entry carries it
  await expect.poll(async () => (await entry(page))?.historyStop).toBe(go.id);
  await shot(page, 'history');
});
