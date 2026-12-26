// Talks beside Places in History (mw-fi2wq9i.9), at 390x844 in a real browser, where the layout is real: a stop where he talked carries a mark, 44 px and clear of the words, that opens that talk by a tap
// or a key, and a stop where he did not carries none; Places | Talks keep each other's search and scroll, since jsdom has neither. (The list's own actions are tests/e2e/conversations.spec.ts.)
// Shots: shots/history-talks-mark.png, history-talks-open.png, history-talks.png.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { EXCLUDED_RULES } from '../support/axe-excluded';
import { go, HOUR, made, MIN } from '../support/history-samples';
import { openWith, put } from './history-store';
import { shot } from './shot';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

/** Twenty psalms, then Genesis 1, John 1 and Hebrews 11, ended an hour or so ago; John 1 began `john` ms after the first. */
function walk() {
  const at = Date.now() - 3 * HOUR;
  const psalms = Array.from({ length: 20 }, (_, i) => go(`psa ${i + 1}`, 2 * MIN, 'A psalm of David'));
  const journey = made(at, [...psalms, go('gen 1', 9 * MIN, 'The Creation'), go('jhn 1', 6 * MIN, 'The Word Became Flesh'), go('heb 11', 3 * MIN, 'Faith and Assurance')]);
  return { journey, john: at + 20 * 2 * MIN + 9 * MIN };
}

interface Turn {
  ref: string;
  q: string;
  a: string;
  when: number;
}

/** Keeps talks in the phone's database, as the Talk sheet writes them. */
async function keepTalks(page: Page, turns: Turn[]): Promise<void> {
  await page.evaluate(
    (rows) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const idb = open.result;
          const tx = idb.transaction('talks', 'readwrite');
          for (const row of rows) tx.objectStore('talks').add({ ...row, words: [] });
          tx.oncomplete = () => {
            idb.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    turns,
  );
}

/** The walk, with a talk on John 1 while he was there, one on Genesis 1 a week before he came, and enough others on Romans to scroll. */
async function openHistory(page: Page): Promise<void> {
  const { journey, john } = walk();
  await openWith(page, '#/history?show=all', journey);
  await keepTalks(page, [
    { ref: 'jhn.1.1', q: 'What was in the beginning?', a: 'The Word was there already.', when: john + MIN },
    { ref: 'gen.1', q: 'Who moved over the waters?', a: 'The Spirit of God.', when: john - 7 * 24 * HOUR },
    ...Array.from({ length: 16 }, (_, i) => ({ ref: `rom.${i + 1}.1`, q: `A question about chapter ${i + 1}?`, a: 'An answer about grace.', when: john - (i + 8) * 24 * HOUR })),
  ]);
  await page.reload();
  await settled(page);
}

/** The thread has drawn itself in: a measure taken on the way is of a box still moving. */
async function settled(page: Page): Promise<void> {
  await expect(marks(page)).toHaveCount(1);
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
}

const views = (page: Page) => page.getByRole('navigation', { name: 'History' });
const marks = (page: Page) => page.locator('button[data-talk]');
const talk = (page: Page) => page.getByRole('dialog', { name: 'Talk about John 1:1' });
const journeyBox = (page: Page) => page.locator('main.screen', { has: page.locator('button[data-stop]') });
const talksBox = (page: Page) => page.locator('main.screen', { has: page.locator('[data-recent-talk], [data-conversations-empty], input[aria-label="Search conversations"]') });
const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules([...EXCLUDED_RULES]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary}`);

/** A control at least a fingertip each way, inside the window's width. */
async function fingertip(control: Locator): Promise<void> {
  const box = (await control.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
}

/** The mark is nowhere the floating ? stands: the ? keeps one height at one side while the thread scrolls under it. */
async function clearOfDoor(page: Page): Promise<void> {
  const door = (await page.locator('button[aria-label="Ask the tutor about what is on screen"]').boundingBox())!;
  const box = (await marks(page).boundingBox())!;
  expect(box.x + box.width <= door.x || box.x >= door.x + door.width, `the mark ${box.x}..${box.x + box.width}, the ? ${door.x}..${door.x + door.width}`).toBe(true);
}

/** The words of the thread that the talk's mark stands over. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const mark = document.querySelector('button[data-talk]')!.getBoundingClientRect();
    const found: string[] = [];
    const walker = document.createTreeWalker(document.querySelector('button[data-talk]')!.closest('main')!, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const r = range.getBoundingClientRect();
      if (r.width > 0 && r.left < mark.right - 0.5 && mark.left < r.right - 0.5 && r.top < mark.bottom - 3 && mark.top < r.bottom - 3) found.push(walker.currentNode.textContent ?? '');
    }
    return found;
  });

test('a stop where he talked carries a mark that opens that talk, by a tap or a key, and the others carry none', async ({ page }) => {
  await openHistory(page);
  // John 1 alone: the talk on Genesis 1 was a week before he came to it
  await expect(marks(page)).toHaveCount(1);
  const mark = page.getByRole('button', { name: 'Open your talk: John 1:1', exact: true });
  await mark.scrollIntoViewIfNeeded();
  await fingertip(mark);
  expect(await covered(page)).toEqual([]);
  await clearOfDoor(page);
  // the mark is in John's own row
  const stop = (await page.locator('button[data-stop][aria-label^="John 1,"]').boundingBox())!;
  const box = (await mark.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(stop.y - 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(stop.y + stop.height + 0.5);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-talks-mark');

  await mark.tap();
  await expect(talk(page)).toBeVisible();
  await expect(talk(page).getByText('What was in the beginning?')).toBeVisible();
  await shot(page, 'history-talks-open');
  await talk(page).getByRole('button', { name: 'Done', exact: true }).click();
  await expect(talk(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
  await expect(mark).toBeInViewport();

  await mark.focus();
  await page.keyboard.press('Enter');
  await expect(talk(page)).toBeVisible();
});

test('with the Hand on the left the mark still keeps out from under the floating ?', async ({ page }) => {
  await openHistory(page);
  await put(page, 'settings', [{ key: 'hand', value: 'left' }]);
  await page.reload();
  await settled(page);
  await expect.poll(async () => (await page.locator('button[aria-label="Ask the tutor about what is on screen"]').boundingBox())!.x).toBeLessThan(100);
  await clearOfDoor(page);
  expect(await covered(page)).toEqual([]);
  await fingertip(marks(page));
});

test('Places and Talks each keep their search and their scroll, and Talks is used by keyboard', async ({ page }) => {
  await openHistory(page);
  for (const name of ['Places', 'Talks']) await fingertip(views(page).getByRole('button', { name, exact: true }));
  const places = views(page).getByRole('button', { name: 'Places', exact: true });
  const talks = views(page).getByRole('button', { name: 'Talks', exact: true });

  // the Journey's scroll
  await expect(marks(page)).toHaveCount(1);
  await journeyBox(page).evaluate((box) => (box.scrollTop = 120));
  await talks.focus();
  await page.keyboard.press('Enter');
  await expect(talks).toHaveAttribute('aria-current', 'page');
  const rows = page.locator('[data-recent-talk]');
  await expect(rows.first()).toBeVisible();
  await places.click();
  await expect.poll(() => journeyBox(page).evaluate((box) => box.scrollTop)).toBe(120);

  // the List's search and scroll, then Talks' search and scroll
  await page.getByRole('navigation', { name: 'Places view' }).getByRole('button', { name: 'List', exact: true }).click();
  const searchPlaces = page.getByRole('searchbox', { name: 'Search places' });
  await searchPlaces.fill('psalm');
  await expect(page.getByText('20 places', { exact: true })).toBeVisible();
  const listBox = page.locator('main', { has: searchPlaces }).locator('.screen');
  await listBox.evaluate((box) => (box.scrollTop = 200));
  await talks.click();
  const searchTalks = page.getByRole('searchbox', { name: 'Search conversations' });
  await searchTalks.fill('grace');
  await expect(rows).toHaveCount(16);
  await talksBox(page).evaluate((box) => (box.scrollTop = 150));
  await shot(page, 'history-talks');
  await places.click();
  await expect(searchPlaces).toHaveValue('psalm');
  await expect.poll(() => listBox.evaluate((box) => box.scrollTop)).toBe(200);
  await talks.click();
  await expect(searchTalks).toHaveValue('grace');
  await expect.poll(() => talksBox(page).evaluate((box) => box.scrollTop)).toBe(150);
  expect(await axe(page)).toEqual([]);

  // a row by keyboard opens its talk
  await rows.first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: /^Talk about Romans/ })).toBeVisible();
});
