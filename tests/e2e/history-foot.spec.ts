// Back and Forward on the Reader's foot row (mw-fi2wq9i.4, src/history/FootNav.tsx) in a real browser: at 390 and 360 px, in Scroll and Turn pages, the bars shown and Immersive, two arrows of 48 x 44
// that overlap nothing; Back puts him on the verse and at the scroll he left, which glows, and Forward returns, with no stop added; a sheet, an hour away and the next day change none of that.
// Shots: shots/history-foot.png, history-foot-immersive.png, history-foot-pressed.png, history-foot-360.png.
import { expect, test, type Page } from '@playwright/test';
import { untilStill } from '../support/settled';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

interface Kept {
  id: string;
  place: { book: string; chapter: number; verse?: number };
}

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
            resolve(all.result as Kept[]);
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );

async function keepSettings(page: Page, settings: Record<string, string>): Promise<void> {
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
    settings,
  );
}

const back = (page: Page) => page.locator('[data-foot-nav] [data-way="back"]');
const forward = (page: Page) => page.locator('[data-foot-nav] [data-way="forward"]');
const line = (page: Page) => page.locator('[data-place-line]');
const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
/** The Reader is on this chapter, its bars shown or away. */
const on = async (page: Page, book: string, chapter: number): Promise<void> => {
  await expect(page).toHaveURL(new RegExp(`b=${book}&c=${chapter}(&|$)`));
  await expect(page.locator('[data-reader] [data-verse="1"]').first()).toBeAttached();
};
const landed = (page: Page) => page.locator('[data-reader] [data-landed]');
const box = (page: Page) => page.locator('[data-reader]');
const scrollTop = (page: Page) => box(page).evaluate((el) => el.scrollTop);

/** Opens a chapter with these settings, and waits until the app has made it a stop of its own: ten seconds of reading, by the page's clock. */
async function openAt(page: Page, address: string, name: string, settings: Record<string, string> = {}): Promise<void> {
  await page.clock.install();
  await openUnlocked(page);
  await page.goto('/');
  await expect(box(page)).toBeVisible();
  await keepSettings(page, { immersiveHint: 'off', ...settings });
  await page.goto(`/#/?${address}`);
  await page.reload();
  await expect(title(page, name)).toBeVisible();
  await expect(page.locator('[data-verse="1"]').first()).toBeAttached();
  await page.clock.runFor(45_000);
  await expect.poll(async () => (await stops(page)).length).toBeGreaterThan(0);
  await untilStill(page, ['[data-reader]', '.place-box']);
}

async function pick(page: Page, book: string, chapter: number): Promise<void> {
  await page.getByRole('heading', { level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await picker.getByRole('button', { name: book, exact: true }).click();
  await picker.getByRole('button', { name: `Chapter ${chapter}`, exact: true }).click();
  await expect(title(page, `${book} ${chapter}`)).toBeVisible();
  await expect(picker).toHaveCount(0);
  await expect(page.locator('[data-verse="1"]').first()).toBeAttached();
  await page.clock.runFor(1000);
}

/** Scrolls the text as he does, and waits for it to stand. */
async function scrollTo(page: Page, top: number): Promise<number> {
  await box(page).evaluate((el, to) => {
    el.dispatchEvent(new WheelEvent('wheel'));
    el.scrollTop = to;
  }, top);
  await untilStill(page, ['[data-reader]', '.place-box']);
  await page.clock.runFor(500);
  return scrollTop(page);
}

/** The verse whose line stands first in the box, and how far down it begins. */
const topVerse = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelector('[data-reader]')!;
    const view = el.getBoundingClientRect();
    for (const v of Array.from(el.querySelectorAll<HTMLElement>('[data-verse]'))) {
      const lines = Array.from(v.getClientRects()).filter((r) => r.bottom > view.top + 1 && r.right > view.left + 1 && r.left < view.right - 1);
      if (lines.length > 0) return `${v.dataset.verse} at ${Math.round(lines[0].top - view.top)}`;
    }
    return null;
  });

/** Every control and the text's box on screen, by name, and which of them meet the foot's own controls. */
const meetings = (page: Page) =>
  page.evaluate(() => {
    const seen = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[data-reader-controls]');
    };
    const name = (el: Element) => el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '';
    const foot = Array.from(document.querySelectorAll('[data-foot-nav] button, [data-place-line], [data-dock-door]'));
    const others = [document.querySelector('[data-reader]')!, ...Array.from(document.querySelectorAll('button, a, [role="button"]')).filter((el) => !el.closest('[data-reader]') && seen(el))];
    const found: string[] = [];
    for (const a of foot)
      for (const b of others) {
        if (a === b) continue;
        const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        if (p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5) found.push(`${name(a)} meets ${b.matches('[data-reader]') ? 'the text' : name(b)}`);
      }
    return found;
  });

for (const width of [390, 360]) {
  for (const mode of ['scroll', 'pages'] as const) {
    for (const immersive of [false, true]) {
      test(`the arrows are 48 x 44 and overlap nothing: ${width} px, ${mode === 'pages' ? 'Turn pages' : 'Scroll'}, ${immersive ? 'Immersive' : 'bars shown'}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await openAt(page, 'b=1th&c=5', '1 Thessalonians 5', { readingMode: mode, immersiveReader: immersive ? 'on' : 'off' });
        if (immersive) {
          if (mode === 'scroll') await scrollTo(page, 400);
          else await page.touchscreen.tap(width * 0.85, 400);
          await page.clock.runFor(2000);
          await expect(page.locator('header').first()).toBeHidden();
          await untilStill(page, ['[data-reader]', '.place-box']);
        }
        for (const arrow of [back(page), forward(page)]) {
          await expect(arrow).toBeVisible();
          const b = (await arrow.boundingBox())!;
          expect(b.width).toBeGreaterThanOrEqual(48);
          expect(b.height).toBeGreaterThanOrEqual(44);
          expect(b.y + b.height).toBeLessThanOrEqual(844);
        }
        expect(await meetings(page)).toEqual([]);
        // the row is 44 px, and its line is one row that is all inside its own box, the book by a short name where the long one has no room
        const row = await line(page).evaluate((el) => {
          const words = el.querySelector('span')!.getBoundingClientRect();
          const own = el.getBoundingClientRect();
          return { height: own.height, words: words.height, inside: words.left >= own.left - 0.5 && words.right <= own.right + 0.5 };
        });
        expect(row.height).toBeCloseTo(44, 0);
        expect(row.words).toBeLessThanOrEqual(17);
        expect(row.inside).toBe(true);
        await expect(line(page)).toHaveText(mode === 'scroll' ? /^1 Thessalonians 5 · \d+%$/ : width === 360 ? /^1 Thess 5 · Page \d of \d$/ : /^1 Thessalonians 5 · Page \d of \d$/);
        if (width === 360 && mode === 'pages' && !immersive) await shot(page, 'history-foot-360');
      });
    }
  }
}

test('John 1, a cross-reference, Back to the verse he left at the scroll he left, Forward to the reference; no stop is added, and in Immersive too', async ({ page }) => {
  await openAt(page, 'b=jhn&c=1&view=english&weave=off', 'John 1', { crossRefs: 'on', immersiveReader: 'on' });
  await expect(back(page)).toHaveAttribute('aria-label', 'Back, nowhere to go');
  await expect(forward(page)).toHaveAttribute('aria-disabled', 'true');
  const still = await back(page).boundingBox();

  const letter = page.locator('[data-reader] [data-verse="10"] [data-xref]').first();
  await letter.scrollIntoViewIfNeeded();
  await scrollTo(page, (await scrollTop(page)) + 200);
  await letter.click();
  const sheet = page.locator('[data-xref-sheet]');
  await expect(sheet).toBeVisible();
  await page.clock.runFor(1000);
  const left = await scrollTop(page);
  const hebrews113 = sheet.locator('a[data-xref-chip]').filter({ hasText: /Heb\s11:3$/ });
  const groups = sheet.locator('button[aria-expanded]');
  for (let n = 0; n < (await groups.count()) && (await hebrews113.count()) === 0; n++) if ((await groups.nth(n).getAttribute('aria-expanded')) === 'false') await groups.nth(n).click();
  await hebrews113.first().click();
  await page.locator('[data-reference-card]').getByRole('button', { name: 'Open', exact: true }).click();
  await on(page, 'heb', 11);
  await page.clock.runFor(1000);
  await expect.poll(async () => (await stops(page)).length).toBe(2);

  // pressing the arrow shows where it goes; the row has not moved
  await expect(back(page)).toHaveAttribute('aria-label', 'Back to John 1:10');
  expect(await back(page).boundingBox()).toEqual(still);
  const at = (await back(page).boundingBox())!;
  await page.mouse.move(at.x + 24, at.y + 22);
  await page.mouse.down();
  expect(await back(page).evaluate((el) => getComputedStyle(el, '::after').content)).toBe('"‹ John 1:10"');
  await shot(page, 'history-foot-pressed');
  await page.mouse.up();

  await on(page, 'jhn', 1);
  await expect(landed(page)).toHaveAttribute('data-verse', '10');
  // the list he left open is open again, as the chip's step does; the text stands where it stood
  await expect(sheet).toBeVisible();
  await expect.poll(async () => Math.abs((await scrollTop(page)) - left)).toBeLessThanOrEqual(2);
  await page.clock.runFor(3000);
  await expect(landed(page)).toHaveCount(0);
  expect(Math.abs((await scrollTop(page)) - left)).toBeLessThanOrEqual(2);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await page.clock.runFor(1000);

  await expect(forward(page)).toHaveAttribute('aria-label', 'Forward to Hebrews 11:3');
  await forward(page).click();
  await on(page, 'heb', 11);
  await expect(landed(page)).toHaveAttribute('data-verse', '3');
  await expect(back(page)).toHaveAttribute('aria-label', 'Back to John 1:10');
  await page.clock.runFor(3000);

  // Immersive: the bars away, the same two taps
  await scrollTo(page, (await scrollTop(page)) + 400);
  await expect(page.locator('header').first()).toBeHidden();
  const hebrews = await topVerse(page);
  await shot(page, 'history-foot-immersive');
  await back(page).tap();
  await on(page, 'jhn', 1);
  await expect(landed(page)).toHaveAttribute('data-verse', '10');
  await page.clock.runFor(1000);
  await forward(page).tap();
  await on(page, 'heb', 11);
  await expect(landed(page)).toHaveCount(1);
  await page.clock.runFor(1500);
  await expect.poll(() => topVerse(page)).toBe(hebrews);
  expect(await stops(page)).toHaveLength(2);
});

test('Forward still works after a sheet is opened and closed, and the arrows work by the keyboard', async ({ page }) => {
  await openAt(page, 'b=gen&c=1', 'Genesis 1');
  const left = await scrollTo(page, 900);
  await pick(page, 'John', 1);
  await back(page).focus();
  await page.keyboard.press('Enter');
  await expect(title(page, 'Genesis 1')).toBeVisible();
  await expect.poll(async () => Math.abs((await scrollTop(page)) - left)).toBeLessThanOrEqual(2);
  await page.clock.runFor(2500);

  await page.getByRole('heading', { level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await expect(picker).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  await page.clock.runFor(1000);

  await shot(page, 'history-foot');
  await forward(page).focus();
  await page.keyboard.press('Enter');
  await expect(title(page, 'John 1')).toBeVisible();
  await expect(forward(page)).toHaveAttribute('aria-label', 'Forward, nowhere to go');
  expect(await stops(page)).toHaveLength(2);
});

test('with Turn pages a tap on an arrow never turns the page, and Back shows the page he left', async ({ page }) => {
  await openAt(page, 'b=gen&c=1', 'Genesis 1', { readingMode: 'pages' });
  // both arrows dim: tapped all over, the page stays
  for (const arrow of [back(page), forward(page)]) {
    const b = (await arrow.boundingBox())!;
    for (const [x, y] of [[2, 2], [24, 22], [46, 42]]) {
      await page.touchscreen.tap(b.x + x, b.y + y);
      await page.clock.runFor(700);
    }
  }
  await expect(line(page)).toHaveText(/Page 1 of/);
  for (const n of [2, 3]) {
    await page.touchscreen.tap(390 * 0.85, 400);
    await page.clock.runFor(1000);
    await expect(line(page)).toHaveText(new RegExp(`Page ${n} of`));
  }
  const was = await topVerse(page);
  await pick(page, 'John', 1);
  await expect(line(page)).toHaveText(/^John 1 · Page 1 of/);
  await back(page).tap();
  await expect(title(page, 'Genesis 1')).toBeVisible();
  await expect(line(page)).toHaveText(/^Genesis 1 · Page 3 of/);
  await expect(landed(page)).toHaveCount(1);
  expect(await topVerse(page)).toBe(was);
  await page.clock.runFor(1000);
  await forward(page).tap();
  await expect(line(page)).toHaveText(/^John 1 · Page 1 of/);
});

test('the glow stands still when the phone asks for less motion, and then goes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openAt(page, 'b=gen&c=1', 'Genesis 1');
  await pick(page, 'John', 1);
  await back(page).tap();
  await expect(landed(page)).toHaveCount(1);
  const look = await landed(page).evaluate((el) => ({ moves: getComputedStyle(el).animationName, wash: getComputedStyle(el).backgroundColor }));
  expect(look.moves).toBe('none');
  expect(look.wash).not.toBe('rgba(0, 0, 0, 0)');
  await page.clock.runFor(2500);
  await expect(landed(page)).toHaveCount(0);
});

test('an arrow that shows a place goes to it after an hour away, and after the app is closed and opened the next day', async ({ page, context }) => {
  await openAt(page, 'b=gen&c=1', 'Genesis 1');
  const left = await scrollTo(page, 900);
  const was = await topVerse(page);
  await pick(page, 'John', 1);
  await pick(page, 'Romans', 5);
  await page.clock.runFor(31_000);

  await page.clock.fastForward('01:00:00');
  await expect(back(page)).toHaveAttribute('aria-label', 'Back to John 1');
  await back(page).tap();
  await expect(title(page, 'John 1')).toBeVisible();
  await page.clock.runFor(1000);
  await expect(forward(page)).toHaveAttribute('aria-label', 'Forward to Romans 5');
  await forward(page).tap();
  await expect(title(page, 'Romans 5')).toBeVisible();
  await page.clock.runFor(31_000);
  expect(await stops(page)).toHaveLength(3);

  const tomorrow = (await page.evaluate(() => Date.now())) + 26 * 3_600_000;
  await page.close();
  const next = await context.newPage();
  await next.setViewportSize({ width: 390, height: 844 });
  await next.clock.install({ time: tomorrow });
  await openUnlocked(next);
  await next.goto('/');
  await expect(title(next, 'Romans 5')).toBeVisible();
  for (const [way, name] of [
    [back, 'John 1'],
    [back, 'Genesis 1'],
    [forward, 'John 1'],
    [forward, 'Romans 5'],
    [back, 'John 1'],
    [back, 'Genesis 1'],
  ] as const) {
    await expect(way(next)).toHaveAttribute('aria-label', `${way === back ? 'Back' : 'Forward'} to ${name}`);
    await way(next).tap();
    await expect(title(next, name)).toBeVisible();
    await expect(landed(next)).toHaveCount(1);
    await next.clock.runFor(2500);
  }
  await expect(back(next)).toHaveAttribute('aria-label', 'Back, nowhere to go');
  expect(await topVerse(next)).toBe(was);
  expect(Math.abs((await scrollTop(next)) - left)).toBeLessThanOrEqual(2);
  expect(await stops(next)).toHaveLength(3);
});
