import { expect, test, type Page } from '@playwright/test';
import { honestSpeech } from '../support/honest-fakes';
import { shot } from './shot';
import { openUnlicensed, openUnlocked } from './unlocked';
import { openSettings, settingsHeading } from './openSettings';
import { asInstalledApp } from './installed';
import { afterFrames, afterRestore, holdPlace, afterTwoFingerTap, scrollReaderBy, untilPlaceKept, untilStill } from '../support/settled';

// With Immersive reader On and the bars away, one quiet line at the foot says where he is: the book and chapter and how far through the chapter's
// text he has scrolled, like a Kindle's "Page 9 of 187 · 12%" (mw-5r3p30.298). With the setting Off it is there all the time (mw-5r3p30.1028); with it On it is there with the bars brought
// back too (mw-5r3p30.1247), it is smaller and dimmer than the text, and it takes a row of its own, so it covers none of the text. A phone-width layout claim: it runs
// under --project=shots (390x844).
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
// The 48 px floor under the foot is the installed app's (src/layout/barFloor.ts, mw-njqj1b0): a browser tab has none.
test.beforeEach(async ({ page }) => asInstalledApp(page));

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

async function openMark12(page: Page, immersive: 'on' | 'off') {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, { immersiveReader: immersive, immersiveHint: 'off' });
  await page.goto('/#/?b=mrk&c=12');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mark 12', level: 1 })).toBeVisible();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-immersive', immersive);
  await expect(page.locator('[data-verse="1"]')).toBeVisible();
}

const place = (page: Page) => page.locator('[data-place-line]');
// each scroll waits for the bars to stop sliding, the saved place to be put back and the box to have room (scrollReaderBy, mw-fnvjof.17.274): one scroll taken earlier is clamped or undone on a loaded host
const scrollText = scrollReaderBy;
const percentOf = async (page: Page) => {
  const text = (await place(page).textContent()) ?? '';
  const match = text.match(/^Mark 12 · (\d+)%$/);
  if (!match) throw new Error(`the place line reads "${text}"`);
  return Number(match[1]);
};

/** The Reader's scroll offset, or -1 while the Reader is not drawn: right after a reload the page has no [data-reader] yet, and a poll must not throw there (mw-5r3p30.920). */
const readerTop = (page: Page) => page.evaluate(() => (document.querySelector('[data-reader]') as HTMLElement | null)?.scrollTop ?? -1);

/** Two fingers on the text at once, lifted together: a two-finger tap. */
async function twoFingerTap(page: Page, y = 450) {
  const cdp = await page.context().newCDPSession(page);
  const points = [
    { x: 150, y, id: 1 },
    { x: 240, y: y + 10, id: 2 },
  ];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

// mw-5r3p30.920: the first read of the Reader's offset after a reload came before the Reader was drawn and threw 'reading scrollTop' of null.
test('the Reader offset can be read before the Reader is drawn after a reload', async ({ page }) => {
  await openMark12(page, 'on');
  await page.reload({ waitUntil: 'commit' });
  await page.evaluate(() => document.querySelector('[data-reader]')?.remove());
  expect(await readerTop(page)).toBe(-1);
});

test('the place line is at the foot with Immersive reader On, the bars up and away (mw-5r3p30.1247)', async ({ page }) => {
  await openMark12(page, 'on');
  // his words, "I should see the chapter at the bottom regardless of whether it's immersive or not": with the bars up it is there too
  await expect(place(page)).toBeVisible();
  await expect(place(page)).toHaveText(/^Mark 12 · \d+%$/);

  await scrollText(page, 300);
  await expect(place(page)).toBeVisible();
  await expect(place(page)).toHaveText(/^Mark 12 · \d+%$/);

  await twoFingerTap(page);
  await expect(place(page)).toHaveCount(1);
  await expect(place(page)).toBeVisible();
  await expect(page.getByTestId('reader-chips')).toBeVisible();

  // the bars have finished sliding in before the second tap
  await untilStill(page);
  await twoFingerTap(page);
  await expect(place(page)).toBeVisible();
});

// mw-5r3p30.1028: with the setting Off the same line is there all the time in Scroll (tests/e2e/place-line-always.spec.ts), under the bars that stay
test('with Immersive reader Off the place line is there, and the bars stay', async ({ page }) => {
  await openMark12(page, 'off');
  await expect(place(page)).toBeVisible();
  await scrollText(page, 600);
  await afterFrames(page);
  await expect(place(page)).toHaveText(/^Mark 12 · \d+%$/);
  await expect(page.getByTestId('reader-chips')).toBeVisible();
});

test('it reads the book and chapter and a percent that rises as the text is scrolled', async ({ page }) => {
  await openMark12(page, 'on');
  await scrollText(page, 300);
  await expect(place(page)).toBeVisible();
  const first = await percentOf(page);
  expect(first).toBeGreaterThanOrEqual(0);
  expect(first).toBeLessThan(100);

  await scrollText(page, 900);
  await expect.poll(() => percentOf(page)).toBeGreaterThan(first);
  const second = await percentOf(page);

  await scrollText(page, 100000);
  await expect.poll(() => percentOf(page)).toBe(100);
  expect(second).toBeLessThan(100);
});

/** One look that scrolls the Reader's box so the bottom of the verse `fromEnd` from its end (1 is the last) is at the box's bottom: how far it was (`gap`), whether it is there now (`held`), and the room left under the box (`left`). */
async function putVerseBottomAtFoot(page: Page, fromEnd: number): Promise<{ gap: number; held: boolean; left: number }> {
  return page.evaluate((n) => {
    const box = document.querySelector('[data-reader]') as HTMLElement;
    const verses = box.querySelectorAll('[data-verse]');
    const verse = verses[verses.length - n] as HTMLElement;
    const gap = verse.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
    if (Math.abs(gap) > 1) box.scrollTop += gap;
    const after = verse.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
    return { gap, held: Math.abs(after) <= 1, left: box.scrollHeight - box.clientHeight - box.scrollTop };
  }, fromEnd);
}

// 100% means the last verse is read (mw-5r3p30.479): with the last verse's bottom at the foot of the box the line reads 100%, though the chapter's
// links sit under it and the box could scroll further; it was 93% there, and 100% came only at the page's end.
test('with the last verse of Mark 12 scrolled to the foot the line reads 100%, though the box scrolls further', async ({ page }) => {
  await openMark12(page, 'on');
  await scrollText(page, 300);
  await expect(place(page)).toBeVisible();
  // the bars have finished sliding away before the last verse is measured
  await untilStill(page);
  // the last verse's bottom to the box's bottom, put there again at every look until two looks in a row find it there (one scroll is not a place while fonts and lines arrive late)
  const last = await holdPlace(() => putVerseBottomAtFoot(page, 1), "the last verse's bottom is at the box's bottom and the page has stopped moving");
  // text is still to come under the last verse
  expect(last.left).toBeGreaterThan(20);
  await expect.poll(() => percentOf(page)).toBe(100);

  // a verse earlier is not the end (the page has stopped moving first: the foot's row and the bars may still be sliding)
  await untilStill(page);
  await holdPlace(() => putVerseBottomAtFoot(page, 2), "the verse before the last has its bottom at the box's bottom and the page has stopped moving");
  await expect.poll(() => percentOf(page)).toBeLessThan(100);
});

test('it is small and dim, and covers none of the text', async ({ page }) => {
  await openMark12(page, 'on');
  await scrollText(page, 600);
  await expect(place(page)).toBeVisible();
  // the row slides in with the bars going: measured once it has
  await untilStill(page);

  const look = await page.evaluate(() => {
    const line = document.querySelector('[data-place-line]') as HTMLElement;
    const verse = document.querySelector('[data-verse]') as HTMLElement;
    const box = document.querySelector('[data-reader]') as HTMLElement;
    const ls = getComputedStyle(line);
    return {
      lineSize: parseFloat(ls.fontSize),
      lineOpacity: parseFloat(ls.opacity),
      verseSize: parseFloat(getComputedStyle(verse).fontSize),
      lineTop: line.getBoundingClientRect().top,
      boxBottom: box.getBoundingClientRect().bottom,
      lineBottom: line.getBoundingClientRect().bottom,
      windowHeight: window.innerHeight,
    };
  });
  expect(look.lineSize).toBeLessThan(look.verseSize);
  expect(look.lineOpacity).toBeLessThan(1);
  // below the text's box, not over it, and on the screen
  expect(look.lineTop).toBeGreaterThanOrEqual(look.boxBottom - 0.5);
  expect(look.lineBottom).toBeLessThanOrEqual(look.windowHeight + 0.5);
  await shot(page, 'immersive-place');
});

// The foot of the Reader with the bars away (mw-5r3p30.473): the place line, the reading bar (Pause, Restart, Stop) and the round Ask button all keep the floor
// of a three-button bar (48 px, src/index.css --lp-bar-inset), because Android Chrome does not always report the navigation bar. Upright and sideways,
// licensed and not (the Reader's Talk bar went, mw-5r3p30.882).
const FLOOR = 48;
const VIEWPORTS = [
  { name: '390x844', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
];
for (const licensed of [true, false]) {
  for (const size of VIEWPORTS) {
    test(`reading aloud with the bars away, ${licensed ? 'licensed' : 'free'} at ${size.name}, every row at the foot ends ${FLOOR} px above the bottom`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await honestSpeech(page, { msPerWord: 400 });
      await (licensed ? openUnlocked(page) : openUnlicensed(page));
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
      await keep(page, { immersiveReader: 'on', immersiveHint: 'off' });
      await page.goto('/#/?b=mrk&c=12');
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Mark 12', level: 1 })).toBeVisible();
      await expect(page.locator('[data-verse="1"]')).toBeVisible();
      await page.getByRole('button', { name: 'Read from the top', exact: true }).click();
      await expect(page.locator('[data-speaking-slot] button').first()).toBeVisible();
      await scrollText(page, 300);
      await expect(place(page)).toBeVisible();
      await expect(page.locator('header').first()).toBeHidden();
      await untilStill(page);

      const rows = await page.evaluate(() => {
        const out: Array<{ name: string; bottom: number }> = [];
        for (const el of document.querySelectorAll<HTMLElement>('[data-speaking-slot] button')) {
          out.push({ name: `bar button ${el.getAttribute('aria-label') ?? el.textContent}`, bottom: el.getBoundingClientRect().bottom });
        }
        // the place line's text, not its box: the box holds the floor as padding
        const line = document.querySelector<HTMLElement>('[data-place-line]');
        if (line) {
          const range = document.createRange();
          range.selectNodeContents(line);
          out.push({ name: 'the place line', bottom: range.getBoundingClientRect().bottom });
        }
        return { rows: out, height: window.innerHeight };
      });
      expect(rows.rows.length).toBeGreaterThanOrEqual(4);
      for (const row of rows.rows) expect(rows.height - row.bottom, row.name).toBeGreaterThanOrEqual(FLOOR - 0.5);
      await expect(page.locator('[data-ask-tutor]')).toHaveCount(0);
      await shot(page, `immersive-place-floor-${licensed ? 'licensed' : 'free'}-${size.name}`);

      // the bars back: the speaking bar and the rows under it keep the floor too. Upright only: sideways, with the bars
      // shown and a chapter read, the stack of rows is taller than the window (the box is squeezed to 136 px, mw-5r3p30.212).
      if (size.height < size.width) return;
      await twoFingerTap(page, size.height / 2);
      await expect(place(page)).toHaveCount(1);
      await untilStill(page);
      const shown = await page.evaluate(() => {
        const out: Array<{ name: string; bottom: number }> = [];
        for (const el of document.querySelectorAll<HTMLElement>('[data-speaking-slot] button')) {
          if (el.closest('[data-away]') || el.hasAttribute('data-away')) continue;
          out.push({ name: `shown ${el.getAttribute('aria-label') ?? el.textContent}`, bottom: el.getBoundingClientRect().bottom });
        }
        return { rows: out, height: window.innerHeight };
      });
      expect(shown.rows.length).toBeGreaterThanOrEqual(1);
      for (const row of shown.rows) expect(shown.height - row.bottom, row.name).toBeGreaterThanOrEqual(FLOOR - 0.5);
    });
  }
}

// A two-finger cycle must not move the text (mw-5r3p30.472): the box changes size when the bars come and go, and the text stays where it is, so the end of
// the chapter still reads 100% (it read 99% after a cycle, 22 px short). At the top, the middle and the end of Mark 12, licensed and not.
for (const licensed of [true, false]) {
  test(`two two-finger cycles leave the text where it was and the end of Mark 12 at 100%, ${licensed ? 'licensed' : 'free'}`, async ({ page }) => {
    await (licensed ? openUnlocked(page) : openUnlicensed(page));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
    await keep(page, { immersiveReader: 'on', immersiveHint: 'off' });
    await page.goto('/#/?b=mrk&c=12');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Mark 12', level: 1 })).toBeVisible();
    await expect(page.locator('[data-verse="1"]')).toBeVisible();
    const top = () => readerTop(page);
    const settle = () => untilStill(page);

    // the end first: it is where the bug was seen
    await scrollText(page, 300);
    await expect(place(page)).toBeVisible();
    // the bars have finished sliding away before he goes on to the end
    await settle();
    await scrollText(page, 100000);
    await expect.poll(() => percentOf(page)).toBe(100);
    for (const where of ['end', 'middle', 'top']) {
      if (where === 'middle') await page.evaluate(() => { const b = document.querySelector('[data-reader]') as HTMLElement; b.scrollTop = (b.scrollHeight - b.clientHeight) / 2; });
      if (where === 'top') await page.evaluate(() => { (document.querySelector('[data-reader]') as HTMLElement).scrollTop = 40; });
      await settle();
      await expect(place(page)).toBeVisible();
      const before = await top();
      for (let cycle = 0; cycle < 2; cycle++) {
        await twoFingerTap(page);
        await expect(place(page)).toHaveCount(1);
        await settle();
        expect(await top(), `${where}: the bars shown, cycle ${cycle + 1}`).toBe(before);
        await twoFingerTap(page);
        await expect(place(page)).toBeVisible();
        await settle();
        expect(await top(), `${where}: the bars away again, cycle ${cycle + 1}`).toBe(before);
      }
      if (where === 'end') expect(await percentOf(page)).toBe(100);
    }
  });
}

// Coming back to the Reader at a scrolled place keeps the bars as he left them (mw-5r3p30.471): the Reader puts the saved place back, and that is not
// him scrolling down, so with the bars shown (a two-finger tap) Settings and then '‹ Reader' leaves them shown (the place line is at the foot, mw-5r3p30.1247); the same
// place after a reload keeps them shown. Licensed and not.
for (const licensed of [true, false]) {
  test(`with the bars shown on a scrolled Mark 12, Settings and then ‹ Reader and a reload keep them shown, ${licensed ? 'licensed' : 'free'}`, async ({ page }) => {
    await (licensed ? openUnlocked(page) : openUnlicensed(page));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
    await keep(page, { immersiveReader: 'on', immersiveHint: 'off' });
    await page.goto('/#/?b=mrk&c=12');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Mark 12', level: 1 })).toBeVisible();
    await expect(page.locator('[data-verse="1"]')).toBeVisible();
    const top = () => readerTop(page);
    const shown = async (what: string) => {
      await expect(place(page), `${what}: the place line`).toHaveCount(1);
      await expect(page.locator('header').first(), `${what}: the header`).toBeVisible();
      await expect(page.getByTestId('reader-chips'), `${what}: the chips`).toBeVisible();
    };

    await scrollText(page, 1000);
    await expect(place(page)).toBeVisible();
    await untilStill(page);
    await twoFingerTap(page);
    await shown('after the tap');
    await untilStill(page);
    // a click is dropped for a moment after a two-finger tap: Settings is tapped next
    await afterTwoFingerTap(page);
    const at = await top();
    expect(at).toBeGreaterThan(500);

    await openSettings(page);
    await expect(settingsHeading(page)).toBeVisible();
    await page.getByRole('button', { name: '‹ Reader' }).click();
    await expect.poll(top).toBeGreaterThan(at - 50);
    // the saved place is back; the restore lets go (data-restoring goes) once the text has stayed still
    await afterRestore(page);
    await shown('after Settings');
    await shot(page, `immersive-return-${licensed ? 'licensed' : 'free'}`);

    // the place is written to the phone 250 ms after the last scroll: wait for it to be there
    await untilPlaceKept(page, at - 50);
    await page.reload();
    await expect.poll(top).toBeGreaterThan(at - 50);
    await afterRestore(page);
    await shown('after a reload');
  });
}
