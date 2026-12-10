import { expect, test, type Page } from '@playwright/test';
import { pageTime } from '../support/gesture';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

// The timeline's names and years at the strip's sides (mw-fnvjof.17.317.17, docs/timeline-design.md 'Labels at the sides'). His pictures of 2 Kings 15 and of Isaiah 8 at 390 px: 'Prophecies of Ho'
// and 'Amo' cut at the right, 'eign of Jehu' and 'ash' cut at the left, bars with no name, Abel's life half hidden, and the minus and plus buttons over the years. The strip is a canvas, so what
// stands where is read from the strip itself (`Strip.shapes`, src/timeline/strip.ts: every label, bar, dot and piece of the ruler with its box, in the order it is painted) at views the spec
// puts it at: five zooms from the whole Bible to a day, each panned from Creation to the end of the axis. A phone-width layout claim: 390x844, with touch; the sideways and the wide stands of
// the dock are walked too.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

/** The rule that leaves a bar without a name: its visible part is narrower than this (LABEL.MIN px of a cut name, and 10 px of bar each side), and the name has no room beside it either. */
const NAMELESS_UNDER = 40 + 20;
/** A label is never nearer a side than the edge fade's own width, so it is never faded. */
const EDGE = 16;

async function keep(page: Page, values: Record<string, string | number>) {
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

const strip = (page: Page) => page.locator('[data-timeline-strip]');

async function openDocked(page: Page, at: string) {
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keep(page, { readerSplit: 'on', splitTimeline: 'on' });
  await page.goto(`/#/?${at}`);
  await page.reload();
  await expect(strip(page)).toHaveAttribute('data-timeline-loaded', '');
  await pageTime(page, 1000);
}

interface Shape {
  kind: 'highlight' | 'rule' | 'tick' | 'bar' | 'dot' | 'cap' | 'life' | 'label';
  of?: 'event' | 'person' | 'year' | 'chapter';
  mark?: string;
  text?: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
interface Look {
  /** where it was put: the zoom and the place at the strip's middle */
  k: number;
  c: number;
  shapes: Shape[];
}
interface Walk {
  width: number;
  /** the left of the zoom buttons' group, px from the strip's corner */
  zoomLeft: number;
  looks: Look[];
}

/** The strip's shapes at five zooms from the whole Bible to a day, each panned from Creation to the end of the axis in `steps` places, and at the chapter's own view. */
function walk(page: Page, steps = 9): Promise<Walk> {
  return page.evaluate((n) => {
    type View = { c: number; k: number };
    const el = document.querySelector('[data-timeline-strip]') as (HTMLElement & { timeline?: { width: number; home: View | null; shapes(at?: View): Shape[] } }) | null;
    const strip = el?.timeline;
    if (!el || !strip) throw new Error('no strip is mounted');
    const width = strip.width;
    const T0 = -4003; // Creation on the axis (1 BC is 0)
    const T1 = 100;
    const ZOOM_BOX = 104;
    const low = (width - ZOOM_BOX) / (T1 - T0);
    const high = 48 * 365;
    const zooms = [low, low * 4, strip.home?.k ?? low * 40, 2, high];
    const looks: { k: number; c: number; shapes: Shape[] }[] = [];
    const seen = new Set<string>();
    for (const k of zooms) {
      const half = width / 2 / k;
      const from = T0 + half;
      const to = Math.max(from, T1 + ZOOM_BOX / k - half);
      for (let i = 0; i < n; i++) {
        const c = n === 1 || to === from ? from : from + ((to - from) * i) / (n - 1);
        const key = `${k}:${c}`;
        if (seen.has(key)) continue;
        seen.add(key);
        looks.push({ k, c, shapes: strip.shapes({ c, k }) });
      }
    }
    if (strip.home) looks.push({ k: strip.home.k, c: strip.home.c, shapes: strip.shapes(strip.home) });
    const group = el.querySelector('[role="group"][aria-label="Zoom"]') as HTMLElement;
    return { width, zoomLeft: group.getBoundingClientRect().left - el.getBoundingClientRect().left, looks };
  }, steps);
}

const where = (look: Look, shape: Shape) => `${shape.kind}${shape.of ? ` ${shape.of}` : ''} ${JSON.stringify(shape.text ?? shape.mark ?? '')} [${shape.x0.toFixed(1)}, ${shape.x1.toFixed(1)}] at k=${look.k.toPrecision(3)} c=${look.c.toFixed(1)}`;
const labels = (look: Look) => look.shapes.filter((shape) => shape.kind === 'label');
const overlap = (a: Shape, b: Shape) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.5 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.5;

/** Every claim of the story over a walk. */
function check(w: Walk) {
  const bad: string[] = [];
  const reached = { event: [Infinity, -Infinity], person: [Infinity, -Infinity], year: [Infinity, -Infinity] };
  for (const look of w.looks) {
    for (const label of labels(look)) {
      // (a) no label is cut by a side of the panel, or lies under the edge fade; the chapter's name has its own 8 px
      const edge = label.of === 'chapter' ? 8 : EDGE;
      if (label.x0 < edge - 0.5 || label.x1 > w.width - edge + 0.5) bad.push(`cut by a side: ${where(look, label)}`);
      if (label.of && label.of !== 'chapter') {
        const span = reached[label.of];
        span[0] = Math.min(span[0], label.x0);
        span[1] = Math.max(span[1], label.x1);
      }
    }
    // no bar is covered by another bar, a dot, a cap or a name (Abel's life is whole: its dot and its cap do not stand on each other)
    const solid = look.shapes.filter((s) => s.kind === 'bar' || s.kind === 'dot' || s.kind === 'cap' || (s.kind === 'label' && (s.of === 'event' || s.of === 'person')));
    for (let i = 0; i < solid.length; i++) {
      for (let j = i + 1; j < solid.length; j++) {
        const [a, b] = [solid[i], solid[j]];
        if (a.mark === b.mark && (a.kind === 'label' || b.kind === 'label')) continue; // a name stands inside or beside its own bar
        if (overlap(a, b)) bad.push(`covered: ${where(look, a)} by ${where(look, b)}`);
      }
    }
    // (b) a bar wide enough for a name has one: the only bars left nameless are those whose visible part is under NAMELESS_UNDER px
    for (const bar of look.shapes.filter((s) => s.kind === 'bar')) {
      const named = look.shapes.some((s) => s.kind === 'label' && s.of === 'event' && s.mark === bar.mark);
      if (!named && Math.min(bar.x1, w.width - EDGE) - Math.max(bar.x0, EDGE) >= NAMELESS_UNDER) bad.push(`a bar with no name: ${where(look, bar)}`);
    }
    // the ruler (its line, its ticks and its years) stops where the zoom buttons' group begins
    for (const piece of look.shapes.filter((s) => s.kind === 'rule' || s.kind === 'tick' || (s.kind === 'label' && s.of === 'year'))) {
      if (piece.x1 > w.zoomLeft + 0.5) bad.push(`under the zoom buttons (they begin at ${w.zoomLeft}): ${where(look, piece)}`);
    }
    // (c) the chapter's highlight is painted before every label, so no label is under it
    const first = look.shapes.findIndex((s) => s.kind === 'highlight');
    const firstLabel = look.shapes.findIndex((s) => s.kind === 'label');
    if (first !== -1 && firstLabel !== -1 && first > firstLabel) bad.push(`the highlight is painted over a label at k=${look.k.toPrecision(3)}`);
  }
  return { bad, reached };
}

for (const [name, at] of [['2 Kings 15', 'b=2ki&c=15'], ['Isaiah 8', 'b=isa&c=8']] as const) {
  test(`${name} at 390 px: no name or year is cut by a side of the panel, no bar is covered, every bar wide enough has its name, the zoom buttons stand clear of the ruler, and the highlight is under the words`, async ({ page }) => {
    await openDocked(page, at);
    const w = await walk(page);
    expect(w.width).toBeGreaterThan(380);
    const { bad, reached } = check(w);
    expect(bad.slice(0, 12)).toEqual([]);
    // the walk reached each side with each kind of label, so a clean sweep is not an empty one
    for (const kind of ['event', 'person'] as const) {
      expect(reached[kind][0], `${kind} labels reach the left`).toBeLessThan(EDGE + 30);
      expect(reached[kind][1], `${kind} labels reach the right`).toBeGreaterThan(w.width - EDGE - 30);
    }
    expect(reached.year[0], 'years reach the left').toBeLessThan(EDGE + 30);
    expect(w.looks.some((look) => look.shapes.some((s) => s.kind === 'highlight'))).toBe(true);
    await shot(page, `timeline-labels-${at.replace(/\W+/g, '-')}`);
  });
}

test('Whole Bible: every life drawn is whole (its start dot inside the strip, its end cap clear of the dot: Abel lived 63 of its 4,100 years), and the deepest zoom out and in keep every name inside', async ({ page }) => {
  await openDocked(page, 'b=2ki&c=15');
  await page.locator('[data-dock-handle]').getByRole('button', { name: 'Whole Bible', exact: true }).click();
  await pageTime(page, 1000);
  const w = await walk(page, 1);
  const whole = w.looks[0];
  const lives = new Set(whole.shapes.filter((s) => s.kind === 'cap').map((s) => s.mark));
  expect(lives.size, 'lives are drawn at the whole Bible').toBeGreaterThan(2);
  for (const mark of lives) {
    const dot = whole.shapes.find((s) => s.kind === 'dot' && s.mark === mark);
    const cap = whole.shapes.find((s) => s.kind === 'cap' && s.mark === mark)!;
    if (!dot) continue; // a life with no birth has no dot
    expect(dot.x0, `${mark}'s dot is inside the strip`).toBeGreaterThanOrEqual(0);
    expect(cap.x0, `${mark}'s end cap stands clear of its dot`).toBeGreaterThanOrEqual(dot.x1 - 0.5);
  }
  const { bad } = check(w);
  expect(bad.slice(0, 12)).toEqual([]);
  await shot(page, 'timeline-labels-whole-bible');
});

for (const [name, size] of [['sideways at 844x390', { width: 844, height: 390 }], ['wide at 1280x800', { width: 1280, height: 800 }]] as const) {
  test(`${name}, the strip's names, years and zoom buttons keep to its own box as well`, async ({ page }) => {
    await page.setViewportSize(size);
    await openDocked(page, 'b=isa&c=8');
    const w = await walk(page, 7);
    expect(w.width).toBeGreaterThan(300);
    const { bad } = check(w);
    expect(bad.slice(0, 12)).toEqual([]);
    await shot(page, `timeline-labels-${size.width}`);
  });
}
