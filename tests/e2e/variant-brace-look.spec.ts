// The look of a variant brace at 360 x 800 (mw-9ji6ek0.47): Matthew 1:10 and 1:13 in English with Variants on drew '{ AmōsNA ▯ }': the siglum chip's letters stood outside their bordered box, glued
// to the reading, and an empty box after them. Both verses are poetry lines (the Berean table sets the genealogy in lines), and a line hangs its first row 1.5em out (text-indent -1.5em, src/index.css
// [data-line]); an inline-flex chip inherits it and its letters are pushed out of their own box (the same fault as the cross-reference letter, mw-fnvjof.17.429). The spec measures the chip, the reading
// before it and the '}' after it, and sweeps every brace of Matthew 1 and Romans 16 in English, the Weave and Greek. Shot: shots/variant-brace-look.png.
import { expect, test, type Page } from '@playwright/test';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 360, height: 800 }, hasTouch: true });

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

const VIEWS = ['English', 'Weave', 'Greek'] as const;
const choice = (page: Page, name: string) => page.getByRole('group', { name: 'Language', exact: true }).getByRole('button', { name, exact: true });
const chip = (page: Page) => page.getByRole('button', { name: /^Variants,/ });

interface Box { x: number; y: number; w: number; h: number }
interface Look {
  verse: number;
  text: string;
  /** the letters of the chip, as a text range's box, and the chip's bordered box */
  letters: Box | null;
  border: Box;
  /** the last word of the reading before the chip, and the closing brace after it (null where a break puts them on another line) */
  before: Box | null;
  close: Box | null;
  /** every other box in the brace that is drawn on the chip's line (words, other chips, the braces) */
  neighbours: { what: string; box: Box }[];
}

/** Every witness chip of the page's braces, measured in the page. */
async function looks(page: Page): Promise<Look[]> {
  return page.evaluate(() => {
    const rect = (r: DOMRect) => ({ x: r.x, y: r.y, w: r.width, h: r.height });
    const ofText = (el: Element) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect();
    };
    const out: Look[] = [];
    for (const brace of document.querySelectorAll('[data-brace]')) {
      const verse = Number(brace.closest('[data-verse]')?.getAttribute('data-verse') ?? 0);
      for (const witness of brace.querySelectorAll('[data-witness]')) {
        const inner = witness.firstElementChild as HTMLElement;
        const border = inner.getBoundingClientRect();
        const letters = inner.textContent ? ofText(inner) : null;
        const mid = border.y + border.height / 2;
        const sameLine = (r: DOMRect) => r.width > 0 && r.y <= mid && r.y + r.height >= mid;
        const parts: { what: string; el: Element }[] = [];
        for (const el of brace.querySelectorAll('[data-brace-word], [data-brace-text], [data-brace-close], [data-brace-key]')) parts.push({ what: el.getAttribute('data-brace-close') !== null ? 'close' : 'word', el });
        for (const other of brace.querySelectorAll('[data-witness]')) if (other !== witness) parts.push({ what: 'chip', el: (other.firstElementChild as HTMLElement) ?? other });
        // a reading that wraps is one box per line (client rects), not the loose box round them all
        const neighbours = parts.flatMap(({ what, el }) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return [...range.getClientRects()].filter(sameLine).map((box) => ({ what, box: rect(box) }));
        });
        // the last word's own letters before the chip, and the closing brace after it
        const words = [...brace.querySelectorAll('[data-brace-word]')];
        const lastWord = words[words.length - 1] ?? brace.querySelector('[data-brace-text]');
        const before = lastWord ? ofText(lastWord) : null;
        const close = brace.querySelector('[data-brace-close]');
        const after = close ? ofText(close) : null;
        out.push({
          verse,
          text: inner.textContent ?? '',
          letters: letters ? rect(letters) : null,
          border: rect(border),
          before: before && sameLine(before) && before.right <= border.left + 0.5 ? rect(before) : null,
          close: after && sameLine(after) && after.left >= border.right - 0.5 ? rect(after) : null,
          neighbours,
        });
      }
    }
    return out;
  });
}

/** The opening mark of every brace (the button that opens the key to the marks): its letter lies inside the button's own box. */
async function keyLooks(page: Page): Promise<{ verse: number; letter: Box; box: Box }[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-brace-key]')].map((key) => {
      const range = document.createRange();
      range.selectNodeContents(key);
      const r = range.getBoundingClientRect();
      const b = key.getBoundingClientRect();
      return { verse: Number(key.closest('[data-verse]')?.getAttribute('data-verse') ?? 0), letter: { x: r.x, y: r.y, w: r.width, h: r.height }, box: { x: b.x, y: b.y, w: b.width, h: b.height } };
    }),
  );
}

const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

/** Holds the claims of every chip: it has letters, they lie inside its border, and nothing else of the brace is drawn over it. */
function expectSound(all: Look[], where: string): void {
  for (const l of all) {
    const at = `${where}, verse ${l.verse}, chip '${l.text}'`;
    expect(l.text.trim(), `${at}: the chip has no letters`).not.toBe('');
    expect(l.letters, at).not.toBeNull();
    const t = l.letters!;
    const b = l.border;
    expect(t.x, `${at}: the letters start left of their border`).toBeGreaterThanOrEqual(b.x - 0.5);
    expect(t.x + t.w, `${at}: the letters end right of their border`).toBeLessThanOrEqual(b.x + b.w + 0.5);
    expect(t.y, `${at}: the letters stand above their border`).toBeGreaterThanOrEqual(b.y - 0.5);
    expect(t.y + t.h, `${at}: the letters stand below their border`).toBeLessThanOrEqual(b.y + b.h + 0.5);
    for (const n of l.neighbours) expect(overlaps(b, n.box), `${at}: the chip overlaps a ${n.what} of its brace`).toBe(false);
  }
}

async function readerAt(page: Page, address: string): Promise<void> {
  await openUnlocked(page);
  await page.goto(address);
  await expect(page.locator('[data-verse="1"] [data-text]')).toBeVisible();
}

test('Matthew 1:10 and 1:13 in English: the chip holds its letters, stands apart from the reading and sits close to the brace', async ({ page }) => {
  await readerAt(page, '/#/?b=mat&c=1&weave=solid');
  await expect(choice(page, 'Weave')).toBeVisible();
  await choice(page, 'English').click();
  await expect(choice(page, 'English')).toHaveAttribute('aria-pressed', 'true');
  await chip(page).click();
  await expect(chip(page)).toHaveAttribute('aria-pressed', 'true');

  for (const v of [10, 13]) {
    const brace = page.locator(`[data-verse="${v}"] [data-brace]`);
    await expect(brace).toHaveCount(1);
    await brace.scrollIntoViewIfNeeded();
    const mine = (await looks(page)).filter((l) => l.verse === v);
    expect(mine, `verse ${v}`).toHaveLength(1);
    const l = mine[0];
    expect(l.text, `verse ${v}`).toBe('NA');
    expectSound(mine, `Matthew 1:${v}`);
    expect(l.before, `verse ${v}: the reading and its chip are on one line`).not.toBeNull();
    expect(l.close, `verse ${v}: the chip and the closing brace are on one line`).not.toBeNull();
    const gapBefore = l.border.x - (l.before!.x + l.before!.w);
    const gapAfter = l.close!.x - (l.border.x + l.border.w);
    expect(gapBefore, `verse ${v}: the gap between the reading and the chip`).toBeGreaterThanOrEqual(2);
    expect(gapAfter, `verse ${v}: the gap between the chip and the closing brace`).toBeLessThan(8);
  }

  // 1:13's reading: the Greek reading is two words (Ἐλιακίμ Ἐλιακὶμ, the unit's words 9 and 10 in the text, one for each of the verse's two spellings), so its English is the name twice
  const reading = page.locator('[data-verse="13"] [data-brace] [data-brace-text]');
  await expect(reading).toHaveText('Eliakim Eliakim');
  await page.locator('[data-verse="10"] [data-brace]').scrollIntoViewIfNeeded();
  await shot(page, 'variant-brace-look');
});

for (const [name, address] of [['Matthew 1', '/#/?b=mat&c=1&weave=solid'], ['Romans 16', '/#/?b=rom&c=16&weave=solid']] as const) {
  test(`${name}: every brace in English, the Weave and Greek has a chip with letters in its border and none overlaps its neighbour`, async ({ page }) => {
    await readerAt(page, address);
    await expect(choice(page, 'Weave')).toBeVisible();
    await chip(page).click();
    await expect(chip(page)).toHaveAttribute('aria-pressed', 'true');
    for (const view of VIEWS) {
      await choice(page, view).click();
      await expect(choice(page, view)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('[data-brace]').first()).toBeVisible();
      const all = await looks(page);
      expect(all.length, `${name} in ${view} has braces`).toBeGreaterThan(0);
      expectSound(all, `${name} in ${view}`);
      const keys = await keyLooks(page);
      expect(keys.length, `${name} in ${view} has opening marks to measure`).toBeGreaterThan(0);
      for (const k of keys) {
        const at = `${name} in ${view}, verse ${k.verse}, the brace's opening mark`;
        expect(k.letter.x, `${at}: the mark starts left of its button`).toBeGreaterThanOrEqual(k.box.x - 0.5);
        expect(k.letter.x + k.letter.w, `${at}: the mark ends right of its button`).toBeLessThanOrEqual(k.box.x + k.box.w + 0.5);
      }
    }
  });
}
