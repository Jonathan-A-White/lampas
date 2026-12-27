import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTutor } from './open-tutor';
import { drag, swipe } from '../support/gesture';
import { pauseNow } from '../support/hold';
import { afterLastVerse } from './reader-foot';
import { afterFrames, untilStill } from '../support/settled';
import { shot } from './shot';
import { openUnlocked } from './unlocked';
import { openSettings, settingsHeading } from './openSettings';

// Settings > Reading, Turn pages (mw-5r3p30.299): the chapter is laid out in pages the size of the reading box; a tap on the right third of the
// text or a swipe to the left turns forward a page, a tap on the left third or a swipe to the right turns back; past the last page the next chapter
// opens on its first page, and back past the first page the previous chapter opens on its LAST page (mw-5r3p30.620), never a blank page; the place line
// under the text says the page. With Scroll nothing changes. A phone-width layout claim: 390x844, with touch.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

// swipe (tests/support/gesture.ts) times the drag on the page's clock, so it is installed before the page opens.
test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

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

/** How Mark 12 is opened: more settings to keep (the text size, the layout) and more of the address (the view, the weave). */
interface Opening {
  settings?: Record<string, string>;
  address?: string;
  /** the chapter of Mark to open (12 unless given) */
  chapter?: number;
}

async function openMark12(page: Page, mode: 'scroll' | 'pages', opening: Opening = {}) {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await reopenAs(page, mode, opening);
}

/** Saves the Reading setting and opens Mark 12 afresh with it; with Turn pages, waits until the pages are cut for good (the chips and fonts come late). */
async function reopenAs(page: Page, mode: 'scroll' | 'pages', { settings = {}, address = '', chapter = 12 }: Opening = {}) {
  await keep(page, { ...settings, readingMode: mode });
  await page.goto(`/#/?b=mrk&c=${chapter}${address}`);
  await page.reload();
  await expect(page.getByRole('heading', { name: `Mark ${chapter}`, level: 1 })).toBeVisible();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-paging', mode);
  await expect(page.locator('[data-verse="1"]')).toBeVisible();
  if (mode === 'scroll') return;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  let last = '';
  await expect
    .poll(async () => {
      const now = (await place(page).textContent()) ?? '';
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [500] })
    .toBe(true);
}

const place = (page: Page) => page.locator('[data-place-line]');
/** The page the place line says, and of how many. */
const pageOf = async (page: Page): Promise<{ at: number; of: number }> => {
  const text = (await place(page).textContent()) ?? '';
  const match = text.match(/^Mark \d+ · Page (\d+) of (\d+)$/);
  if (!match) throw new Error(`the place line reads "${text}"`);
  return { at: Number(match[1]), of: Number(match[2]) };
};
const at = async (page: Page) => (await placeOf(page)).at;

/** The box of the reading text, on screen. */
const box = (page: Page) =>
  page.evaluate(() => {
    const r = (document.querySelector('[data-reader]') as HTMLElement).getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width };
  });

/** The numbers of the verses that begin inside the reading box as it stands. */
const versesInView = (page: Page) =>
  page.evaluate(() => {
    const b = (document.querySelector('[data-reader]') as HTMLElement).getBoundingClientRect();
    return Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse]'))
      .filter((v) => {
        const r = v.getClientRects()[0];
        return r && r.left >= b.left - 1 && r.right <= b.right + 1;
      })
      .map((v) => Number(v.dataset.verse));
  });

/** A tap with one finger at a share of the reading box's width, on text (a verse number or other button there keeps its own tap), as near halfway down as
 * there is some. */
async function tapAt(page: Page, share: number) {
  const b = await box(page);
  const x = b.left + b.width * share;
  const y = await page.evaluate(({ x, top, bottom }) => {
    const middle = (top + bottom) / 2;
    // on a chapter's last page the foot holds the tip's Got it and the chapter buttons: Chrome snaps a tap near a button to it (mw-5r3p30.706), so a point
    // whose neighbours 20 px up and down are text or blank is preferred, and the plainer rule (not on a button) is the fallback
    const plain = (y: number) => {
      const hit = document.elementFromPoint(x, y);
      return hit?.closest('[data-reader]') && !hit.closest('button, a');
    };
    for (const clear of [true, false]) {
      for (let d = 0; d < (bottom - top) / 2; d += 6) {
        for (const y of [middle + d, middle - d]) {
          if (plain(y) && (!clear || (plain(y - 20) && plain(y + 20)))) return y;
        }
      }
    }
    return middle;
  }, { x, top: b.top, bottom: b.bottom });
  await page.touchscreen.tap(x, y);
}

/** A finger drag across the text, as touch input to the browser (pointer events of type touch), on the page's clock (tests/support/gesture.ts). The finger
 * comes to rest before it lifts: a swipe lifted at speed starts a fling, and Chrome swallows the next tap, the one that stops it. */
async function swipeText(page: Page, direction: 'left' | 'right') {
  const b = await box(page);
  const y = (b.top + b.bottom) / 2;
  const from = direction === 'left' ? b.left + b.width * 0.8 : b.left + b.width * 0.2;
  const to = direction === 'left' ? b.left + b.width * 0.2 : b.left + b.width * 0.8;
  await swipe(page, [from, y], [to, y + 8], { with: 'touch', steps: 4, restMs: 80 });
}

test('a tap on the right third and a swipe left turn forward; the left third and a swipe right turn back', async ({ page }) => {
  await openMark12(page, 'pages');
  await expect(place(page)).toBeVisible();
  const first = await pageOf(page);
  expect(first.at).toBe(1);
  expect(first.of).toBeGreaterThanOrEqual(4);
  expect(await versesInView(page)).toContain(1);

  await tapAt(page, 0.85);
  await expect.poll(() => at(page)).toBe(2);
  const second = await versesInView(page);
  expect(second).not.toContain(1);
  expect(second.length).toBeGreaterThan(0);
  await expect(page.getByTestId('sheet-backdrop')).toHaveCount(0);

  await swipeText(page, 'left');
  await expect.poll(() => at(page)).toBe(3);
  expect(Math.min(...(await versesInView(page)))).toBeGreaterThan(Math.min(...second));

  await tapAt(page, 0.15);
  await expect.poll(() => at(page)).toBe(2);
  expect(await versesInView(page)).toEqual(second);

  await swipeText(page, 'right');
  await expect.poll(() => at(page)).toBe(1);
  expect(await versesInView(page)).toContain(1);
  await expect(page.getByTestId('sheet-backdrop')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Mark 12', level: 1 })).toBeVisible();
});

// mw-5r3p30.621 (his 2026-10-19 words: "if you pull back the page a little bit it comes a little ... if you go quickly it goes quickly"): the page follows the
// finger and turns like a page of a book. Each turn puts up one layer over the text, [data-page-turn]: 'curl' (WebGL) or, with no WebGL, 'slide'. The
// page he lands on is the place line's at once; the layer only draws the motion, and goes when it ends.

/** Takes WebGL away from the page, as a phone without it: every canvas refuses a webgl context. */
async function noWebGL(page: Page) {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, options?: unknown) {
      return /webgl/i.test(kind) ? null : real.call(this, kind, options);
    } as typeof real;
  });
}

/** Keeps every page-turn layer the page puts up from now on, by its kind. */
async function watchTurns(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { turnsSeen: string[] }).turnsSeen = seen;
    new MutationObserver((records) => {
      for (const r of records) for (const n of Array.from(r.addedNodes)) if (n instanceof HTMLElement && n.dataset.pageTurn) seen.push(n.dataset.pageTurn);
    }).observe(document.body, { childList: true, subtree: true });
  });
}
const turnsSeen = (page: Page) => page.evaluate(() => [...(window as unknown as { turnsSeen: string[] }).turnsSeen]);
const turning = (page: Page) => page.locator('[data-page-turn]');

/** With the page's clock paused, runs it a frame at a time until the turn's layer is gone, and gives how long that took on the page's clock. */
async function turnLasts(page: Page): Promise<number> {
  let ms = 0;
  try {
    while ((await turning(page).count()) > 0) {
      if (ms > 4000) throw new Error('the turn never ended');
      await page.clock.runFor(16);
      ms += 16;
    }
  } finally {
    await page.clock.resume();
  }
  return ms;
}

/** A finger dragged across the text from one share of the box's width to another, at the middle of its height, in `ms` of the page's clock. */
async function dragText(page: Page, from: number, to: number, ms: number, options: { keepPaused?: boolean; whileDown?: () => Promise<void> } = {}) {
  const b = await box(page);
  const y = (b.top + b.bottom) / 2;
  await drag(page, [b.left + b.width * from, y], [b.left + b.width * to, y + 4], { ms, steps: 6, ...options });
}

/** Waits until no turn is drawn, the page `on`. */
async function restsOn(page: Page, on: number) {
  await expect(turning(page)).toHaveCount(0);
  expect(await at(page)).toBe(on);
}

for (const look of [
  { name: 'a page curl', kind: 'curl', webgl: true },
  { name: 'the plain slide with no WebGL', kind: 'slide', webgl: false },
]) {
  test(`the page follows the finger: a short slow drag springs back, past half it turns, a quick flick turns, and a faster flick turns faster (${look.name})`, async ({ page }) => {
    if (!look.webgl) await noWebGL(page);
    await openMark12(page, 'pages');
    await watchTurns(page);

    // a slow drag a third of the way: the page lifts with the finger and springs back when it lets go
    await dragText(page, 0.8, 0.45, 600, {
      whileDown: async () => {
        await expect(turning(page)).toHaveAttribute('data-page-turn', look.kind);
        expect(await at(page)).toBe(1);
      },
    });
    await restsOn(page, 1);
    expect(await versesInView(page)).toContain(1);

    // a slow drag past half turns, and the turn is drawn
    await dragText(page, 0.85, 0.25, 700, { keepPaused: true });
    await expect.poll(() => at(page)).toBe(2);
    const slow = await turnLasts(page);
    await restsOn(page, 2);
    expect(await versesInView(page)).not.toContain(1);

    // the same drag as a quick flick turns too, and faster
    await tapAt(page, 0.15);
    await restsOn(page, 1);
    await dragText(page, 0.85, 0.25, 80, { keepPaused: true });
    await expect.poll(() => at(page)).toBe(2);
    const fast = await turnLasts(page);
    expect(fast, `the quick flick's turn took ${fast} ms, the slow drag's ${slow} ms`).toBeLessThan(slow);
    expect(fast).toBeGreaterThan(0);

    // a quick flick of a fifth of the page turns it, forward and back
    await dragText(page, 0.6, 0.4, 60);
    await restsOn(page, 3);
    await dragText(page, 0.4, 0.6, 60);
    await restsOn(page, 2);
    // and a short slow drag back springs back
    await dragText(page, 0.3, 0.6, 600);
    await restsOn(page, 2);
    expect(new Set(await turnsSeen(page))).toEqual(new Set([look.kind]));
    await shot(page, `turn-pages-drag-${look.kind}`);
  });

  test(`with Reduce motion a turn is instant, by a tap, a swipe and a drag (${look.name})`, async ({ page }) => {
    if (!look.webgl) await noWebGL(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openMark12(page, 'pages');
    await watchTurns(page);
    await pauseNow(page);
    await tapAt(page, 0.85);
    await expect.poll(() => at(page)).toBe(2);
    await page.clock.resume();
    await swipeText(page, 'left');
    await expect.poll(() => at(page)).toBe(3);
    await dragText(page, 0.85, 0.25, 700);
    await expect.poll(() => at(page)).toBe(4);
    await dragText(page, 0.6, 0.4, 60);
    await expect.poll(() => at(page)).toBe(5);
    await dragText(page, 0.8, 0.45, 600);
    await restsOn(page, 5); // the short drag springs back: its layer goes and the page is still 5
    await tapAt(page, 0.15);
    await expect.poll(() => at(page)).toBe(4);
    expect(await turnsSeen(page)).toEqual([]);
    await expect(turning(page)).toHaveCount(0);
  });
}

// Every way a page turns draws the one turn: a tap on a third, a swipe, a drag, the Next and Previous page buttons, and the turn into the next chapter
// or back into the previous one. Twenty-six turns, each followed by a settled() wait (about 1.3 s on a quiet host), so it runs 35 s alone and outran the 60 s
// budget in the nightly whole suite (mw-5r3p30.758): it has the long walks' budget.
test('every way a page turns, and the turn across a chapter, draws the same page curl', async ({ page }) => {
  test.setTimeout(240_000);
  await openMark12(page, 'pages');
  await watchTurns(page);
  let turns = 0;
  const drawn = async (to: { title?: string; at: number | 'last' }) => {
    turns += 1;
    await expect.poll(async () => (await turnsSeen(page)).length).toBe(turns);
    expect(new Set(await turnsSeen(page))).toEqual(new Set(['curl']));
    await expect(turning(page)).toHaveCount(0);
    await expectOn(page, to.title ?? 'Mark 12', to.at);
  };
  await tapAt(page, 0.85);
  await drawn({ at: 2 });
  await swipeText(page, 'left');
  await drawn({ at: 3 });
  await dragText(page, 0.85, 0.25, 300);
  await drawn({ at: 4 });
  const controls = page.getByRole('group', { name: 'Reading controls' });
  await controls.getByRole('button', { name: 'Previous page', exact: true }).evaluate((b) => (b as HTMLButtonElement).click());
  await drawn({ at: 3 });
  await controls.getByRole('button', { name: 'Next page', exact: true }).evaluate((b) => (b as HTMLButtonElement).click());
  await drawn({ at: 4 });
  await tapAt(page, 0.15);
  await drawn({ at: 3 });

  // on to the last page by taps, each drawn
  const { of } = await placeOf(page);
  for (let n = 4; n <= of; n++) {
    await tapAt(page, 0.85);
    await drawn({ at: n });
  }
  await tapAt(page, 0.85);
  await drawn({ title: 'Mark 13', at: 1 });
  await swipeText(page, 'right');
  await drawn({ title: 'Mark 12', at: 'last' });
  await dragText(page, 0.85, 0.25, 300);
  await drawn({ title: 'Mark 13', at: 1 });
  await dragText(page, 0.15, 0.75, 300);
  await drawn({ title: 'Mark 12', at: 'last' });
});

/** The place line as a whole: the chapter it names, the page and how many there are. */
const placeOf = async (page: Page): Promise<{ title: string; at: number; of: number }> => {
  const text = (await place(page).textContent()) ?? '';
  const match = text.match(/^(.+) · Page (\d+) of (\d+)$/);
  if (!match) throw new Error(`the place line reads "${text}"`);
  return { title: match[1], at: Number(match[2]), of: Number(match[3]) };
};

/** Waits until the pages of the chapter shown are cut for good (the place line stops changing: the chips and fonts come late). */
async function settled(page: Page) {
  await expect(page.locator('[data-verse="1"]')).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  let last = '';
  await expect
    .poll(async () => {
      const now = (await place(page).textContent()) ?? '';
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [300] })
    .toBe(true);
}

/** Opens a chapter in Turn pages by its address, with its pages cut. */
async function openChapter(page: Page, hash: string, title: string) {
  await page.goto(hash);
  await page.reload();
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-paging', 'pages');
  await settled(page);
}

/** Opens a chapter by a link that names `verse` (`#/?ref=John.5.25`), with its pages cut and the page that verse is on shown. The link is met once, by the page that loads it: the
 * LinkOpener files the request on the bus (in memory) and rewrites the address to the plain chapter, so openChapter's goto then reload loses it whenever the opener finishes before the
 * reload starts (a loaded host: the chapter opened on page 1). This loads the link as a document of its own, with no reload. The jump is not done when the chapter is drawn either: the
 * Reader meets the request once the settings are read and the verse is in the box, and says so on the box (data-brought-verse, src/reader/useBringVerse.ts), so wait on that sign, then on
 * the pages being cut for good. */
async function openLinkedVerse(page: Page, hash: string, title: string, verse: number) {
  await page.goto('about:blank'); // a hash change inside the page already open is not a load
  await page.goto(hash);
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-paging', 'pages');
  await expect(page.locator('[data-reader]'), `the Reader has brought verse ${verse} to its page`).toHaveAttribute('data-brought-verse', String(verse));
  await settled(page);
}

/** Turns forward by a tap on the right third to the last page of the chapter shown. */
async function toLastPage(page: Page) {
  const { of } = await placeOf(page);
  for (let n = 2; n <= of; n++) {
    await tapAt(page, 0.85);
    await expect.poll(() => at(page)).toBe(n);
  }
  return of;
}

/** The chapter shown is `title`, on page `on` (the last when `on` is 'last') of its pages. */
async function expectOn(page: Page, title: string, on: number | 'last') {
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
  await settled(page);
  const now = await placeOf(page);
  expect(now.title).toBe(title);
  expect(now.at, `${title}: page ${now.at} of ${now.of}`).toBe(on === 'last' ? now.of : on);
}

// mw-5r3p30.620 (his 2026-10-19 words: "you should be able to turn past the chapter ... to the previous chapter also ... but be careful that you don't
// have just random like blank pages"): past the last page the next chapter opens on its first page, back past the first page the previous chapter opens
// on its last, by a swipe, by a tap on an outer third and by the Previous page and Next page buttons.
test('past the last page a swipe or a tap opens the next chapter on its first page; past the first, the previous chapter on its last', async ({ page }) => {
  await openMark12(page, 'pages');
  await expect(place(page)).toBeVisible();
  await toLastPage(page);
  // the end of the chapter is on the last page
  await expect(page.getByRole('button', { name: /Mark 13/ })).toBeInViewport();

  await swipeText(page, 'left');
  await expectOn(page, 'Mark 13', 1);
  // back on the first page, a swipe right opens Mark 12 on its LAST page
  await swipeText(page, 'right');
  await expectOn(page, 'Mark 12', 'last');
  await expect(page.locator('[data-swipe-note]')).toHaveCount(0);
  await shot(page, 'turn-pages-last');

  // the same by a tap on the third, both ways
  await tapAt(page, 0.85);
  await expectOn(page, 'Mark 13', 1);
  await tapAt(page, 0.15);
  await expectOn(page, 'Mark 12', 'last');
  // and from the middle of Mark 13 a swipe back is one page, not a chapter
  await tapAt(page, 0.85);
  await expectOn(page, 'Mark 13', 1);
  await tapAt(page, 0.85);
  await expect.poll(() => at(page)).toBe(2);
  await swipeText(page, 'right');
  await expect.poll(() => at(page)).toBe(1);
  await expect(page.getByRole('heading', { name: 'Mark 13', level: 1 })).toBeVisible();
});

test('past the last page, Next page opens the next chapter, and Previous page on the first opens the last page of the one before', async ({ page }) => {
  await openMark12(page, 'pages');
  await toLastPage(page);
  const controls = page.getByRole('group', { name: 'Reading controls' });
  await controls.getByRole('button', { name: 'Next page', exact: true }).evaluate((b) => (b as HTMLButtonElement).click());
  await expectOn(page, 'Mark 13', 1);
  await expect(controls.getByRole('button', { name: 'Previous page', exact: true })).not.toHaveAttribute('aria-disabled', 'true');
  await controls.getByRole('button', { name: 'Previous page', exact: true }).evaluate((b) => (b as HTMLButtonElement).click());
  await expectOn(page, 'Mark 12', 'last');
});

// The first chapter of the Bible has nothing before it and the last nothing after: there the edge of the pages is the end, and no page is blank.
test('on Genesis 1 page 1 turns no further back, and on Revelation 22 the last page turns no further on', async ({ page }) => {
  await openMark12(page, 'pages');
  await openChapter(page, '/#/?b=gen&c=1', 'Genesis 1');
  expect(await placeOf(page)).toMatchObject({ title: 'Genesis 1', at: 1 });
  await tapAt(page, 0.15);
  await swipeText(page, 'right');
  await restsOn(page, 1);
  await expectOn(page, 'Genesis 1', 1);
  await expect(page.locator('[data-swipe-note]')).toHaveCount(0);
  await expect(page.locator('[data-verse="1"]')).toBeVisible();
  const controls = page.getByRole('group', { name: 'Reading controls' });
  await expect(controls.getByRole('button', { name: 'Previous page', exact: true })).toHaveAttribute('aria-disabled', 'true');

  await openChapter(page, '/#/?b=rev&c=22', 'Revelation 22');
  const of = await toLastPage(page);
  await tapAt(page, 0.85);
  await swipeText(page, 'left');
  await restsOn(page, of);
  // the place line goes by the book's short name when the long one does not fit its room (src/PlaceLine.tsx): which of the two is not what is tested here
  expect(await placeOf(page)).toEqual({ title: expect.stringMatching(/^(Revelation|Rev) 22$/), at: of, of });
  await expect(page.locator('[data-swipe-note]')).toHaveCount(0);
  await expect(controls.getByRole('button', { name: 'Next page', exact: true })).toHaveAttribute('aria-disabled', 'true');
});

/** The settings key of Section headings (On | Off). */
const HEADINGS_KEY = 'sectionHeadings';

/** True when the page shown holds at least one line of a verse: some part of a verse stands wholly inside the reading box. */
const holdsAVerse = (page: Page) =>
  page.evaluate(() => {
    const b = (document.querySelector('[data-reader]') as HTMLElement).getBoundingClientRect();
    return Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse]')).some((v) =>
      Array.from(v.getClientRects()).some((r) => r.width > 0 && r.height > 0 && r.left >= b.left - 1 && r.right <= b.right + 1 && r.top < b.bottom && r.bottom > b.top),
    );
  });

// mw-5r3p30.620: no page of a chapter is blank (every page holds a verse line), walking forward across chapters and back, at the smallest, the default and
// the largest text size. Philippians (four chapters) and 3 John and Jude (one each) are short books whose chapters end near a page's foot in some size.
for (const size of [
  { name: 'Small', id: 'small', headings: 'on' },
  { name: 'Normal', id: 'normal', headings: 'on' },
  { name: 'Largest', id: 'largest', headings: 'on' },
  { name: 'Normal', id: 'normal', headings: 'off' },
  { name: 'Largest', id: 'largest', headings: 'off' },
]) {
  test(`no page is blank walking Philippians, 3 John and Jude forward and back at ${size.name} text, headings ${size.headings}`, async ({ page }) => {
    test.setTimeout(240_000);
    await openMark12(page, 'pages', { settings: { textSize: size.id, [HEADINGS_KEY]: size.headings } });

    /** Walks forward from page 1 of `from` by taps on the right third until `until` opens, checking every page on the way; gives the pages seen by chapter. */
    async function walk(from: string, hash: string, until: string, chapters: Record<string, number>) {
      await openChapter(page, hash, from);
      for (let guard = 0; guard < 80; guard++) {
        const now = await placeOf(page);
        if (now.title === until) return;
        expect(await holdsAVerse(page), `${now.title}, page ${now.at} of ${now.of} (${size.name}, headings ${size.headings}) holds a verse line`).toBe(true);
        chapters[now.title] = Math.max(chapters[now.title] ?? 0, now.of);
        await tapAt(page, 0.85);
        await expect.poll(async () => { const p = await placeOf(page); return p.title !== now.title || p.at !== now.at; }).toBe(true);
        await settled(page);
      }
      throw new Error(`${until} never opened`);
    }

    const seen: Record<string, number> = {};
    await walk('Philippians 1', '/#/?b=php&c=1', 'Colossians 1', seen);
    expect(Object.keys(seen)).toEqual(['Philippians 1', 'Philippians 2', 'Philippians 3', 'Philippians 4']);
    await walk('3 John 1', '/#/?b=3jn&c=1', 'Revelation 1', seen);
    expect(Object.keys(seen)).toEqual(expect.arrayContaining(['3 John 1', 'Jude 1']));

    // and back: Revelation 1 on page 1, back through Jude 1 and 3 John 1 to 2 John 1, each page on its way holding a verse line
    await openChapter(page, '/#/?b=rev&c=1', 'Revelation 1');
    await tapAt(page, 0.15);
    await expectOn(page, 'Jude 1', 'last');
    for (const title of ['Jude 1', '3 John 1']) {
      for (let guard = 0; guard < 80; guard++) {
        const now = await placeOf(page);
        if (now.title !== title) break;
        expect(await holdsAVerse(page), `${now.title}, page ${now.at} of ${now.of} (${size.name}, headings ${size.headings}, walking back) holds a verse line`).toBe(true);
        await tapAt(page, 0.15);
        await expect.poll(async () => { const p = await placeOf(page); return p.title !== now.title || p.at !== now.at; }).toBe(true);
        await settled(page);
      }
    }
    await expectOn(page, '2 John 1', 'last');
    expect(await holdsAVerse(page)).toBe(true);
  });
}

test('the last page of a chapter in Turn pages ends with the chapter links: no About, no build version', async ({ page }) => {
  await openMark12(page, 'pages');
  const { of } = await pageOf(page);
  for (let n = 2; n <= of; n++) {
    await tapAt(page, 0.85);
    await expect.poll(() => at(page)).toBe(n);
  }
  await expect(page.getByRole('navigation', { name: 'Chapters', exact: true })).toBeInViewport();
  // no Maps door stands before the chapter buttons any more (mw-5r3p30.1028)
  expect(await afterLastVerse(page)).toEqual(['nav:Chapters']);
  await expect(page.locator('[data-reader]').getByRole('button', { name: 'About', exact: true })).toHaveCount(0);
  await expect(page.getByTestId('build-version')).toHaveCount(0);
});

test('the place line says the page, under the text; the type is the size it is with Scroll and nothing scrolls', async ({ page }) => {
  await openMark12(page, 'scroll');
  const scrollSize = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-reader] [data-verse]') as HTMLElement).fontSize));

  await reopenAs(page, 'pages');
  await expect(place(page)).toHaveText(/^Mark 12 · Page 1 of \d+$/);
  await tapAt(page, 0.85);
  await expect(place(page)).toHaveText(/^Mark 12 · Page 2 of \d+$/);

  const look = await page.evaluate(() => {
    const reader = document.querySelector('[data-reader]') as HTMLElement;
    const line = document.querySelector('[data-place-line]') as HTMLElement;
    return {
      size: parseFloat(getComputedStyle(reader.querySelector('[data-verse]') as HTMLElement).fontSize),
      scrollsDown: reader.scrollHeight > reader.clientHeight + 1,
      lineTop: line.getBoundingClientRect().top,
      boxBottom: reader.getBoundingClientRect().bottom,
      lineBottom: line.getBoundingClientRect().bottom,
      windowHeight: window.innerHeight,
    };
  });
  expect(look.size).toBe(scrollSize);
  expect(look.scrollsDown).toBe(false);
  expect(look.lineTop).toBeGreaterThanOrEqual(look.boxBottom - 0.5);
  expect(look.lineBottom).toBeLessThanOrEqual(look.windowHeight + 0.5);
  await shot(page, 'turn-pages');
});

test('with Turn pages a tap in the middle third opens the word, and a verse number in the left third opens its verse', async ({ page }) => {
  await openMark12(page, 'pages');
  const b = await box(page);
  // a word of verse 1 that stands wholly in the middle third
  const middle = await page.evaluate(({ from, to }) => {
    for (const w of Array.from(document.querySelectorAll<HTMLElement>('[data-verse="1"] [data-text] [role="button"]'))) {
      const r = w.getClientRects()[0];
      if (r && r.left > from && r.right < to) return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
    }
    return null;
  }, { from: b.left + b.width / 3, to: b.left + (b.width * 2) / 3 });
  if (!middle) throw new Error('no word in the middle third');
  await page.touchscreen.tap(middle.x, middle.y);
  await expect(page.getByTestId('sheet-backdrop')).toBeVisible();
  expect(await at(page)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('sheet-backdrop')).toHaveCount(0);

  const number = page.locator('[data-verse="2"] [data-verse-number]');
  const numberBox = await number.boundingBox();
  if (!numberBox) throw new Error('no verse number');
  expect(numberBox.x).toBeLessThan(b.left + b.width / 3);
  // mw-fnvjof.17.59: the number is the one door to the Verse view, so its tap opens verse 2 rather than turning back; the rest of the left third still turns back
  await page.touchscreen.tap(numberBox.x + numberBox.width / 2, numberBox.y + numberBox.height / 2);
  await expect(page.getByRole('region', { name: 'Verse view' })).toBeVisible();
  await page.getByRole('region', { name: 'Verse view' }).getByRole('button', { name: '‹ Reader' }).click();
  await expect(page.getByRole('region', { name: 'Verse view' })).toHaveCount(0);
  expect(await at(page)).toBe(1);
  await page.touchscreen.tap(b.left + b.width * 0.1, numberBox.y + numberBox.height * 3);
  await expect(page.getByRole('heading', { name: 'Mark 11', level: 1 })).toBeVisible();
});

// mw-fnvjof.17.59: a verse's number is a button at the left edge, inside the left third; a finger's tap on it opens its Verse view (the door to Split) in Turn
// pages too, and does not turn the page back. Genesis 14 (Hebrew), page 2, a verse number that is wholly in the left third.
test('with Turn pages a finger on a verse number opens the Verse view, and does not turn the page back', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, { readingMode: 'pages' });
  await page.goto('/#/?b=gen&c=14');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Genesis 14', level: 1 })).toBeVisible();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-paging', 'pages');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  let last = '';
  await expect
    .poll(async () => {
      const now = (await place(page).textContent()) ?? '';
      const same = now === last;
      last = now;
      return same;
    }, { intervals: [500] })
    .toBe(true);
  const there = async () => {
    const match = ((await place(page).textContent()) ?? '').match(/^Genesis 14 · Page (\d+) of (\d+)$/);
    if (!match) throw new Error('the place line does not read Genesis 14 · Page n of m');
    return Number(match[1]);
  };
  await tapAt(page, 0.85);
  await expect.poll(() => there()).toBe(2);
  const b = await box(page);
  // a number that begins on this page, wholly on screen
  const number = await page.evaluate(({ left, right }) => {
    for (const n of Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse-number]'))) {
      const r = n.getBoundingClientRect();
      if (r.width > 0 && r.left >= left - 1 && r.right <= right + 1) return { verse: n.closest<HTMLElement>('[data-verse]')?.dataset.verse ?? '', x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return null;
  }, { left: b.left, right: b.right });
  if (!number) throw new Error('no verse number on page 2');
  expect(number.x).toBeLessThan(b.left + b.width / 3);
  await page.touchscreen.tap(number.x, number.y);
  const view = page.getByRole('region', { name: 'Verse view' });
  await expect(view).toBeVisible();
  await expect(view).toHaveAttribute('data-verse-view', new RegExp(`(^|[^0-9])${number.verse}$`));
  await view.getByRole('button', { name: '‹ Reader' }).click();
  await expect(view).toHaveCount(0);
  expect(await there()).toBe(2);
  await shot(page, 'turn-pages-verse-number-opens');
});

/** The gap on screen between the bottom of the lowest line of text (or Hear the verse button) on the page shown and the top of the place line, and the line height of that line. A
 * line is its line height tall, centred on its letters, so its bottom is under the letters' box by half of what the line height adds to it. `heading` is
 * the height (with its margins) of a section heading that starts the next page: the browser does not leave a heading at a page's foot with no line of its
 * verse under it, so a page that ends right before one may end that much higher. */
const footGap = (page: Page) =>
  page.evaluate(() => {
    const reader = document.querySelector('[data-reader]') as HTMLElement;
    const b = reader.getBoundingClientRect();
    const walk = document.createTreeWalker(reader.querySelector('[data-pages]') as HTMLElement, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let lowest = -Infinity;
    let lineHeight = 0;
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent?.trim() || !n.parentElement) continue;
      range.selectNodeContents(n);
      for (const r of Array.from(range.getClientRects())) {
        if (r.width <= 0 || r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) continue;
        const style = getComputedStyle(n.parentElement);
        const height = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
        const bottom = r.bottom + Math.max(0, height - r.height) / 2;
        if (bottom <= lowest) continue;
        lowest = bottom;
        lineHeight = height;
      }
    }
    // a verse's Hear the verse button (44 px) that wraps onto a line of its own is the lowest thing on the page too: it is a line's worth of the page, though it holds no text
    for (const hear of Array.from(reader.querySelectorAll<HTMLElement>('[data-pages] button[aria-label="Hear the verse"]'))) {
      const r = hear.getBoundingClientRect();
      if (r.width <= 0 || r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1 || r.bottom <= lowest) continue;
      lowest = r.bottom;
      lineHeight = r.height;
    }
    let heading = 0;
    let nearest = Infinity;
    for (const h of Array.from(reader.querySelectorAll<HTMLElement>('[data-heading]'))) {
      const r = h.getBoundingClientRect();
      if (r.left < b.right - 1 || r.left >= nearest || r.top > b.top + 40) continue;
      const style = getComputedStyle(h);
      nearest = r.left;
      heading = r.height + parseFloat(style.marginTop) + parseFloat(style.marginBottom);
    }
    const line = document.querySelector('[data-place-line]') as HTMLElement;
    // the place line's words and the floating ? beside them do not meet
    range.selectNodeContents(line);
    const words = range.getBoundingClientRect();
    const button = document.querySelector('[data-floating-tutor]')?.getBoundingClientRect();
    const clear = !button || words.right <= button.left || words.bottom <= button.top || words.top >= button.bottom;
    return { gap: line.getBoundingClientRect().top - lowest, lineHeight, heading, clear };
  });

/** Pages 1 and 3 each end at most a line (and 8 px, and a section heading that starts the next page) above the place line: no blank band of paper under the text (mw-5r3p30.610). */
async function pagesFillToPlaceLine(page: Page, name: string) {
  // the chapter opened again opens on the page he was on (mw-5r3p30.608): back to the first
  for (let on = await at(page); on > 1; on--) {
    await tapAt(page, 0.15);
    await expect.poll(() => at(page)).toBe(on - 1);
  }
  for (const on of [1, 3]) {
    if (on > 1) await turnTo(page, on);
    const { gap, lineHeight, heading, clear } = await footGap(page);
    expect(clear, `${name}, page ${on}: the place line is clear of the round button`).toBe(true);
    expect(lineHeight, `${name}, page ${on}: a line of text is on it`).toBeGreaterThan(0);
    expect(gap, `${name}, page ${on}: the place line is under the text`).toBeGreaterThanOrEqual(-0.5);
    expect(gap, `${name}, page ${on}: the text ends ${Math.round(gap)} px above the place line, a line is ${Math.round(lineHeight)} px${heading ? `, a heading starts the next page (${Math.round(heading)} px)` : ''}`).toBeLessThanOrEqual(lineHeight + heading + 8);
  }
  await shot(page, `turn-pages-foot-${name.toLowerCase().replace(/\W+/g, '-')}`);
}

// mw-5r3p30.610: a Kindle page fills its screen down to the one small line; the room the Reader keeps for the round Ask button is under the place line,
// not between it and the text.
test('with Turn pages each page fills down to the place line, at Normal and at Largest', async ({ page }) => {
  await openMark12(page, 'pages');
  await pagesFillToPlaceLine(page, 'Normal');
  await reopenAs(page, 'pages', { settings: { textSize: '160' } });
  await pagesFillToPlaceLine(page, 'Largest');
});

test('with Turn pages each page fills down to the place line in the Greek view, the Paragraph layout and with the Weave on', async ({ page }) => {
  await openMark12(page, 'pages', { address: '&view=greek' });
  await pagesFillToPlaceLine(page, 'Greek');
  await reopenAs(page, 'pages', { settings: { layout: 'paragraph' }, address: '&view=english' });
  await pagesFillToPlaceLine(page, 'Paragraph');
  await reopenAs(page, 'pages', { settings: { layout: 'verse' }, address: '&view=english&weave=solid%2Blearning' });
  await pagesFillToPlaceLine(page, 'Weave');
});

// The room is the place line's row only while the bars are shown: with them away the row is the line alone, and the page still reaches it.
test('with Turn pages and the Immersive reader, each page fills down to the place line with the bars away', async ({ page }) => {
  await openMark12(page, 'pages', { settings: { immersiveReader: 'on', immersiveHint: 'off' } });
  await page.getByRole('button', { name: 'Put the bars away', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-floating-tutor]')).toHaveCount(0); // the immersive reader is the one screen without the floating ? (mw-5r3p30.934)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  // the place line is the lowest row now, with the phone's floor under it; the bars' slide is 200 ms
  await expect(place(page)).toHaveAttribute('data-floor', '');
  await untilStill(page);
  await pagesFillToPlaceLine(page, 'Bars away');
});

// mw-5r3p30.611: with the Immersive reader On and Turn pages, the card said 'Scroll down and the bars slide away.' though nothing scrolls, the bars
// never went, and the card and bars left the text five lines of a 844 px screen (four sideways). Now the card says what works in pages and turning to the
// next page puts the bars, and the card with them, away, as scrolling down does with Scroll; turning back changes nothing.
for (const size of [
  { name: '390x844', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
]) {
  test(`with Turn pages and the Immersive reader the card says what works in pages, and the next page puts the bars away, at ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await openMark12(page, 'pages', { settings: { immersiveReader: 'on' } });
    const card = page.locator('[data-immersive-hint]');
    await expect(card).toBeVisible();
    await expect(card).not.toContainText('Scroll');
    await expect(card).toContainText('Turn to the next page and the bars slide away.');
    await expect(card).toContainText('Tap with two fingers to bring them back or put them away.');
    // sideways the card is one row, so the text has its three lines and opens on page 1 (mw-5r3p30.664)
    const before = await pageOf(page);
    expect(before.at).toBe(1);

    await tapAt(page, 0.85);
    await expect(page.locator('header').first()).toBeHidden();
    await expect(card).toBeHidden();
    await expect(page.locator('[data-floating-tutor]')).toHaveCount(0); // the immersive reader is the one screen without the floating ? (mw-5r3p30.934)
    // the slide is 200 ms, and the pages are cut afresh for the taller box: fewer of them
    await untilStill(page);
    const b = await box(page);
    expect(b.bottom - b.top, `the text box is ${Math.round(b.bottom - b.top)} px of ${size.height}`).toBeGreaterThanOrEqual(size.height * 0.55);
    const lines = await page.evaluate(() => {
      const verse = document.querySelector('[data-reader] [data-verse]') as HTMLElement;
      const reader = (document.querySelector('[data-reader]') as HTMLElement).getBoundingClientRect();
      return reader.height / parseFloat(getComputedStyle(verse).lineHeight);
    });
    expect(lines, 'lines of text on a page').toBeGreaterThan(size.height > size.width ? 12 : 4);
    await expect.poll(async () => (await pageOf(page)).of).toBeLessThan(before.of);
    await shot(page, `turn-pages-immersive-away-${size.name}`);

    // more page turns, back and forward, leave them away; a two-finger tap brings them back, the card with them
    const on = await at(page);
    await tapAt(page, 0.85);
    await expect.poll(() => at(page)).toBe(on + 1);
    await tapAt(page, 0.15);
    await expect.poll(() => at(page)).toBe(on);
    await expect(page.locator('header').first()).toBeHidden();
    const cdp = await page.context().newCDPSession(page);
    const y = (b.top + b.bottom) / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.left + b.width * 0.4, y, id: 1 }, { x: b.left + b.width * 0.6, y: y + 10, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    await expect(page.locator('header').first()).toBeVisible();
    await expect(card).toBeVisible();
  });
}

/** The pieces of text (a heading, a verse number, a word of a verse) on the reading box as it stands, each named by its verse and place in it, and the
 * first piece that is not on it yet (it begins on a later page). */
const onScreen = (page: Page) =>
  page.evaluate(() => {
    const b = (document.querySelector('[data-reader]') as HTMLElement).getBoundingClientRect();
    const pieces = Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-heading], [data-reader] [data-verse-number], [data-reader] [data-chunk]'));
    const name = (el: HTMLElement) => `${el.closest<HTMLElement>('[data-verse]')?.dataset.verse ?? 'h'}:${el.dataset.chunk ?? (el.dataset.heading ? el.textContent : 'n')}`;
    const shown: string[] = [];
    let next: string | null = null;
    for (const el of pieces) {
      const r = el.getClientRects()[0];
      if (!r) continue;
      if (r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1) shown.push(name(el));
      else if (r.left >= b.right - 1 && next === null) next = name(el);
    }
    return { shown, next };
  });

/** How many lines of verse text the reading box holds (its height inside its padding over a verse's line height). */
const linesHeld = (page: Page) =>
  page.evaluate(() => {
    const reader = document.querySelector('[data-reader]') as HTMLElement;
    const style = getComputedStyle(reader);
    const inside = reader.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    return inside / parseFloat(getComputedStyle(reader.querySelector('[data-verse]') as HTMLElement).lineHeight);
  });

// mw-5r3p30.664: with the Immersive reader On and Turn pages, opened sideways with the card showing and the bars up, the card (176 px) and the bars left
// the text a 20 px box: the place line said Page 3 of 113 (the section heading filled pages 1 and 2), and the first tap on the right third cut the pages
// afresh for the taller box and showed Page 1 again, the text he had seen, so the tap seemed not to turn. Now sideways the card is one row, its lines
// beside its buttons, and the text keeps at least three lines; the Reader opens on Page 1, and the first turn shows the text that comes next.
for (const size of [
  { name: '844x390', width: 844, height: 390 },
  { name: '390x844', width: 390, height: 844 },
]) {
  test(`with Turn pages and the Immersive reader card showing, the text holds three lines, opens on Page 1, and the first turn shows new text, at ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await openMark12(page, 'pages', { settings: { immersiveReader: 'on' } });
    const card = page.locator('[data-immersive-hint]');
    await expect(card).toBeVisible();
    await expect(page.locator('header').first()).toBeVisible();
    const b = await box(page);
    expect(await linesHeld(page), `lines of text in the ${Math.round(b.bottom - b.top)} px box`).toBeGreaterThanOrEqual(3);
    expect((await pageOf(page)).at).toBe(1);
    await shot(page, `turn-pages-immersive-card-${size.name}`);

    const before = await onScreen(page);
    expect(before.next, 'some text begins on page 2').not.toBeNull();
    await tapAt(page, 0.85);
    await expect(page.locator('header').first()).toBeHidden();
    await untilStill(page);
    await settled(page);
    const after = await onScreen(page);
    expect(after.shown.filter((piece) => !before.shown.includes(piece)).length, `text not on the screen before (it showed ${before.shown.length} pieces, now ${after.shown.length}, on page ${(await pageOf(page)).at})`).toBeGreaterThan(0);
    expect(after.shown, `the first text of page 2 (${before.next}) is on the screen`).toContain(before.next);
  });
}

// The sweep of mw-5r3p30.664: on every first open of Turn pages (the Immersive reader Off, On with the card dismissed, On with the card showing; upright
// and sideways) the Reader opens on Page 1 with at least three lines, and its page count is the count of a box that size, not of a sliver: the count times
// the lines a page holds is within 20% of the same after one turn. With the Immersive reader Off the box is the same after the turn, so the count is the
// same; with it On the turn puts the bars away (mw-5r3p30.611) and the taller box has fewer pages, as it should. The turn always shows page 2's first text.
for (const size of [
  { name: '844x390', width: 844, height: 390 },
  { name: '390x844', width: 390, height: 844 },
]) {
  for (const path of [
    { name: 'Immersive Off', settings: { immersiveReader: 'off' } as Record<string, string> },
    { name: 'Immersive On, card dismissed', settings: { immersiveReader: 'on', immersiveHint: 'off' } },
    { name: 'Immersive On, card showing', settings: { immersiveReader: 'on' } },
  ]) {
    test(`with Turn pages, ${path.name}, at ${size.name}, the first open is Page 1 of a page count that holds after one turn`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      // Mark 12, whose poetry (12:10-11, 12:36) puts page 2's first text mid-verse (5:12): the turn that puts the bars away re-cuts the pages and must not land past it
      await openMark12(page, 'pages', { settings: path.settings });
      const open = await pageOf(page);
      const openLines = Math.floor(await linesHeld(page));
      expect(open.at).toBe(1);
      expect(openLines, 'lines of text on a page').toBeGreaterThanOrEqual(3);
      const before = await onScreen(page);

      await tapAt(page, 0.85);
      if (path.settings.immersiveReader === 'on') await expect(page.locator('header').first()).toBeHidden();
      await untilStill(page);
      await settled(page);
      const turned = await pageOf(page);
      const turnedLines = Math.floor(await linesHeld(page));
      expect(turnedLines, 'lines of text on a page').toBeGreaterThanOrEqual(openLines);
      const opened = open.of * openLines;
      const after = turned.of * turnedLines;
      expect(Math.abs(opened - after) / after, `${open.of} pages of ${openLines} lines on opening, ${turned.of} of ${turnedLines} after one turn`).toBeLessThanOrEqual(0.2);
      if (path.settings.immersiveReader === 'off') expect(turned.of).toBe(open.of);
      expect((await onScreen(page)).shown, `the first text of page 2 (${before.next}) is on the screen`).toContain(before.next);
    });
  }
}

/** Whether a verse screen or a sheet is open: a tap on the outer thirds opens neither. */
const opened = async (page: Page) => /[?&]v=/.test(page.url()) || (await page.getByTestId('sheet-backdrop').count()) > 0;

/** Whether (x, y) is under the floating ? (4 px of margin): a tap there is the tutor door's. */
const underDoor = (page: Page, x: number, y: number) =>
  page.evaluate(({ x, y }) => {
    const r = document.querySelector('[data-floating-tutor]')?.getBoundingClientRect();
    return !!r && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4;
  }, { x, y });

/** Whether (x, y) is on a verse number, or within 24 px of one (Chrome snaps a finger's tap near a button to it): its tap opens the verse, it does not turn the page. */
const onNumber = (page: Page, x: number, y: number) =>
  page.evaluate(({ x, y }) =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse-number]')).some((n) => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && x >= r.left - 24 && x <= r.right + 24 && y >= r.top - 24 && y <= r.bottom + 24;
    }), { x, y });

/** Taps (x, y) and waits for the page to be `to`; fails, naming the point and what it landed on, when a verse or sheet opened instead. */
async function tapTurns(page: Page, x: number, y: number, to: number) {
  const hit = await page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    return el ? `${el.tagName.toLowerCase()}${el.closest('[data-verse-number]') ? ' (verse number)' : el.closest('[data-verse-play]') ? ' (play)' : ''}` : 'nothing';
  }, { x, y });
  await page.touchscreen.tap(x, y);
  await expect.poll(() => at(page), `a tap at (${Math.round(x)}, ${Math.round(y)}) on ${hit} turns to page ${to}`).toBe(to);
  expect(await opened(page), `a tap at (${Math.round(x)}, ${Math.round(y)}) on ${hit} opens nothing`).toBe(false);
}

// mw-fnvjof.17.59 (mw-5r3p30.609 made the number the page edge): the verse number is a 44 px button at the left edge of its verse, where a thumb taps to turn
// back; a tap on it opens its verse, whichever page. Page 4 of Mark 12 begins three verses (page 3 only two since the pages reach the place line, mw-5r3p30.610).
test('with Turn pages a tap on any verse number in the left third opens its verse, and does not turn the page', async ({ page }) => {
  await openMark12(page, 'pages');
  await turnTo(page, 4);
  const b = await box(page);
  const numbers = await page.evaluate(({ left, right }) =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse-number]'))
      .filter((n) => {
        const r = n.getBoundingClientRect();
        return r.width > 0 && r.left >= left - 1 && r.right <= right + 1;
      })
      .map((n) => {
        const r = n.getBoundingClientRect();
        return { verse: n.closest<HTMLElement>('[data-verse]')?.dataset.verse ?? '', x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }),
  { left: b.left, right: b.right });
  expect(numbers.length).toBeGreaterThan(2);
  const view = page.getByRole('region', { name: 'Verse view' });
  for (const n of numbers) {
    expect(n.x).toBeLessThan(b.left + b.width / 3);
    await page.touchscreen.tap(n.x, n.y);
    await expect(view).toBeVisible();
    await expect(view).toHaveAttribute('data-verse-view', new RegExp(`(^|[^0-9])${n.verse}$`));
    await view.getByRole('button', { name: '‹ Reader' }).click();
    await expect(view).toHaveCount(0);
    expect(await at(page)).toBe(4);
  }
  await shot(page, 'turn-pages-verse-numbers');
});

// mw-5r3p30.609: every point of the outer thirds turns the page, whatever is under it (a word, a verse number, a play button, a gap); only the middle
// third keeps a word's tap. Pages 2 to 4 of Mark 12: none is the first or the last, whose chapter buttons keep their taps.
// One test for each page (mw-5r3p30.849): the three pages in one test were ~900 taps and ran 3 minutes of the 4 it was given, so a loaded host timed it out;
// now each test is a third of that, and a host running them on separate workers or one after the other gives each its own 240 s.
for (const on of [2, 3, 4]) {
  test(`with Turn pages every point of the left and right thirds turns the page, on page ${on}`, async ({ page }) => {
    test.setTimeout(240_000);
    await openMark12(page, 'pages');
    expect((await pageOf(page)).of).toBeGreaterThanOrEqual(5);
    const b = await box(page);
    const rows: number[] = [];
    // rows closer than a verse number is tall, so every number on the page is under some row
    for (let y = b.top + 10; y < b.bottom - 4; y += 24) rows.push(y);
    const columns = (from: number, to: number) => [0, 1, 2].map((i) => b.left + b.width * (from + ((to - from) * i) / 2));
    const left = columns(0.04, 0.3);
    const right = columns(0.7, 0.96);
    await turnTo(page, on);
    // each point is tapped on page `on` in both thirds, and the page it turns to is turned home by the same point of the other third
    for (const y of rows) {
      for (let i = 0; i < left.length; i++) {
        // a point under the floating ? taps the tutor door, not the page (the door is proved in floating-tutor-once.spec.ts)
        if (await underDoor(page, right[i], y)) continue;
        // a verse number keeps its own tap, which opens its verse (mw-fnvjof.17.59): the point is skipped if it is on one, here or on the page it turns to
        if (await onNumber(page, left[i], y)) continue;
        await tapTurns(page, left[i], y, on - 1);
        await tapTurns(page, right[i], y, on);
        await tapTurns(page, right[i], y, on + 1);
        // the way home is the same point, or, where the next page has a number there, one in the same row clear of the numbers
        await tapTurns(page, (await onNumber(page, left[i], y)) ? left[left.length - 1] : left[i], y, on);
      }
    }
  });
}

/** Genesis 14 (Hebrew; or another chapter of Genesis) in the Paragraph layout with Turn pages, the pages cut for good. */
async function openGenesis14Paragraph(page: Page, chapter = 14) {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, { readingMode: 'pages', layout: 'paragraph' });
  await page.goto(`/#/?b=gen&c=${chapter}`);
  await page.reload();
  await expect(page.getByRole('heading', { name: `Genesis ${chapter}`, level: 1 })).toBeVisible();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-paging', 'pages');
  await expect(page.locator('[data-reader] [data-paragraph]').first()).toBeVisible();
  await settled(page);
}

/** The verse numbers wholly in the reading box now, with the box of each button and of its digit, and the third of the box the button's centre is in. */
const numbersHere = (page: Page) =>
  page.evaluate(() => {
    const b = (document.querySelector('[data-reader]') as HTMLElement).getBoundingClientRect();
    const rect = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    return Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse-number]'))
      .map((n) => ({ n, r: n.getBoundingClientRect(), d: (n.querySelector('sup') ?? n).getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom)
      .map(({ n, r, d }) => {
        const share = ((r.left + r.right) / 2 - b.left) / b.width;
        const verse = n.closest<HTMLElement>('[data-verse]');
        return { verse: verse?.dataset.verse ?? '', poetry: !!verse?.querySelector('[data-poetry]'), box: rect(r), digit: rect(d), third: share < 1 / 3 ? 'left' : share > 2 / 3 ? 'right' : 'middle' };
      });
  });

// mw-fnvjof.17.66: in the Paragraph layout a number stands anywhere along a line, so its 44 px button must not take the forward tap: only its digit opens the verse, and
// a tap on the rest of the box turns the page like the text around it.
test('with Turn pages and the Paragraph layout a tap near a verse number off its digit turns the page, and on its digit opens the verse', async ({ page }) => {
  await openGenesis14Paragraph(page, 15);
  const view = page.getByRole('region', { name: 'Verse view' });
  const count = (await placeOf(page)).of;
  let found: { on: number; verse: string; digit: { left: number; right: number; top: number; bottom: number } } | null = null;
  for (let on = 1; on <= count && !found; on++) {
    if (on > 1) {
      await tapAt(page, 0.85);
      await expect.poll(() => at(page)).toBe(on);
    }
    // a prose verse (Genesis 15 here, since Genesis 14:19-20 are poetry now, their number stands at the start of a line and never along one)
    const here = (await numbersHere(page)).find((n) => n.third === 'right' && !n.poetry);
    if (here) found = { on, verse: here.verse, digit: here.digit };
  }
  if (!found) throw new Error('no prose verse has its number in the right third of any page');
  const y = (found.digit.top + found.digit.bottom) / 2;
  // 10 and 20 px to the left of the digit: inside its 44 px box (the digit is 17 px wide in it), off the digit
  for (const away of [10, 20]) {
    await page.touchscreen.tap(found.digit.left - away, y);
    await expect.poll(() => at(page), `a tap ${away} px left of the digit turns the page`).toBe(found.on + 1);
    expect(await opened(page)).toBe(false);
    await tapAt(page, 0.15);
    await expect.poll(() => at(page)).toBe(found.on);
  }
  // the digit itself opens its verse
  await page.touchscreen.tap((found.digit.left + found.digit.right) / 2, y);
  await expect(view).toBeVisible();
  await expect(view).toHaveAttribute('data-verse-view', new RegExp(`(^|[^0-9])${found.verse}$`));
  await view.getByRole('button', { name: '‹ Reader' }).click();
  await expect(view).toHaveCount(0);
  expect(await at(page)).toBe(found.on);
  await shot(page, 'turn-pages-paragraph-number-beside');
});

test('with Turn pages and the Paragraph layout every number in an outer third turns the page from the corners of its box, and opens its verse from its digit', async ({ page }) => {
  test.setTimeout(240_000);
  await openGenesis14Paragraph(page);
  const view = page.getByRole('region', { name: 'Verse view' });
  const count = (await placeOf(page)).of;
  expect(count).toBeGreaterThan(2);
  let corners = 0;
  let digits = 0;
  for (let on = 1; on <= count; on++) {
    if (on > 1) {
      await tapAt(page, 0.85);
      await expect.poll(() => at(page)).toBe(on);
    }
    const b = await box(page);
    for (const n of await numbersHere(page)) {
      if (n.third === 'middle') continue;
      const forward = n.third === 'right';
      // the first page has no page before it (the chapter before opens) and the last none after it
      const to = on + (forward ? 1 : -1);
      const there = to >= 1 && to <= count;
      for (const [x, y] of [
        [n.box.left + 4, n.box.top + 4],
        [n.box.right - 4, n.box.top + 4],
        [n.box.left + 4, n.box.bottom - 4],
        [n.box.right - 4, n.box.bottom - 4],
      ]) {
        // a point under the floating ? is the tutor door's, and a corner past the box (or past a third, for a box that straddles it) is not this number's
        if (!there || x < b.left || x > b.right || y < b.top || y > b.bottom || (await underDoor(page, x, y))) continue;
        const share = (x - b.left) / b.width;
        if (share >= 1 / 3 && share <= 2 / 3) continue;
        await page.touchscreen.tap(x, y);
        await expect.poll(() => at(page), `verse ${n.verse}: a tap at (${Math.round(x)}, ${Math.round(y)}) in the box's corner turns the page`).toBe(to);
        expect(await opened(page), `verse ${n.verse}: the corner tap opens nothing`).toBe(false);
        corners++;
        await tapAt(page, forward ? 0.15 : 0.85);
        await expect.poll(() => at(page)).toBe(on);
      }
      await page.touchscreen.tap((n.digit.left + n.digit.right) / 2, (n.digit.top + n.digit.bottom) / 2);
      await expect(view).toBeVisible();
      await expect(view).toHaveAttribute('data-verse-view', new RegExp(`(^|[^0-9])${n.verse}$`));
      await view.getByRole('button', { name: '‹ Reader' }).click();
      await expect(view).toHaveCount(0);
      expect(await at(page)).toBe(on);
      digits++;
    }
  }
  expect(corners).toBeGreaterThan(0);
  expect(digits).toBeGreaterThan(0);
});

test('with Scroll nothing changes: the text scrolls, a tap on the right third turns no page, a swipe opens the next chapter', async ({ page }) => {
  await openMark12(page, 'scroll');
  await expect(page.locator('[data-reader] [data-pages]')).toHaveCount(0);
  expect(await page.evaluate(() => {
    const reader = document.querySelector('[data-reader]') as HTMLElement;
    return reader.scrollHeight > reader.clientHeight + 100 && reader.scrollWidth <= reader.clientWidth + 1;
  })).toBe(true);

  const before = await versesInView(page);
  await tapAt(page, 0.85);
  await afterFrames(page); // a tap that turned a page would have drawn it by now
  // the place line is there in Scroll (Immersive Off, mw-5r3p30.1028) and a tap leaves it a percent, not a page
  await expect(place(page)).toHaveText(/^Mark 12 · \d+%$/);
  if (await page.getByTestId('sheet-backdrop').count()) await page.keyboard.press('Escape');
  await expect(page.getByTestId('sheet-backdrop')).toHaveCount(0);
  expect(await versesInView(page)).toEqual(before);

  await swipeText(page, 'left');
  await expect(page.getByRole('heading', { name: 'Mark 13', level: 1 })).toBeVisible();
});

/** Turns forward from page 1 to page `to` by taps on the right third, and gives back the verses then in view. */
async function turnTo(page: Page, to: number): Promise<number[]> {
  await expect.poll(() => at(page)).toBe(1);
  for (let n = 2; n <= to; n++) {
    await tapAt(page, 0.85);
    await expect.poll(() => at(page)).toBe(n);
  }
  return versesInView(page);
}

/** The Reader is back on Mark 12, on page `to`, with `verses` in view. */
async function backOnPage(page: Page, to: number, verses: number[]) {
  await expect(page.getByRole('heading', { name: 'Mark 12', level: 1 })).toBeVisible();
  await expect(place(page)).toHaveText(new RegExp(`^Mark 12 · Page ${to} of \\d+$`));
  await expect.poll(() => versesInView(page)).toEqual(verses);
}

// mw-5r3p30.608: reading in pages, he goes to Settings for the theme or the text size and comes back to the page he was on, not page 1.
test('with Turn pages, Settings and back by ‹ Reader or by Back keeps the page he was on', async ({ page }) => {
  await openMark12(page, 'pages');
  const verses = await turnTo(page, 6);

  await openSettings(page);
  await expect(settingsHeading(page)).toBeVisible();
  await page.getByRole('button', { name: '‹ Reader', exact: true }).click();
  await backOnPage(page, 6, verses);

  await openSettings(page);
  await expect(settingsHeading(page)).toBeVisible();
  await page.goBack();
  await backOnPage(page, 6, verses);
  await shot(page, 'turn-pages-back-from-settings');
});

// mw-5r3p30.638: the page is kept on the phone too, so a reload or the app opened again from the home screen opens the chapter on the page he was reading.
test('with Turn pages, a reload opens the chapter on the page he was reading', async ({ page }) => {
  await openMark12(page, 'pages');
  const verses = await turnTo(page, 6);

  await page.reload();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-paging', 'pages');
  await backOnPage(page, 6, verses);
  await shot(page, 'turn-pages-after-reload');
});

/** The screens the Reader gives way to (it unmounts for each), opened as the app opens a screen (a new history entry), and how each shows it is there. */
const AWAY: { name: string; hash: string; ready: (page: Page) => Locator }[] = [
  { name: 'Words', hash: '#/words', ready: (p) => p.getByRole('heading', { name: 'Words', exact: true, level: 1 }) },
  { name: 'Review', hash: '#/review', ready: (p) => p.getByRole('heading', { name: 'Review', exact: true, level: 1 }) },
  { name: 'Paradigms', hash: '#/paradigms', ready: (p) => p.getByRole('heading', { name: 'Paradigms', exact: true, level: 1 }) },
  { name: 'About', hash: '#/about', ready: (p) => p.getByRole('heading', { name: 'About', exact: true, level: 1 }) },
];

test('with Turn pages, Words, Review, Paradigms, About and the Talk sheet each keep the page when he comes back', async ({ page }) => {
  await openMark12(page, 'pages');
  const verses = await turnTo(page, 6);

  for (const away of AWAY) {
    await page.evaluate((hash) => {
      window.location.hash = hash;
    }, away.hash);
    await expect(away.ready(page), away.name).toBeVisible();
    await expect(page.locator('[data-reader]'), away.name).toHaveCount(0);
    await page.goBack();
    await backOnPage(page, 6, verses);
  }

  await openTutor(page);
  const sheet = page.getByRole('dialog', { name: 'Talk about Mark 12' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  await backOnPage(page, 6, verses);
});

// mw-fnvjof.17.163: turning the phone to landscape and back cuts the pages twice; he comes back to the page he was reading, not one near the chapter's end.
/** The first verse that begins on the page shown (its first line's left edge inside the reading box). */
const firstVerseHere = async (page: Page): Promise<number> => {
  const verses = await versesInView(page);
  if (verses.length === 0) throw new Error('no verse begins on the page shown');
  return verses[0];
};

/** Whether verse `n` begins inside the reading box as it stands: its left edge is within the box. */
const verseBeginsHere = (page: Page, n: number) =>
  page.evaluate((verse) => {
    const b = (document.querySelector('[data-reader]') as HTMLElement).getBoundingClientRect();
    const first = document.querySelector<HTMLElement>(`[data-reader] [data-verse="${verse}"]`)?.getClientRects()[0];
    return first !== undefined && first.left >= b.left - 1 && first.left < b.right - 1;
  }, n);

/** Turns the phone to landscape (844x390) and back to portrait (390x844), the pages settled after each. */
async function rotateAndBack(page: Page) {
  // On the phone the browser lays the narrower text out and clamps the box's scrollLeft, and tells the page it scrolled, before the page has cut its pages afresh
  // (headless Chromium tells it after). The scroll event is sent at the window's resize here, so the page hears of the clamped box first, as the phone does.
  await page.evaluate(() => {
    const w = window as unknown as { scrollBeforeCut?: boolean };
    if (w.scrollBeforeCut) return;
    w.scrollBeforeCut = true;
    window.addEventListener('resize', () => {
      const box = document.querySelector<HTMLElement>('[data-reader]');
      if (!box) return;
      void box.scrollLeft;
      box.dispatchEvent(new Event('scroll'));
    });
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await settled(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await settled(page);
}

const ROTATE: { name: string; hash: string; title: string; settings: Record<string, string> }[] = [
  { name: 'John 5, verse by verse', hash: '#/?b=jhn&c=5', title: 'John 5', settings: {} },
  { name: 'John 5, Paragraph', hash: '#/?b=jhn&c=5', title: 'John 5', settings: { layout: 'paragraph' } },
  { name: 'Psalms 119', hash: '#/?b=psa&c=119', title: 'Psalms 119', settings: {} },
  { name: 'Matthew 5', hash: '#/?b=mat&c=5', title: 'Matthew 5', settings: {} },
];

test('with Turn pages, a link to John 5:25, rotate to landscape and back, is still on the page that holds verse 25', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, { readingMode: 'pages' });
  await openLinkedVerse(page, '#/?ref=John.5.25', 'John 5', 25);
  expect(await verseBeginsHere(page, 25), 'verse 25 is on the page the link opens').toBe(true);
  const before = await placeOf(page);

  await rotateAndBack(page);
  expect(await verseBeginsHere(page, 25), `verse 25 is on the page after the turn (was page ${before.at} of ${before.of}, now ${(await placeOf(page)).at} of ${(await placeOf(page)).of})`).toBe(true);
  await shot(page, 'turn-pages-rotate-link');
});

for (const look of ROTATE) {
  test(`with Turn pages, rotate to landscape and back keeps the page he was on, at pages 3, 6, 9 and 12 (${look.name})`, async ({ page }) => {
    test.setTimeout(240_000);
    await openUnlocked(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
    await keep(page, { ...look.settings, readingMode: 'pages' });
    await openChapter(page, look.hash, look.title);
    const { of } = await placeOf(page);
    for (const to of [3, 6, 9, 12]) {
      if (to > of) continue;
      while ((await at(page)) < to) {
        const was = await at(page);
        await swipeText(page, 'left');
        await expect.poll(() => at(page)).toBe(was + 1);
      }
      const verse = await firstVerseHere(page);
      const was = await placeOf(page);
      await rotateAndBack(page);
      const now = await placeOf(page);
      expect(await verseBeginsHere(page, verse), `page ${was.at} of ${was.of} began at verse ${verse}; after the turn it is page ${now.at} of ${now.of}`).toBe(true);
    }
    await shot(page, `turn-pages-rotate-${look.name.replace(/\W+/g, '-').toLowerCase()}`);
  });
}

// mw-5r3p30.1199: with Turn pages and the Immersive reader On, the first tap (the one that puts the bars away and so grows the box) landed on a page that began
// past text he had not seen (Luke 15 upright: "there will be more joy in heaven ..." was on neither page; Matthew 5 sideways: "Blessed are the meek,"). The
// character after the last one wholly on the page shown is noted by its place in all the text of the chapter (which a re-cut does not change), and after the
// one tap it must be on the screen: on the page he left or on the next.

/** Notes the first character that is not wholly on the reading box and begins after it (the first of the next page): its index among all the characters of the
 * reading text and the words round it. */
const unseenAfter = (page: Page) =>
  page.evaluate(() => {
    const reader = document.querySelector('[data-reader]') as HTMLElement;
    const b = reader.getBoundingClientRect();
    const walker = document.createTreeWalker(reader, NodeFilter.SHOW_TEXT);
    let index = 0;
    let text = '';
    const next: { index: number } | { index: -1 } = { index: -1 };
    const range = document.createRange();
    const marks: { index: number; left: number }[] = [];
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      for (let i = 0; i < node.length; i++, index++) {
        text += node.data[i];
        if (/\s/.test(node.data[i])) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getClientRects()[0];
        if (!r || r.width <= 0) continue;
        marks.push({ index, left: r.left });
        if (next.index < 0 && r.left >= b.right - 1) next.index = index;
      }
    }
    return { index: next.index, words: next.index < 0 ? '' : text.slice(Math.max(0, next.index - 30), next.index) + '|' + text.slice(next.index, next.index + 30) };
  });

/** Whether the character at `index` among all the reading text's characters is wholly on the reading box as it stands now. */
const characterOnScreen = (page: Page, index: number) =>
  page.evaluate((want) => {
    const reader = document.querySelector('[data-reader]') as HTMLElement;
    const b = reader.getBoundingClientRect();
    const walker = document.createTreeWalker(reader, NodeFilter.SHOW_TEXT);
    let at = 0;
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      if (want >= at + node.length) {
        at += node.length;
        continue;
      }
      const range = document.createRange();
      range.setStart(node, want - at);
      range.setEnd(node, want - at + 1);
      const r = range.getClientRects()[0];
      return !!r && r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
    }
    return false;
  }, index);

/** Opens a chapter in Turn pages with the Immersive reader On (the card dismissed, or showing), its pages cut for good. */
async function openImmersiveChapter(page: Page, code: string, title: string, card: 'dismissed' | 'showing') {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, { readingMode: 'pages', immersiveReader: 'on', ...(card === 'dismissed' ? { immersiveHint: 'off' } : {}) });
  const chapter = title.replace(/^\D+/, '');
  await openChapter(page, `#/?b=${code}&c=${chapter}`, title);
  await expect(page.locator('header').first()).toBeVisible();
}

/** The one tap that puts the bars away, and the text round the first character of page 2 is still on the screen after it. */
async function firstTurnSkipsNothing(page: Page, code: string, title: string, size: { width: number; height: number }, card: 'dismissed' | 'showing') {
  await page.setViewportSize({ width: size.width, height: size.height });
  await openImmersiveChapter(page, code, title, card);
  const before = await unseenAfter(page);
  expect(before.index, `some text of ${title} begins on page 2`).toBeGreaterThanOrEqual(0);
  const opened = await placeOf(page);
  await tapAt(page, 0.85);
  await expect(page.locator('header').first()).toBeHidden();
  await expect(turning(page)).toHaveCount(0);
  await settled(page);
  const now = await placeOf(page);
  expect(await characterOnScreen(page, before.index), `${title}, ${size.width}x${size.height}: the text after page 1 (…${before.words}…) is on the screen after the first turn (page ${opened.at} of ${opened.of}, now ${now.at} of ${now.of})`).toBe(true);
}

for (const open of [
  { title: 'Luke 15', code: 'luk', width: 390, height: 844 },
  { title: 'Matthew 5', code: 'mat', width: 844, height: 390 },
]) {
  test(`with Turn pages and the Immersive reader On, the text not skipped by the first turn: ${open.title} at ${open.width}x${open.height}`, async ({ page }) => {
    await firstTurnSkipsNothing(page, open.code, open.title, open, 'dismissed');
    await shot(page, `turn-pages-first-turn-${open.code}`);
  });
}

// The sweep of mw-5r3p30.1199: every chapter of the four Gospels, upright and sideways, with the card dismissed and showing. 356 first turns, so it runs only when
// LAMPAS_TURN_SWEEP is set (`LAMPAS_TURN_SWEEP=1 npx playwright test turn-pages.spec.ts --project=shots -g "first turn sweep" --repeat-each=3`).
const GOSPELS: [string, string, number][] = [
  ['mat', 'Matthew', 28],
  ['mrk', 'Mark', 16],
  ['luk', 'Luke', 24],
  ['jhn', 'John', 21],
];
if (process.env.LAMPAS_TURN_SWEEP) {
  for (const [code, name, chapters] of GOSPELS) {
    for (let c = 1; c <= chapters; c++) {
      for (const size of [
        { name: '390x844', width: 390, height: 844 },
        { name: '844x390', width: 844, height: 390 },
      ]) {
        for (const card of ['dismissed', 'showing'] as const) {
          test(`first turn sweep: ${name} ${c} at ${size.name}, card ${card}`, async ({ page }) => {
            await firstTurnSkipsNothing(page, code, `${name} ${c}`, size, card);
          });
        }
      }
    }
  }
}
