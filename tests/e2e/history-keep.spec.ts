// History is his (mw-fi2wq9i.12), at 390x844 in a real browser: the menu at the top of History downloads a file and brings it back, a file that is not right is refused, a stop is deleted and the thread
// joins, everything goes after one question, and paused nothing is written while the arrows still work. Every new control is a fingertip's size, has a name and answers the keyboard.
// Shots: shots/history-keep-menu.png, history-keep-choose.png, history-keep-picked.png, history-keep-all.png, history-keep-paused.png.
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { EXCLUDED_RULES } from '../support/axe-excluded';
import { theWalk } from '../support/history-samples';
import { openWith } from './history-store';
import { shot } from './shot';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

interface Kept {
  id: string;
  parent?: string;
  heading?: string;
  visits: unknown[];
}

const rows = (page: Page): Promise<Kept[]> =>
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
            resolve(all.result as Kept[]);
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );
const byId = (stops: Kept[]) => [...stops].sort((a, b) => a.id.localeCompare(b.id));

const menuButton = (page: Page) => page.getByRole('button', { name: 'Your history' });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Your history' });
const row = (page: Page, name: RegExp) => sheet(page).getByRole('button', { name });
const stop = (page: Page, name: string) => page.locator('button[data-stop]').and(page.getByRole('button', { name: new RegExp(`^${name}, `) }));

/** Each control named here that is smaller than a fingertip, off the glass or has no name. */
const small = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((all) =>
    all.flatMap((el) => {
      const r = el.getBoundingClientRect();
      const name = el.getAttribute('aria-label') ?? el.textContent?.trim();
      return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && name ? [] : [`${name}: ${r.width} x ${r.height} at ${r.left}`];
    }),
  );
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules([...EXCLUDED_RULES]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary}`);

/** The thread has drawn itself in: a half-faded 'You are here' fails axe's contrast. */
const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));

/** The design's walk, on every day, so the hour the spec runs at does not matter. */
async function openWalk(page: Page): Promise<void> {
  await openWith(page, '#/history?show=all', theWalk(15_000));
  await expect(stop(page, 'Colossians 1:16')).toBeVisible();
  await settled(page);
}

test('it downloads to a file that brings the same history back, and a wrong file is refused', async ({ page }) => {
  await openWalk(page);
  const before = byId(await rows(page));
  await menuButton(page).click();
  await expect(sheet(page)).toBeVisible();
  expect(await small(page, '#root header button, [role="dialog"] button')).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-keep-menu');

  const [download] = await Promise.all([page.waitForEvent('download'), row(page, /^Download/).click()]);
  expect(download.suggestedFilename()).toMatch(/^lampas-history-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await readFile((await download.path())!, 'utf8');
  expect(JSON.parse(file)).toMatchObject({ app: 'lampas', kind: 'history', version: 1 });
  await expect(sheet(page).getByRole('status')).toHaveText(`Saved ${download.suggestedFilename()}.`);

  await row(page, /^Delete everything/).click();
  await expect(sheet(page)).toContainText(`This deletes all ${before.length} places`);
  expect(await small(page, '[role="dialog"] button')).toEqual([]);
  await shot(page, 'history-keep-all');
  await sheet(page).getByRole('button', { name: 'Delete everything' }).click();
  await expect(sheet(page)).toContainText('Your history is deleted.');
  expect(await rows(page)).toEqual([]);

  const bring = async (content: string) => sheet(page).getByLabel('History file').setInputFiles({ name: 'history.json', mimeType: 'application/json', buffer: Buffer.from(content) });
  await bring(file);
  await expect(sheet(page)).toContainText(`Brought in ${before.length} places.`);
  expect(byId(await rows(page))).toEqual(before);
  await bring(file);
  await expect(sheet(page)).toContainText('Nothing new');
  expect(byId(await rows(page))).toEqual(before);

  await bring('{"app":"lampas","kind":"history","version":9}');
  await expect(sheet(page).getByRole('alert')).toContainText('from a newer Lampas');
  await bring(file.slice(0, 100));
  await expect(sheet(page).getByRole('alert')).toContainText('damaged or cut short');
  await bring('{"shopping":["bread"]}');
  await expect(sheet(page).getByRole('alert')).toContainText('not a Lampas history');
  expect(byId(await rows(page))).toEqual(before);
});

test('a stop is deleted by picking it on the thread, the thread joins, and the keyboard does it too', async ({ page }) => {
  await openWalk(page);
  await menuButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toBeVisible();
  await row(page, /^Delete a stop or a day/).focus();
  await page.keyboard.press('Enter');
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByText('Tap a place to delete it, or its day.')).toBeVisible();
  expect(await small(page, '#root header button, [role="status"] ~ button')).toEqual([]);
  await shot(page, 'history-keep-choose');

  const john = (await rows(page)).find((s) => s.heading === 'The Beginning')!;
  await stop(page, 'John 1:1').first().click();
  const picked = page.getByRole('dialog', { name: /^John 1/ });
  await expect(picked).toBeVisible();
  expect(await small(page, '[role="dialog"] button')).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-keep-picked');
  await picked.getByRole('button', { name: /^Delete this stop/ }).focus();
  await page.keyboard.press('Enter');
  await expect(picked).toHaveCount(0);
  await expect(stop(page, 'John 1:1')).toHaveCount(0);
  const after = await rows(page);
  expect(after.map((s) => s.id)).not.toContain(john.id);
  expect(after.find((s) => s.heading === 'Faith and Assurance')!.parent).toBe(john.parent);
  expect(after.find((s) => s.heading === 'The Supremacy of the Son')!.parent).toBe(john.parent);
});

test('paused, nothing is written, the arrows still work, and History says so with the way to go on', async ({ page }) => {
  await openWalk(page);
  await menuButton(page).click();
  await row(page, /^Pause/).click();
  await expect(row(page, /^Go on/)).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Close' }).click();
  await expect(sheet(page)).toHaveCount(0);
  await expect(page.getByText('History is paused: no place is being kept.')).toBeVisible();
  expect(await small(page, '[role="status"] ~ button')).toEqual([]);
  await shot(page, 'history-keep-paused');
  const kept = byId(await rows(page));

  await page.goto('/#/?b=gen&c=1&view=english&weave=off');
  await expect(page.locator('[data-verse="1"]').first()).toBeAttached();
  await page.getByRole('button', { name: 'Genesis 2 ›' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Genesis 2' })).toBeVisible();
  await page.getByRole('heading', { level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await picker.getByRole('button', { name: 'Romans', exact: true }).click();
  await picker.getByRole('button', { name: 'Chapter 8', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Romans 8' })).toBeVisible();
  await page.locator('[data-foot-nav] [data-way="back"]').click();
  await expect(page.getByRole('heading', { level: 1, name: /^Genesis/ })).toBeVisible();
  expect(byId(await rows(page))).toEqual(kept);

  // a reload keeps it paused
  await page.goto('/#/history?show=all');
  await page.reload();
  await expect(page.getByText('History is paused: no place is being kept.')).toBeVisible();
  await page.getByRole('button', { name: 'Go on' }).click();
  await expect(page.getByText('History is paused: no place is being kept.')).toHaveCount(0);
  expect(byId(await rows(page))).toEqual(kept);
});
