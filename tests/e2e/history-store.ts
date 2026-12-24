// tests/e2e/history-store.ts — opens the built app with a history in its store (mw-fi2wq9i.5): the sample journeys of tests/support/history-samples.ts, written as the recorder writes them.
import { expect, type Page } from '@playwright/test';
import type { Journey } from '../../src/history/journey';
import type { SamplePlace } from '../support/history-samples';
import { openUnlocked } from './unlocked';

/** Tomorrow at 7:10 in the morning: a day a spec can lay out from its start, whatever the hour it runs at, with the page's clock never behind the real one. */
export function nextMorning(): number {
  const at = new Date();
  at.setDate(at.getDate() + 1);
  return at.setHours(7, 10, 0, 0);
}

/** Writes rows to a table of the app's store, as the app wrote them. */
export async function put(page: Page, table: 'stops' | 'settings', rows: object[]): Promise<void> {
  await page.evaluate(
    ([name, all]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(name, 'readwrite');
          for (const row of all) tx.objectStore(name).put(row);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    [table, rows] as const,
  );
}

/** Puts these journeys in the store and opens History afresh at `hash`. */
export async function openWith(page: Page, hash: string, ...journeys: Journey<SamplePlace>[]): Promise<void> {
  await openUnlocked(page);
  await page.goto('/#/tools');
  await expect(page.getByRole('list', { name: 'Tools' }).getByRole('button', { name: /^History/ })).toBeAttached();
  await put(page, 'stops', journeys.flatMap((j) => [...j.stops.values()]).map((stop) => ({ ...stop, last: Math.max(...stop.visits.map((v) => v.start + v.length)) })));
  await page.goto(`/${hash}`);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
}
