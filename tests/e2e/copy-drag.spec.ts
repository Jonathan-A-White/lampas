// tests/e2e/copy-drag.spec.ts — drag to copy (mw-fnvjof.17.418, docs/design/drag-to-copy.md): a hold on a verse number sets one end, dragging up or down without lifting sets the other,
// the page scrolls while the finger rests at the edge of the text, and the range runs on into the next chapter. The range is marked in the text while the finger is down and while the
// row is up; letting go copies it in the When you copy format and the row says so. A scroll that begins with no hold scrolls and copies nothing. Ezra 7 at a phone's size: 390x844.
import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';
import { holdAndDrag, holdFor, pauseNow } from '../support/hold';
import { holdPlace } from '../support/settled';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install();
});

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const reader = (page: Page) => page.locator('[data-reader]');
const number = (page: Page, n: number) => page.locator(`[data-reader] [data-verse="${n}"] [data-verse-number]`);
const live = (page: Page) => page.locator('[data-copy-live]');
const row = (page: Page) => page.locator('[data-copy-row]');
/** The verses of the chapter shown that carry the mark of a held range, in order. */
const marked = (page: Page) => page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse][data-held]')).map((el) => Number(el.dataset.verse)));
/** How many runs of text the wash of the held range covers (the CSS highlight 'copy-held'): one for each marked verse, none when nothing is held. */
const washed = (page: Page) => page.evaluate(() => (CSS as unknown as { highlights: Map<string, { size: number }> }).highlights.get('copy-held')?.size ?? 0);
/** The verses of a chapter drawn on after the one shown that carry the mark. */
const markedOnward = (page: Page, chapter: number) =>
  page.evaluate((c) => Array.from(document.querySelectorAll<HTMLElement>(`[data-reader] [data-onward="${c}"] [data-passage-verse][data-held]`)).map((el) => Number(el.dataset.passageVerse)), chapter);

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

/** Ezra 7 in `layout`, scrolled so that verse `top`'s number is `down` px below the top of the text. The type is large: a verse is 200 to 300 px tall and four of them are more than a screen. */
async function openEzra(page: Page, layout: 'paragraph' | 'verse', top: number, down = 24) {
  await openUnlocked(page);
  await page.goto('/#/?b=ezr&c=7');
  await expect(page.getByRole('heading', { name: 'Ezra 7', level: 1 })).toBeVisible();
  await keep(page, { layout });
  await page.reload();
  await expect(reader(page)).toHaveAttribute('data-layout', layout);
  await expect(number(page, 28)).toBeAttached();
  // one scroll is not a place while the fonts and the text arrive late (the verses above change height): the number is put there again at every look until two looks in a row find it there
  await holdPlace(
    () =>
      number(page, top).evaluate((el, by) => {
        const box = el.closest<HTMLElement>('[data-reader]')!;
        const gap = el.getBoundingClientRect().top - box.getBoundingClientRect().top - by;
        if (Math.abs(gap) > 1) box.scrollTop += gap;
        return { gap, held: Math.abs(gap) <= 1 };
      }, down),
    `the number of verse ${top} is ${down} px under the top of the text and the page has stopped moving`,
  );
}

/** Where the middle of `target` is against the text's box: 'in' when a finger can be put on it clear of the edges (where the page would scroll under it), else the edge it lies beyond. */
async function reach(page: Page, target: Locator): Promise<{ where: 'in' | 'above' | 'below'; x: number; y: number }> {
  const box = (await reader(page).boundingBox())!;
  const at = (await target.count()) ? await target.boundingBox() : null;
  if (!at) return { where: 'below', x: box.x + box.width / 2, y: box.y + box.height - 8 };
  const y = at.y + at.height / 2;
  if (y < box.y + 90) return { where: 'above', x: box.x + box.width / 2, y: box.y + 8 };
  if (y > box.y + box.height - 90) return { where: 'below', x: box.x + box.width / 2, y: box.y + box.height - 8 };
  return { where: 'in', x: at.x + at.width / 2, y };
}

/** With the finger down in a drag: moves it onto `target` as a person does. While the target is out of reach the finger rests at the edge it lies beyond and the page scrolls by itself; once it is in reach the finger goes onto it, and the label reads `text`. */
async function dragOnto(page: Page, target: Locator, text: string) {
  await expect(async () => {
    const to = await reach(page, target);
    await page.mouse.move(to.x, to.y, { steps: 3 });
    await page.clock.runFor(to.where === 'in' ? 60 : 200);
    expect(to.where).toBe('in');
    await expect(live(page)).toHaveText(text, { timeout: 300 }); // one look for each step of the page's clock: the toPass around it is the wait (45 s), and it moves the finger and the clock on between looks
  }).toPass({ timeout: 45_000, intervals: [0] });
}

test('a hold on 7:25 dragged down to 7:28 marks the range, names it as it grows, and copies Ezra 7:25-28 on release', async ({ page }) => {
  await openEzra(page, 'paragraph', 25, 60);
  await holdAndDrag(page, number(page, 25), [], {
    during: async () => {
      // 7:28 is below the screen: the finger goes down to the foot of the text, the page scrolls, and it comes to rest on 7:28
      await dragOnto(page, number(page, 28), 'Ezra 7:25-28');
      // while the finger is down: the range is marked in the text and named, not yet said to be copied
      expect(await marked(page)).toEqual([25, 26, 27, 28]);
      expect(await washed(page)).toBe(4);
      await expect(row(page).getByRole('button')).toHaveCount(0);
      await shot(page, 'copy-drag');
    },
  });
  // the page's time stands still from here, so a slow host cannot run the row's three seconds out under the checks
  await pauseNow(page);
  await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:25-28');
  await expect(live(page)).toHaveCount(0);
  const text = await clipboard(page);
  const lines = text.split('\n');
  expect(lines).toContain('— Ezra 7:25-28 (MSB)');
  expect(lines.at(-1)).toBe('https://lampas.allmymind.org/#/?ref=Ezra.7.25-28');
  // the four verses, each led by its number, and no verse outside them
  expect(lines[0]).toMatch(/^25 And you, Ezra, .* 26 .* 27 Blessed be the LORD, .* 28 /);
  expect(lines[0]).not.toMatch(/\b24 |\b29 /);
  // the range stays marked while the row is up, and Share and the ends are back
  expect(await marked(page)).toEqual([25, 26, 27, 28]);
  await expect(row(page).getByRole('button', { name: 'Share' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Verse view' })).toHaveCount(0);
  // the mark goes with the row
  await page.clock.runFor(3200);
  await expect(row(page)).toHaveCount(0);
  expect(await marked(page)).toEqual([]);
  expect(await washed(page)).toBe(0);
});

test('dragging up from 7:25 to 7:20 copies 7:20-25: the held verse is the end', async ({ page }) => {
  await openEzra(page, 'verse', 25, 420);
  await holdAndDrag(page, number(page, 25), [], {
    during: async () => {
      // 7:20 is above the screen: the finger goes up to the head of the text, the page scrolls down to it
      await dragOnto(page, number(page, 20), 'Ezra 7:20-25');
      expect(await marked(page)).toEqual([20, 21, 22, 23, 24, 25]);
    },
  });
  await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:20-25');
  const lines = (await clipboard(page)).split('\n');
  expect(lines).toContain('— Ezra 7:20-25 (MSB)');
  expect(lines[0]).toMatch(/^20 .* 25 And you, Ezra, /);
  expect(lines[0]).not.toMatch(/\b26 /);
});

test('a hold let go without moving behaves as before, and now marks the held verse while the row is up', async ({ page }) => {
  await openEzra(page, 'paragraph', 25);
  await holdFor(page, number(page, 25), 650);
  await pauseNow(page);
  await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:25');
  expect((await clipboard(page)).split('\n')).toContain('— Ezra 7:25 (MSB)');
  expect(await marked(page)).toEqual([25]);
  await expect(live(page)).toHaveCount(0);
  // an end of the row moves the mark with the copy
  await row(page).getByRole('button', { name: 'Paragraph' }).click();
  await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:25-26');
  expect(await marked(page)).toEqual([25, 26]);
  await page.clock.runFor(3200);
  await expect(row(page)).toHaveCount(0);
  expect(await marked(page)).toEqual([]);
});

test('a finger resting at the bottom edge scrolls the page and the range grows; past the last verse it runs on into Ezra 8 and copies Ezra 7:27-8:2', async ({ page }) => {
  await openEzra(page, 'paragraph', 27, 300);
  const box = (await reader(page).boundingBox())!;
  // 7:27 is in reach and the chapter has more below the screen to scroll through
  expect((await reach(page, number(page, 27))).where).toBe('in');
  const scrollTop = () => reader(page).evaluate((el) => el.scrollTop);
  const before = await scrollTop();
  const edge = { x: box.x + box.width / 2, y: box.y + box.height - 6 };
  await holdAndDrag(page, number(page, 27), [edge], {
    during: async () => {
      // resting at the edge: the page scrolls by itself, and the range grows to the chapter's end, then on into the next chapter, drawn under the last verse
      await expect(async () => {
        await page.clock.runFor(250);
        await expect(live(page)).toHaveText(/^Ezra 7:27-8:\d+$/, { timeout: 250 }); // one look for each step of the page's clock: the toPass around it is the wait (30 s), and the page scrolls on between looks
      }).toPass({ timeout: 30_000 });
      expect(await scrollTop()).toBeGreaterThan(before);
      await expect(page.locator('[data-reader] [data-onward="8"]')).toContainText('Ezra 8');
      // the finger comes up off the edge onto 8:2: the scroll stops and the range ends there
      await dragOnto(page, page.locator('[data-reader] [data-onward="8"] [data-passage-verse="2"] [data-passage-number]'), 'Ezra 7:27-8:2');
      const rested = await scrollTop();
      await page.clock.runFor(400);
      expect(await scrollTop()).toBe(rested);
      expect(await marked(page)).toEqual([27, 28]);
      expect(await markedOnward(page, 8)).toEqual([1, 2]);
      expect(await washed(page)).toBe(4);
      await shot(page, 'copy-drag-next-chapter');
    },
  });
  await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:27-8:2');
  const lines = (await clipboard(page)).split('\n');
  expect(lines).toContain('— Ezra 7:27-8:2 (MSB)');
  expect(lines[0]).toMatch(/^27 Blessed be the LORD, .* 28 .* 8:1 .* 2 /);
  expect(lines[0]).not.toMatch(/ 3 from the descendants/);
  // the chapter shown is still Ezra 7
  await expect(page.getByRole('heading', { name: 'Ezra 7', level: 1 })).toBeVisible();
});

test('without dragging: the row stays while he scrolls the text, and a tap on another verse number copies as far as that verse', async ({ page }) => {
  await openEzra(page, 'verse', 25, 120);
  await holdFor(page, number(page, 25), 650);
  // the page's time moves only as the test runs it, so the row's three seconds are counted, not raced
  await pauseNow(page);
  await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:25');
  // he scrolls on to find the verse: each scroll gives the row its three seconds again
  for (let i = 0; i < 3; i++) {
    await page.clock.runFor(2000);
    await reader(page).evaluate((el) => {
      el.scrollTop += 150;
    });
    await expect(row(page)).toBeVisible();
  }
  await page.clock.runFor(2000);
  await expect(row(page)).toBeVisible();
  expect((await reach(page, number(page, 27))).where).toBe('in');
  await number(page, 27).click();
  await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:25-27');
  expect((await clipboard(page)).split('\n')).toContain('— Ezra 7:25-27 (MSB)');
  expect(await marked(page)).toEqual([25, 26, 27]);
  await expect(page.getByRole('region', { name: 'Verse view' })).toHaveCount(0);
  // left alone, the row goes by itself and the next tap on a number is the Verse view's again
  await page.clock.runFor(3200);
  await expect(row(page)).toHaveCount(0);
  await page.clock.resume();
  await number(page, 27).click();
  await expect(page.getByRole('region', { name: 'Verse view' })).toBeVisible();
});

// A phone's own touches, through CDP (tests/e2e/hold-and-scroll.spec.ts's way): the browser scrolls the page itself for a finger that moves, unless the page takes the move.
type Finger = { x: number; y: number; id: number };
async function fingers(page: Page): Promise<{ send(type: 'touchStart' | 'touchMove' | 'touchEnd', down: Finger[]): Promise<unknown>; done(): Promise<void> }> {
  const cdp: CDPSession = await page.context().newCDPSession(page);
  return {
    send: (type, down) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: down.map((f) => ({ x: f.x, y: f.y, id: f.id })) }),
    done: () => cdp.detach(),
  };
}
const middle = async (target: Locator): Promise<{ x: number; y: number }> => {
  const at = (await target.boundingBox())!;
  return { x: at.x + at.width / 2, y: at.y + at.height / 2 };
};

test.describe('with a finger', () => {
  test.use({ isMobile: true });

  test('a scroll that begins on a verse number with no hold scrolls the page and copies nothing', async ({ page }) => {
    await openEzra(page, 'verse', 12);
    await page.evaluate(() => navigator.clipboard.writeText('left alone'));
    const from = await middle(number(page, 14));
    expect((await reach(page, number(page, 14))).where).toBe('in');
    const before = await reader(page).evaluate((el) => el.scrollTop);
    const touch = await fingers(page);
    try {
      await touch.send('touchStart', [{ ...from, id: 1 }]);
      for (let i = 1; i <= 8; i++) await touch.send('touchMove', [{ x: from.x, y: from.y - i * 30, id: 1 }]);
      await touch.send('touchEnd', []);
    } finally {
      await touch.done();
    }
    await expect.poll(() => reader(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(before + 100);
    await page.clock.runFor(1000);
    await expect(row(page)).toHaveCount(0);
    await expect(live(page)).toHaveCount(0);
    expect(await marked(page)).toEqual([]);
    expect(await clipboard(page)).toBe('left alone');
    await expect(page.getByRole('region', { name: 'Verse view' })).toHaveCount(0);
  });

  test('a finger held on 7:25 and then moved to 7:26 drags the range and the page does not scroll under it', async ({ page }) => {
    await openEzra(page, 'verse', 25, 120);
    const from = await middle(number(page, 25));
    const to = await middle(number(page, 26));
    expect((await reach(page, number(page, 26))).where).toBe('in');
    const before = await reader(page).evaluate((el) => el.scrollTop);
    const touch = await fingers(page);
    try {
      await pauseNow(page);
      await touch.send('touchStart', [{ ...from, id: 1 }]);
      await page.clock.runFor(650);
      await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:25');
      const legs = 8;
      for (let i = 1; i <= legs; i++) await touch.send('touchMove', [{ x: from.x + ((to.x - from.x) * i) / legs, y: from.y + ((to.y - from.y) * i) / legs, id: 1 }]);
      await expect(live(page)).toHaveText('Ezra 7:25-26');
      // the browser did not take the move for a scroll
      expect(await reader(page).evaluate((el) => el.scrollTop)).toBe(before);
      await touch.send('touchEnd', []);
    } finally {
      await page.clock.resume();
      await touch.done();
    }
    await expect(row(page).getByRole('status')).toHaveText('Copied Ezra 7:25-26');
    expect((await clipboard(page)).split('\n')).toContain('— Ezra 7:25-26 (MSB)');
    expect(await reader(page).evaluate((el) => el.scrollTop)).toBe(before);
  });
});
