// What Lampas History keeps of the ways in that change no address (mw-fi2wq9i.3), at 390x844 in a real browser, where a sheet's step back lands when it lands: a cross-reference's Open keeps the
// verse it goes to and the verse he left from; Go to a verse of the chapter on screen, from the chapter picker's sheet, is a stop of its own that stays 'here' once the sheet has gone.
// And History itself (mw-fi2wq9i.5, src/history/HistoryScreen.tsx), a row of Tools: the design's walk drawn with its two branches, every stop, verse and link a tap away, a full day at 360 px in light and
// dark and with large text, the days across midnight in his zone, a month of 1,000 stops in under a second, and no drawing-in where the phone asks for less motion.
// Shots: shots/history.png, history-empty.png, history-walk.png, history-full-*.png, history-day.png, history-month.png.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { spanOf } from '../../src/history/window';
import { EXCLUDED_RULES } from '../support/axe-excluded';
import { aFullDay, aMonth, DAY, go, HOUR, made, MIN } from '../support/history-samples';
import { nextMorning, openWith, put } from './history-store';
import { openTools } from './openSettings';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

interface Kept {
  id: string;
  place: { book: string; chapter: number; verse?: number };
  from?: { book: string; chapter: number; verse?: number };
  means: string;
}

/** The stops kept, in no order to lean on: the times on them are the host's clock, which WSL2 steps back a second and a half every half minute (mw-fi2wq9i.32). */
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

/** The stop of that way in, not the one visited last: see `stops`. */
const stopBy = async (page: Page, means: string) => (await stops(page)).find((s) => s.means === means);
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
  await expect.poll(async () => (await stopBy(page, 'reference'))?.place).toEqual({ book: 'heb', chapter: 11, verse: 3 });
  expect(await stopBy(page, 'reference')).toMatchObject({ from: { book: 'jhn', chapter: 1, verse: 10 } });

  // Go to a verse of the chapter on screen: no address changes, and the picker's sheet steps back afterwards
  await page.getByRole('heading', { level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await picker.getByRole('searchbox', { name: 'Search books' }).fill('Hebrews 11:20');
  await picker.getByRole('button', { name: 'Go to Hebrews 11:20' }).click();
  await expect(picker).toHaveCount(0);
  await expect.poll(async () => (await entry(page))?.sheet ?? 0).toBe(0);
  await expect.poll(async () => (await stopBy(page, 'go-to'))?.place).toEqual({ book: 'heb', chapter: 11, verse: 20 });
  const go = (await stopBy(page, 'go-to'))!;
  // 'here' stays on it once the sheet has gone: its entry carries it
  await expect.poll(async () => (await entry(page))?.historyStop).toBe(go.id);
  await shot(page, 'history');
});

const thread = (page: Page) => page.locator('button[data-stop]');
const names = (page: Page) => thread(page).evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')!.split(',')[0]));
const here = (page: Page) => page.locator('button[data-stop][aria-current="location"]');
const range = (page: Page, name: string) => page.getByRole('group', { name: 'Days shown' }).getByRole('button', { name, exact: true });

const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));

/** What is wrong with the words on the thread: a line of words cut, outside the window or over another, or a stop's button under 44 px. */
const faults = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    const words: Array<{ text: string; r: DOMRect }> = [];
    const walk = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walk.currentNode);
      const r = range.getBoundingClientRect();
      if (r.width > 0) words.push({ text: walk.currentNode.textContent ?? '', r });
    }
    for (const { text, r } of words) if (r.left < 0 || r.right > innerWidth) found.push(`'${text}' is cut by the edge`);
    // by height, so only near neighbours are measured against each other; 3 px is the air a line keeps above and below its letters
    words.sort((a, b) => a.r.top - b.r.top);
    words.forEach((a, i) => {
      for (const b of words.slice(i + 1)) {
        if (b.r.top >= a.r.bottom) break;
        if (a.r.left < b.r.right - 0.5 && b.r.left < a.r.right - 0.5 && Math.min(a.r.bottom, b.r.bottom) - b.r.top > 3) found.push(`'${a.text}' meets '${b.text}'`);
      }
    });
    for (const b of document.querySelectorAll('button[data-stop]')) {
      const r = b.getBoundingClientRect();
      if (r.height < 44 || r.width < 44) found.push(`${b.getAttribute('aria-label')} is ${r.width} x ${r.height}`);
    }
    const box = document.querySelector('main')!;
    if (box.scrollWidth > box.clientWidth || document.documentElement.scrollWidth > innerWidth) found.push('the page is wider than the window');
    return found;
  });

/** Each control of the screen above the thread that is smaller than a fingertip or has no name. */
const small = (page: Page) =>
  page.locator('#root header button, nav[aria-label="History"] button, [aria-label="Days shown"] :is(button, input)').evaluateAll((all) =>
    all.flatMap((el) => {
      const r = el.getBoundingClientRect();
      const name = el.getAttribute('aria-label') ?? el.textContent?.trim();
      return r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && name ? [] : [`${name}: ${r.width} x ${r.height} at ${r.left}`];
    }),
  );

const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).disableRules([...EXCLUDED_RULES]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target.join(' ')} ${v.nodes[0].failureSummary}`);

async function pick(page: Page, book: string, chapter: number): Promise<void> {
  await page.getByRole('heading', { level: 1 }).getByRole('button').click();
  const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
  await picker.getByRole('button', { name: book, exact: true }).click();
  await picker.getByRole('button', { name: `Chapter ${chapter}`, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: `${book} ${chapter}` })).toBeVisible();
  await expect(picker).toHaveCount(0);
  await expect(page.locator('[data-verse="1"]').first()).toBeAttached();
}

test('History in Tools draws the walk with its two branches, and every stop and link on it opens its place in one tap', async ({ page }) => {
  await page.clock.install({ time: nextMorning() });
  await openUnlocked(page);
  await page.goto('/#/?b=gen&c=1&view=english&weave=off');
  await expect(page.locator('[data-verse="1"]').first()).toBeAttached();
  await page.clock.runFor(9 * MIN);
  await pick(page, 'John', 1);
  await page.clock.runFor(6 * MIN);
  await pick(page, 'Hebrews', 11);
  await page.clock.runFor(3 * MIN);
  await page.locator('[data-foot-nav] [data-way="back"]').click();
  await expect(page.getByRole('heading', { level: 1, name: 'John 1' })).toBeVisible();
  await page.clock.runFor(3000);
  await pick(page, 'Colossians', 1);
  await page.clock.runFor(4 * MIN);

  await openTools(page);
  await page.getByRole('list', { name: 'Tools' }).getByRole('button', { name: /^History/ }).click();
  await expect(here(page)).toHaveCount(1);
  await page.clock.runFor(2000);
  // on a slow host the moment back on John may last ten seconds, and is then a row of its own, of the same stop
  expect((await names(page)).filter((name, i, all) => all.indexOf(name) === i)).toEqual(['Genesis 1', 'John 1', 'Hebrews 11', 'Colossians 1']);
  const stopOf = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}, `) }).first();
  const john = await stopOf('John 1').getAttribute('data-stop');
  await expect(page.locator(`path[data-parent="${john}"]`)).toHaveCount(2);
  await expect(page.getByText('You are here')).toHaveCount(1);
  await expect(here(page)).toHaveAttribute('aria-label', /^Colossians 1, Greetings from Paul and Timothy, you are here, .*branch 2 of 2 from John 1$/);
  expect(await small(page)).toEqual([]);
  expect(await faults(page)).toEqual([]);
  await settled(page);
  await shot(page, 'history-walk');

  // the middle of the curve that leads to a stop, by the finger: the button of that stop lies under it
  const links = await page.locator('path[data-child]').evaluateAll((all) =>
    all.map((el) => {
      const path = el as SVGPathElement;
      const at = path.getPointAtLength(path.getTotalLength() - 14).matrixTransform(path.getScreenCTM()!);
      return { child: path.dataset.child, tapped: document.elementsFromPoint(at.x, at.y).map((e) => e.closest<HTMLElement>('[data-stop]')?.dataset.stop).find(Boolean) };
    }),
  );
  expect(links).toHaveLength(3);
  for (const { child, tapped } of links) expect(tapped).toBe(child);

  // each stop, by a tap; the phone's Back returns to History. Hebrews is on another branch, so it is a new stop where he was, and last here
  for (const place of ['Colossians 1', 'John 1', 'Genesis 1', 'Hebrews 11']) {
    await stopOf(place).click();
    await expect(page.getByRole('heading', { level: 1, name: place })).toBeVisible();
    await page.clock.runFor(1000);
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
    await expect(here(page)).toHaveAttribute('aria-label', new RegExp(`^${place},`));
  }
  await page.getByRole('button', { name: '‹ Tools', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tools' })).toBeVisible();
});

test('an empty History says in one sentence what will be here; Talks shows the conversations and Places comes back', async ({ page }) => {
  await openWith(page, '#/history');
  await expect(page.getByText('As you read, every place you open is drawn here, with the way you went from one to the next.')).toBeVisible();
  expect(await small(page)).toEqual([]);
  expect(await axe(page)).toEqual([]);
  await shot(page, 'history-empty');
  await page.getByRole('button', { name: 'Talks', exact: true }).click();
  await expect(page.getByRole('searchbox', { name: 'Search conversations' })).toBeVisible();
  await page.getByRole('button', { name: 'Places', exact: true }).click();
  await expect(page.getByText('As you read, every place you open is drawn here, with the way you went from one to the next.')).toBeVisible();
});

for (const { name, scheme, percent } of [
  { name: 'light', scheme: 'light', percent: 100 },
  { name: 'dark', scheme: 'dark', percent: 100 },
  { name: 'large', scheme: 'light', percent: 160 },
] as const) {
  test.describe(`a day of 40 stops, eight deep, at 360 px, ${name}`, () => {
    test.use({ viewport: { width: 360, height: 740 }, colorScheme: scheme });

    test('reads with no word cut or over another, ends at You are here, and each stop is 44 px', async ({ page }) => {
      const at = nextMorning();
      await page.clock.install({ time: at + 2 * HOUR });
      await openWith(page, '#/history', aFullDay(at));
      await put(page, 'settings', [{ key: 'textSize', value: String(percent) }]);
      await page.reload();
      await expect(here(page)).toBeInViewport();
      await page.clock.runFor(2000);
      expect(new Set(await thread(page).evaluateAll((all) => all.map((b) => (b as HTMLElement).dataset.stop))).size).toBe(40);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(`${(16 * percent) / 100}px`);
      expect(await faults(page)).toEqual([]);
      expect(await small(page)).toEqual([]);
      // a peek's words are smaller than a stop's, and its dot fainter
      const sizes = await page.evaluate(() => {
        const size = (peek: boolean) => parseFloat(getComputedStyle(document.querySelector(`button[data-stop]${peek ? '[data-peek]' : ':not([data-peek])'} span span`)!).fontSize);
        return [size(true), size(false)];
      });
      expect(sizes[0]).toBeLessThan(sizes[1]);
      await settled(page);
      expect(await axe(page)).toEqual([]);
      await shot(page, `history-full-${name}`);
      await page.locator('main').evaluate((el) => (el.scrollTop = 0));
      await shot(page, `history-full-${name}-top`);
      // High contrast rings every control but the stops, whose pills the picture draws itself
      await page.evaluate(() => (document.documentElement.dataset.theme = 'contrast'));
      expect(await axe(page)).toEqual([]);
      expect(await thread(page).first().evaluate((el) => getComputedStyle(el).boxShadow)).toBe('none');
    });
  });
}

test.describe('the days, in his own zone', () => {
  const ZONE = 'America/Denver';
  test.use({ timezoneId: ZONE });
  /** 'Monday, December 21', and '2026-12-21'. */
  const said = (at: number) => new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: ZONE }).format(at);
  const dated = (at: number) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: ZONE }).format(at);

  test('are cut at his midnight, a chosen day is kept through a visit to a place, and the parent of the night before draws no line', async ({ page }) => {
    // 23:50 in Denver, tomorrow: the day after in UTC
    const late = spanOf('day', Date.now() + DAY, ZONE).to - 10 * MIN;
    const week = late - 5 * DAY;
    const empty = late - DAY - 12 * HOUR;
    await page.clock.install({ time: late + 9 * HOUR });
    await openWith(
      page, '#/history',
      made(late - 40 * DAY, [go('rom 8', MIN, undefined, { id: 'old' })]),
      made(late - 20 * DAY, [go('isa 40', MIN, undefined, { id: 'month' })]),
      made(week, [go('psa 8:1', MIN, undefined, { id: 'week' })]),
      made(late, [go('gen 1:1', 5 * MIN), go('jhn 1:1', 4 * MIN), go('heb 11:3', 2 * MIN), go('col 1:16', 3 * MIN)]),
    );
    // Hebrews was read across midnight: it is in both days
    await expect.poll(() => names(page)).toEqual(['Hebrews 11:3', 'Colossians 1:16']);
    await expect(page.locator('path[data-parent]')).toHaveCount(1);
    expect(await thread(page).first().getAttribute('aria-label')).not.toContain('from');
    await range(page, 'Week').click();
    await expect.poll(() => names(page)).toEqual(['Psalm 8:1', 'Genesis 1:1', 'John 1:1', 'Hebrews 11:3', 'Colossians 1:16']);
    await range(page, 'Month').click();
    await expect(thread(page)).toHaveCount(6);
    await range(page, 'All').click();
    await expect(thread(page)).toHaveCount(7);
    await expect(range(page, 'All')).toHaveAttribute('aria-pressed', 'true');

    const day = page.getByLabel(/^Choose a day/);
    await day.fill(dated(late));
    await expect.poll(() => names(page)).toEqual(['Genesis 1:1', 'John 1:1', 'Hebrews 11:3']);
    await expect(day).toHaveAccessibleName(new RegExp(`^Choose a day, now ${said(late)}`));
    await page.clock.runFor(2000);
    await settled(page);
    expect(await small(page)).toEqual([]);
    expect(await axe(page)).toEqual([]);
    await shot(page, 'history-day');
    await thread(page).nth(1).click();
    await expect(page.getByRole('heading', { level: 1, name: 'John 1' })).toBeVisible();
    await page.goBack();
    await expect.poll(() => names(page)).toEqual(['Genesis 1:1', 'John 1:1', 'Hebrews 11:3']);

    // a day with nothing in it offers the last one before it that has something
    await day.fill(dated(empty));
    await expect(page.getByText(`You opened no place on ${said(empty)}`)).toBeVisible();
    await page.getByRole('button', { name: `See ${said(week)}` }).click();
    await expect.poll(() => names(page)).toEqual(['Psalm 8:1']);
  });
});

test('works by the keyboard, and is heard as lists in order', async ({ page }) => {
  await openWith(page, '#/history', aFullDay(Date.now() - 3 * HOUR));
  await range(page, 'Day').focus();
  await page.keyboard.press('Tab');
  await expect(range(page, 'Week')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(range(page, 'Week')).toHaveAttribute('aria-pressed', 'true');
  await range(page, 'All').focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel(/^Choose a day/)).toBeFocused();
  await expect(thread(page).first()).toBeAttached();
  const order = await thread(page).evaluateAll((all) => all.map((b) => ({ top: b.getBoundingClientRect().top, listed: b.parentElement?.tagName === 'LI' && b.parentElement.parentElement?.tagName === 'OL' })));
  expect(order.every((row, i) => row.listed && (i === 0 || row.top > order[i - 1].top))).toBe(true);
  await thread(page).last().focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/\?b=/);
});

test('a month of 1,000 stops opens in under a second', async ({ page }) => {
  // from the week, which has 'You are here' at any hour, as today may not just after midnight
  await openWith(page, '#/history?show=week', aMonth(1000, Date.now() - HOUR));
  await expect(here(page)).toBeInViewport();
  // from the tap to 'You are here' drawn, in the page's own time; the best of three, for the host has other work
  const taken: number[] = [];
  for (let i = 0; i < 3; i++) {
    taken.push(
      await page.evaluate(async () => {
        const month = Array.from(document.querySelectorAll<HTMLElement>('[aria-label="Days shown"] button')).find((b) => b.textContent === 'Month')!;
        const began = performance.now();
        month.click();
        const drawn = () => document.querySelectorAll('button[data-stop]').length > 900 && document.querySelector('button[data-stop][aria-current]') !== null;
        while (!drawn()) await new Promise((next) => requestAnimationFrame(next));
        // two frames on, what was drawn is painted
        await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
        return performance.now() - began;
      }),
    );
    await expect(here(page)).toBeInViewport();
    if (i === 0) await settled(page).then(() => shot(page, 'history-month'));
    await range(page, 'Week').click();
    await expect.poll(() => thread(page).count()).toBeLessThan(400);
  }
  console.log(`a month of 1,000 stops: ${taken.map(Math.round).join(', ')} ms`);
  expect(Math.min(...taken)).toBeLessThan(1000);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`${reducedMotion === 'reduce' ? 'is still where the phone asks for less motion' : 'draws itself in once as it opens'}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.addInitScript(() => {
      const drawn = { count: 0 };
      (window as unknown as { __drawn: typeof drawn }).__drawn = drawn;
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        if (this.closest('main')) drawn.count += 1;
        return animate.apply(this, args);
      };
    });
    await openWith(page, '#/history?show=week', aFullDay(Date.now() - 3 * HOUR));
    await expect(here(page)).toBeInViewport();
    const drawn = () => page.evaluate(() => (window as unknown as { __drawn: { count: number } }).__drawn.count);
    const first = await drawn();
    if (reducedMotion === 'reduce') expect(first).toBe(0);
    else expect(first).toBeGreaterThan(1);
    await settled(page);
    expect(await drawn()).toBe(first);
    await expect(here(page)).toBeInViewport();
  });
}
