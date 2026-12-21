// The letters of cross-references in the Reader's text (mw-fnvjof.17.429, src/reader/XrefLetter.tsx; docs/design/cross-references.md 'The letters in the text') at 390x844, Ezra 3 in the Paragraph
// layout with Cross-references On: each letter of verse 11 stands straight before its phrase's first word; each letter's touch box is at least 44 px tall and 32 px wide and none reaches into a
// verse number's button; the lines of a paragraph are as far apart with the letters as without; the Refs chip pressed and unpressed keeps the verse on top where it was; a hold on a verse number
// copies the same words with the letters on as off; Revelation 3 with Variants On still opens a brace's sheet from its witness chip, letters drawn beside it; and the Hebrew, the Greek and the Verse
// by verse layout draw letters too. Shot: shots/cross-references-letters.png.
import { expect, test, type Page } from '@playwright/test';
import { holdFor } from '../support/hold';
import { holdPlace } from '../support/settled';
import { shot } from './shot';
import { openUnlocked } from './unlocked';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install();
});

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

/** Opens `hash` with the settings kept first, and waits for the letters of verse `verse`. */
async function open(page: Page, hash: string, settings: Record<string, string>, verse: number, letters: number): Promise<void> {
  await openUnlocked(page);
  await page.goto(hash);
  await expect(page.locator('[data-reader] [data-verse]').first()).toBeVisible();
  await keep(page, { crossRefs: 'on', ...settings });
  await page.reload();
  await expect(page.locator(`[data-reader] [data-verse="${verse}"] [data-xref]`)).toHaveCount(letters);
}

const refs = (page: Page) => page.getByRole('button', { name: 'Cross-references', exact: true });
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

/** Each letter of verse `n`: its glyph's box and the first word of the text that follows it, with that word's box. */
function lettersAndWords(page: Page, n: number) {
  return page.evaluate((verse) => {
    const root = document.querySelector(`[data-reader] [data-verse="${verse}"]`)!;
    return Array.from(root.querySelectorAll<HTMLElement>('[data-xref]'), (letter) => {
      const glyph = letter.querySelector('[data-xref-glyph]')!.getBoundingClientRect();
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      walk.currentNode = letter;
      let node: Node | null = walk.nextNode();
      while (node && (letter.contains(node) || !/[\p{L}\p{N}]/u.test(node.textContent ?? ''))) node = walk.nextNode();
      const text = node?.textContent ?? '';
      const at = text.search(/[\p{L}\p{N}]/u);
      const word = /^[\p{L}\p{M}\p{N}]+/u.exec(text.slice(at))?.[0] ?? '';
      const range = document.createRange();
      range.setStart(node!, at);
      range.setEnd(node!, at + word.length);
      const box = range.getClientRects()[0];
      return { word, glyph: { left: glyph.left, right: glyph.right, top: glyph.top, bottom: glyph.bottom }, box: { left: box.left, right: box.right, top: box.top, bottom: box.bottom } };
    });
  }, n);
}

/** The distances between the tops of a paragraph's lines of text, from the English chunks' own words. */
function linePitches(page: Page, verse: number) {
  return page.evaluate((n) => {
    const paragraph = document.querySelector(`[data-reader] [data-verse="${n}"]`)!.closest('[data-paragraph]')!;
    const tops = new Set<number>();
    for (const chunk of paragraph.querySelectorAll('[data-chunk]')) {
      const range = document.createRange();
      range.selectNodeContents(chunk);
      for (const r of range.getClientRects()) if (r.width > 0) tops.add(Math.round(r.top * 2) / 2);
    }
    const sorted = [...tops].sort((a, b) => a - b);
    const lines: number[] = [];
    for (const top of sorted) if (!lines.length || top - lines[lines.length - 1] > 10) lines.push(top);
    return lines.slice(1).map((top, i) => top - lines[i]);
  }, verse);
}

/** Where verse `n` stands against the top of the Reader's box (the top of its first line). */
const offsetFromTop = (page: Page, n: number) =>
  page.evaluate((verse) => {
    const box = document.querySelector<HTMLElement>('[data-reader]')!;
    return document.querySelector(`[data-reader] [data-verse="${verse}"]`)!.getBoundingClientRect().top - box.getBoundingClientRect().top;
  }, n);

test('Ezra 3 in the Paragraph layout: the letters stand before their phrases, are 44 by 32 to touch, move no line and no verse, and change no copy', async ({ page }) => {
  await open(page, '/#/?b=ezr&c=3&view=english&weave=off', { layout: 'paragraph' }, 11, 4);
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-layout', 'paragraph');

  // (a) each letter of verse 11 straight before its phrase's first word, on its line
  const placed = await lettersAndWords(page, 11);
  expect(placed.map((p) => p.word)).toEqual(['sang', 'He', 'great', 'foundation']);
  for (const { word, glyph, box } of placed) {
    expect(box.left - glyph.right, `the gap before "${word}"`).toBeGreaterThanOrEqual(-0.5);
    expect(box.left - glyph.right, `the gap before "${word}"`).toBeLessThanOrEqual(4);
    // raised: its glyph's top above the word's, its bottom within the word's line
    expect(glyph.top, word).toBeLessThan(box.top + 2);
    expect(glyph.bottom, word).toBeGreaterThan(box.top);
    expect(glyph.bottom, word).toBeLessThanOrEqual(box.bottom);
  }

  // (b) every letter of the chapter: a touch box at least 44 px tall and 32 px wide, not reaching into any verse number's button
  const boxes = await page.evaluate(() => ({
    letters: Array.from(document.querySelectorAll('[data-reader] [data-xref]'), (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, name: el.getAttribute('aria-label') ?? '' };
    }),
    numbers: Array.from(document.querySelectorAll('[data-reader] [data-verse-number]'), (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, name: el.getAttribute('aria-label') ?? '' };
    }),
  }));
  expect(boxes.letters.length).toBeGreaterThan(20);
  for (const letter of boxes.letters) {
    expect(letter.bottom - letter.top, letter.name).toBeGreaterThanOrEqual(43.5);
    expect(letter.right - letter.left, letter.name).toBeGreaterThanOrEqual(31.5);
    for (const number of boxes.numbers) {
      const overlaps = letter.left < number.right - 0.5 && number.left < letter.right - 0.5 && letter.top < number.bottom - 0.5 && number.top < letter.bottom - 0.5;
      expect(overlaps, `${letter.name} and ${number.name}`).toBe(false);
    }
  }

  // (c) the lines of the paragraph are as far apart with the letters as without
  const withLetters = await linePitches(page, 11);
  expect(withLetters.length).toBeGreaterThan(3);
  await refs(page).click();
  await expect(page.locator('[data-reader] [data-xref]')).toHaveCount(0);
  const without = await linePitches(page, 11);
  const pitch = without[0];
  for (const gap of without) expect(Math.abs(gap - pitch)).toBeLessThanOrEqual(0.5);
  for (const gap of withLetters) expect(Math.abs(gap - pitch), `a line pitch with the letters: ${withLetters.join(', ')}`).toBeLessThanOrEqual(0.5);
  await refs(page).click();
  await expect(page.locator('[data-reader] [data-verse="11"] [data-xref]')).toHaveCount(4);

  // (d) the chip pressed and unpressed keeps the verse on top where it was: verse 8 put where the Reader brings a verse (8 px under the box's top, useBringVerse GAP), and noted as he scrolls
  // (one scroll is not a place while the fonts and the text arrive late: verse 8 is put there again at every look until two looks in a row find it there)
  await holdPlace(
    () =>
      page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('[data-reader]')!;
        const verse = document.querySelector('[data-reader] [data-verse="8"]')!;
        const gap = verse.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
        if (Math.abs(gap) > 1) box.scrollTop += gap;
        box.dispatchEvent(new Event('scroll'));
        return { gap, held: Math.abs(gap) <= 1 };
      }),
    'verse 8 is 8 px under the top of the Reader and the page has stopped moving',
  );
  await page.clock.runFor(200);
  const before = await offsetFromTop(page, 8);
  expect(Math.abs(before - 8)).toBeLessThanOrEqual(1);
  await refs(page).click();
  await expect(page.locator('[data-reader] [data-xref]')).toHaveCount(0);
  await page.clock.runFor(600);
  await expect.poll(() => offsetFromTop(page, 8).then((at) => Math.abs(at - before))).toBeLessThanOrEqual(4);
  await refs(page).click();
  await expect(page.locator('[data-reader] [data-verse="11"] [data-xref]')).toHaveCount(4);
  await page.clock.runFor(600);
  await expect.poll(() => offsetFromTop(page, 8).then((at) => Math.abs(at - before))).toBeLessThanOrEqual(4);

  // (e) a hold on verse 11's number copies the same words with the letters on as off
  const number = page.locator('[data-reader] [data-verse="11"] [data-verse-number]');
  await number.scrollIntoViewIfNeeded();
  await holdFor(page, number, 650);
  await expect(page.locator('[data-copied]').filter({ hasText: 'Copied Ezra 3:11' })).toBeVisible();
  const on = await clipboard(page);
  expect(on).toContain('And they sang responsively');
  await page.clock.runFor(3100);
  await refs(page).click();
  await expect(page.locator('[data-reader] [data-xref]')).toHaveCount(0);
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await number.scrollIntoViewIfNeeded();
  await holdFor(page, number, 650);
  await expect(page.locator('[data-copied]').filter({ hasText: 'Copied Ezra 3:11' })).toBeVisible();
  expect(await clipboard(page)).toBe(on);
  await page.clock.runFor(3100);
});

test('Revelation 3 with Variants On: the witness chip of the brace at 3:2 still opens its sheet, letters drawn', async ({ page }) => {
  await open(page, '/#/?b=rev&c=3&view=english&weave=off', { variants: 'english' }, 2, 3);
  const brace = page.locator('[data-reader] [data-verse="2"] [data-brace]').first();
  await expect(brace).toBeVisible();
  await brace.locator('[data-witness]').first().click();
  await expect(page.getByRole('dialog', { name: 'Variant reading' })).toBeVisible();
});

test('Ezra 3 in Hebrew, John 3 in Greek and the Verse by verse layout draw letters', async ({ page }) => {
  // Hebrew: each letter before the first Hebrew word under its phrase, in a right-to-left line
  await open(page, '/#/?b=ezr&c=3&view=greek&weave=off', { layout: 'paragraph' }, 11, 4);
  const hebrew = await lettersAndWords(page, 11);
  expect(hebrew.map((p) => p.word)).toEqual(['וַֽ֠יַּעֲנוּ', 'ט֔וֹב', 'הֵרִיעוּ֩', 'עַ֖ל'].map((w) => /^[\p{L}\p{M}\p{N}]+/u.exec(w)![0]));
  for (const { word, glyph, box } of hebrew) {
    // read right to left: the letter stands at the word's right
    expect(glyph.left - box.right, word).toBeGreaterThanOrEqual(-0.5);
    expect(glyph.left - box.right, word).toBeLessThanOrEqual(4);
  }

  // Greek
  await page.goto('/#/?b=jhn&c=3&view=greek&weave=off');
  await expect(page.locator('[data-reader] [data-verse="16"] [data-xref]')).toHaveCount(3);
  expect((await lettersAndWords(page, 16)).map((p) => p.word)).toEqual(['Οὕτως', 'υἱὸν', 'πᾶς']);

  // Verse by verse
  await keep(page, { layout: 'verse' });
  await page.goto('/#/?b=ezr&c=3&view=english&weave=off');
  await page.reload();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-layout', 'verse');
  await expect(page.locator('[data-reader] [data-verse="11"] [data-xref]')).toHaveCount(4);
  const lines = await lettersAndWords(page, 11);
  expect(lines.map((p) => p.word)).toEqual(['sang', 'He', 'great', 'foundation']);
  await page.locator('[data-reader] [data-verse="10"]').scrollIntoViewIfNeeded();
  await shot(page, 'cross-references-letters');
});
