// tests/e2e/play-all-follow.spec.ts — Play all's 'Follow along' (mw-zbgo4ep.72) at 390x844: a list of Psalm 79 then Ezra 1. Off (the default) Play all stays on the list. Turned on, the Reader opens at
// Psalm 79 with its verse highlighted as the voice reads it, and on the chapter's natural end it moves to Ezra 1 and highlights verse 1 there, across books, by itself. The Reader's speaking bar has
// Pause, Resume and Stop, which act on the list's reading: after Stop the list offers 'Resume · Ezra 1:<verse>'. The choice is still on after a reload. Speech is the kit's honest fake.
import { expect, test, type Page } from '@playwright/test';
import { honestSpeech } from '../support/honest-fakes';
import { noRecording } from './no-recording';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

/** Puts a list in the phone's database, as the Share sheet will leave it. */
async function seedList(page: Page, name: string, refs: string[]): Promise<void> {
  await page.evaluate(
    ({ name, refs }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(['verseLists'], 'readwrite');
          tx.objectStore('verseLists').add({ name, refs, created: 1000, updated: 1000 });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { name, refs },
  );
}

async function open(page: Page): Promise<void> {
  await openUnlocked(page);
  await noRecording(page);
  // a verse takes a few tenths of a second, so the highlight of Ezra 1's first verse can be seen
  await honestSpeech(page, { msPerWord: 25, baseMs: 5 });
  await page.goto('/');
  await expect(page.locator('[data-verse]').first()).toBeVisible();
  await seedList(page, 'Two books', ['Ps.79', 'Ezra.1']);
  await page.goto('/#/lists');
  await page.getByRole('button', { name: /^Two books/ }).click();
  await expect(page.getByRole('heading', { name: 'Two books', level: 1 })).toBeVisible();
}

test('Follow along off: Play all stays on the list screen', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('checkbox', { name: 'Follow along' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Play all' }).click();
  await expect(page.getByRole('status', { name: 'Playing the list' })).toContainText('Reading Psalm 79 · 1 of 2');
  await page.waitForTimeout(500); // a real-time wait: a window in which nothing must happen: the list screen must still be there (not the Reader) after the reading has begun
  await expect(page.getByRole('heading', { name: 'Two books', level: 1 })).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Stop' }).click();
});

test('Follow along on: the Reader shows Psalm 79 with verse 1 highlighted, then Ezra 1 by itself; Pause and Stop of the Reader act on the list', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.getByRole('button', { name: 'Play all' }).click();
  await expect(page.getByRole('status', { name: 'Playing the list' })).toContainText('Reading Psalm 79 · 1 of 2');
  // the list gives way to the Reader at once, so the tick is clicked, not waited on
  await page.getByRole('checkbox', { name: 'Follow along' }).click();

  await expect(page.getByRole('heading', { name: /^Psalms? 79$/, level: 1 })).toBeVisible();
  await expect(page.locator('[data-verse="1"][data-reading]')).toBeVisible({ timeout: 30_000 });
  await shot(page, 'play-all-follow');

  // the chapter's natural end: the Reader is at Ezra 1 and its first verse is the one read
  await expect(page.getByRole('heading', { name: 'Ezra 1', level: 1 })).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('[data-verse="1"][data-reading]')).toBeVisible({ timeout: 30_000 });

  // the Reader's speaking bar (Pause, Resume, Restart, Stop) acts on the list's reading
  const pause = page.getByRole('button', { name: 'Pause', exact: true });
  const resume = page.getByRole('button', { name: 'Resume', exact: true });
  await expect(page.getByRole('button', { name: 'Restart', exact: true })).toBeVisible();
  await pause.click();
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(pause).toBeVisible();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.locator('[data-reading-bar]')).toHaveCount(0);

  // back on the list: where it stopped is offered
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Two books', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /Resume · Ezra 1:\d+/ })).toBeVisible();
});

test('the choice is kept: after a reload Follow along is still on', async ({ page }) => {
  await open(page);
  await page.getByRole('checkbox', { name: 'Follow along' }).check();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Two books', level: 1 })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Follow along' })).toBeChecked();
  await page.getByRole('button', { name: 'Play all' }).click();
  await expect(page.getByRole('heading', { name: /^Psalms? 79$/, level: 1 })).toBeVisible();
  await expect(page.locator('[data-verse="1"][data-reading]')).toBeVisible({ timeout: 30_000 });
});
