// The Reader's switch English | Weave | Greek (mw-5r3p30.651): with the Weave on, English is plain English, Weave the woven English and Greek the Greek;
// a long press on Weave flips the woven text between the English and the Greek word order and says which in a toast, and the order survives a reload.
// With the Weave Off the switch is English | Greek. At 390x844 and 844x390.
import { expect, test, type Page } from '@playwright/test';
import { holdFor } from '../support/hold';
import { shot } from './shot';
import { handleClicksLate } from './late-clicks';
import { openUnlocked } from './unlocked';

const SIZES = [
  { name: 'upright', size: { width: 390, height: 844 } },
  { name: 'sideways', size: { width: 844, height: 390 } },
];

test.beforeEach(async ({ page }) => {
  await page.clock.install();
});

// One scroll to a verse is not a place on a loaded host: the weave and the fonts arrive late and the lines above it change height (verse 13 on top where 12 was wanted,
// mw-fnvjof.17.335). The verse is put on top again at every look until two looks in a row find it there with nothing left to move.
async function holdOnTop(page: Page, verse: number) {
  const putOnTop = () =>
    page.evaluate((n) => {
      const box = document.querySelector<HTMLElement>('main[data-reader]')!;
      const gap = document.querySelector(`[data-verse="${n}"]`)!.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
      if (Math.abs(gap) > 1) box.scrollTop += gap;
      return Math.round(gap);
    }, verse);
  let steady = 0;
  await expect
    .poll(async () => {
      const gap = await putOnTop();
      steady = gap === 0 && (await topVerse(page)) === verse ? steady + 1 : 0;
      return steady >= 2 ? 'on top and still' : `looked ${steady} times, the gap was ${gap}`;
    }, { message: `verse ${verse} is on top and the page has stopped moving` })
    .toBe('on top and still');
}

const choice = (page: Page, name: string) => page.getByRole('group', { name: 'Language', exact: true }).getByRole('button', { name, exact: true });

// holdFor presses where the box was when it read it. A page just opened lays its header and chip rows out a little after the first verse is drawn (more so on a loaded host and
// sideways), so a press is made only once the box has stood in one place for two reads in a row.
async function settledBox(page: Page, name: string) {
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await choice(page, name).boundingBox());
      const same = now === last;
      last = now;
      return same;
    })
    .toBe(true);
}

for (const { name, size } of SIZES) {
  test(`the switch is English | Weave | Greek and a long press on Weave flips the word order, ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await openUnlocked(page);
    await page.goto('/#/?b=rom&c=8&weave=solid');
    const verse1 = page.locator('[data-verse="1"] [data-text]');
    await expect(verse1).toBeVisible();

    // the Weave is on: three choices, Weave chosen, the Greek of his words in the English
    const group = page.getByRole('group', { name: 'Language', exact: true });
    await expect(group.getByRole('button')).toHaveText(['English', 'Weave', 'Greek']);
    await expect(choice(page, 'Weave')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-verse="1"] [data-woven]').first()).toBeVisible();
    await expect(verse1).toHaveText(/^Therefore there is now no condemnation/);
    const box = await group.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(size.width + 0.5);
    for (const label of ['English', 'Weave', 'Greek']) {
      const b = await choice(page, label).boundingBox();
      expect(b!.height).toBeGreaterThanOrEqual(43.5);
      expect(b!.width).toBeGreaterThanOrEqual(43.5);
    }
    await shot(page, `weave-switch-weave-${name}`);

    // English is plain English
    await choice(page, 'English').click();
    await expect(choice(page, 'English')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-verse="1"] [data-woven]')).toHaveCount(0);
    await expect(verse1).toHaveText(/^Therefore there is now no condemnation/);
    await shot(page, `weave-switch-english-${name}`);

    // Greek is the Greek
    await choice(page, 'Greek').click();
    await expect(choice(page, 'Greek')).toHaveAttribute('aria-pressed', 'true');
    await expect(verse1).toHaveText(/^Οὐδὲν ἄρα νῦν/);

    // Weave brings the woven text back; a long press on it flips to the Greek word order and says so
    await choice(page, 'Weave').click();
    await expect(page.locator('[data-verse="1"] [data-woven]').first()).toBeVisible();
    await holdFor(page, choice(page, 'Weave'), 700);
    const toast = page.getByRole('status').filter({ hasText: 'Greek word order' });
    await expect(toast).toBeVisible();
    const toastBox = await toast.boundingBox();
    expect(toastBox!.x).toBeGreaterThanOrEqual(0);
    expect(toastBox!.x + toastBox!.width).toBeLessThanOrEqual(size.width + 0.5);
    await expect(verse1).toHaveText(/^no Therefore there is now condemnation/);
    await expect(choice(page, 'Weave')).toHaveAttribute('aria-pressed', 'true');
    await shot(page, `weave-switch-greek-order-${name}`);
    await page.clock.runFor(3000);
    await expect(toast).toHaveCount(0);

    // the order is kept across a reload; a second long press puts the English order back
    await page.reload();
    await expect(verse1).toHaveText(/^no Therefore there is now condemnation/);
    await settledBox(page, 'Weave');
    await holdFor(page, choice(page, 'Weave'), 700);
    await expect(page.getByRole('status').filter({ hasText: 'English word order' })).toBeVisible();
    await expect(verse1).toHaveText(/^Therefore there is now no condemnation/);
  });

  test(`plain English is kept across a reload, ${name}`, async ({ page }) => {
    // each press is handled 1.5 s late, as a loaded host can: the reload must wait for the choice's aria-pressed (shown once the write landed)
    await handleClicksLate(page, '[aria-label="Language"] button');
    await page.setViewportSize(size);
    await openUnlocked(page);
    await page.goto('/#/?b=rom&c=8&weave=solid');
    await expect(page.locator('[data-verse="1"] [data-woven]').first()).toBeVisible();
    await choice(page, 'English').click();
    await expect(choice(page, 'English')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-verse="1"] [data-woven]')).toHaveCount(0);
    await page.reload();
    await expect(choice(page, 'English')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-verse="1"] [data-woven]')).toHaveCount(0);
  });

  test(`with the Weave off the switch is English | Greek, ${name}`, async ({ page }) => {
    await page.setViewportSize(size);
    await openUnlocked(page);
    await page.goto('/#/?b=rom&c=8&weave=off');
    await expect(page.locator('[data-verse="1"] [data-text]')).toBeVisible();
    await expect(page.getByRole('group', { name: 'Language', exact: true }).getByRole('button')).toHaveText(['English', 'Greek']);
    await shot(page, `weave-switch-off-${name}`);
  });
}

// Switching the mode keeps the verse that is on top (mw-5r3p30.863): each mode sets a verse at its own height, so a number of pixels is not a place. His Acts 18, Weave at verse 14
// went to Greek at verse 11. The first verse whose top is at or below the reading box's top is the place; it must be the same verse after each switch, within the 8 px gap
// useBringVerse leaves.
test('switching the mode keeps the verse that is on top, Acts 18', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openUnlocked(page);
  await page.goto('/#/?b=act&c=18&weave=solid');
  await expect(page.locator('[data-verse="14"] [data-text]')).toBeVisible();

  // the box is scrolled so verse 14 is the first verse at its top
  const topOf = (verse: number) =>
    page.evaluate((n) => {
      const box = document.querySelector<HTMLElement>('main[data-reader]')!;
      return document.querySelector(`[data-verse="${n}"]`)!.getBoundingClientRect().top - box.getBoundingClientRect().top;
    }, verse);
  const firstVerse = () =>
    page.evaluate(() => {
      const box = document.querySelector<HTMLElement>('main[data-reader]')!;
      const top = box.getBoundingClientRect().top;
      const el = [...document.querySelectorAll<HTMLElement>('[data-verse]')].find((v) => v.getBoundingClientRect().top >= top);
      return Number(el?.dataset.verse);
    });
  // A late layout (a font arriving, a line drawn again) can move the lines above verse 14 after one scroll and leave verse 15 on top on a loaded host, so the box is scrolled
  // again until verse 14 holds, the way useBringVerse settles a verse.
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(async () => {
      await page.evaluate(() => {
        const box = document.querySelector<HTMLElement>('main[data-reader]')!;
        const el = document.querySelector('[data-verse="14"]')!;
        box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
      });
      return firstVerse();
    })
    .toBe(14);
  await shot(page, 'weave-switch-place-weave');

  for (const label of ['Greek', 'Weave', 'English']) {
    await choice(page, label).click();
    await expect(choice(page, label)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => Math.abs((await topOf(14)) - 8)).toBeLessThanOrEqual(8);
    expect(await firstVerse()).toBe(14);
    if (label === 'Greek') await shot(page, 'weave-switch-place-greek');
  }
});

// Turning Variants on or off keeps the verse that is on top (mw-9ji6ek0.45): the braces come into the text and leave it, every line reflows, and the place is a verse, not a number of
// pixels. His Romans 16, Variants On with the tail of verse 15 at the top went to verse 17 with Variants Off.
test('turning Variants on and off keeps the verse that is on top, Romans 16, in English, Weave and Greek', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openUnlocked(page);
  await page.goto('/#/?b=rom&c=16&weave=solid');
  await expect(page.locator('[data-verse="10"] [data-text]')).toBeVisible();
  // The address's weave=solid is written into the settings after the Reader opens, and until it lands the switch has no Weave choice and a tap on English is made with the Weave Off:
  // the write that follows then turns the Weave on over it and English is not pressed (8 of 340 runs on a loaded host, mw-fnvjof.17.342). The Weave choice is the sign it has landed.
  await expect(choice(page, 'Weave')).toBeVisible();
  const chip = page.getByRole('button', { name: /^Variants,/ });
  const firstVerse = () =>
    page.evaluate(() => {
      const box = document.querySelector<HTMLElement>('main[data-reader]')!;
      const top = box.getBoundingClientRect().top;
      const el = [...document.querySelectorAll<HTMLElement>('[data-verse]')].find((v) => v.getBoundingClientRect().top >= top - 1);
      return Number(el?.dataset.verse);
    });
  for (const label of ['English', 'Weave', 'Greek']) {
    await choice(page, label).click();
    await expect(choice(page, label)).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => (document.querySelector<HTMLElement>('main[data-reader]')!.scrollTop = 0));
    // one scroll is not a place on a loaded host (the weave and the fonts arrive late and move the lines above verse 15, mw-fnvjof.17.335): put it on top until the page stops moving
    await holdOnTop(page, 15);
    // Variants goes on, off, on: verse 15 is first at the top after each
    for (const on of ['true', 'false', 'true']) {
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', on);
      await expect.poll(firstVerse).toBe(15);
    }
    await shot(page, `weave-switch-variants-${label.toLowerCase()}`);
    // leave Variants Off for the next view
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
  }
});

// At the chapter's top the heading stays in view when Variants is turned on or off, as it does for a switch of the mode (mw-5r3p30.863).
test('turning Variants on at the top of the chapter leaves the heading in view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openUnlocked(page);
  await page.goto('/#/?b=rom&c=16');
  await expect(page.locator('[data-verse="1"] [data-text]')).toBeVisible();
  const chip = page.getByRole('button', { name: /^Variants,/ });
  for (const on of ['true', 'false']) {
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', on);
    expect(await page.evaluate(() => document.querySelector<HTMLElement>('main[data-reader]')!.scrollTop)).toBe(0);
  }
});

// Turn pages keeps its own anchor (src/reader/usePages.ts): Variants turned on or off re-cuts the pages, and the page he is on still holds the verse it began with, with no scrolling of the box.
test('Turn pages keeps its own anchor when Variants is turned on and off', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openUnlocked(page);
  await page.goto('/');
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('lampas');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('settings', 'readwrite');
          tx.objectStore('settings').put({ key: 'readingMode', value: 'pages' });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
  );
  await page.goto('/#/?b=rom&c=16');
  await page.reload();
  await expect(page.locator('[data-reader]')).toHaveAttribute('data-paging', 'pages');
  await expect(page.locator('[data-place-line]')).toHaveText(/Page 1 of \d+$/);
  const chip = page.getByRole('button', { name: /^Variants,/ });
  const scrollTop = () => page.evaluate(() => document.querySelector<HTMLElement>('main[data-reader]')!.scrollTop);
  // the verses that begin inside the reading box as it stands: the page he is on
  const onPage = () =>
    page.evaluate(() => {
      const b = document.querySelector<HTMLElement>('[data-reader]')!.getBoundingClientRect();
      return Array.from(document.querySelectorAll<HTMLElement>('[data-reader] [data-verse]'))
        .filter((v) => {
          const r = v.getClientRects()[0];
          return r && r.left >= b.left - 1 && r.right <= b.right + 1;
        })
        .map((v) => Number(v.dataset.verse));
    });
  await expect.poll(async () => (await onPage())[0]).toBe(1); // not one look: 'Page 1 of 1' is met before a verse is laid on the page (mw-fnvjof.17.558)
  for (const on of ['true', 'false']) {
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', on);
    await expect.poll(async () => (await onPage()).includes(1)).toBe(true);
    expect(await scrollTop()).toBe(0);
  }
});

// The layout and the section headings reach an open Reader (a change by the tutor, or in Settings in another window) and lay every line again: the verse on top stays on top.
test('the layout changed under an open Reader keeps the verse that is on top', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openUnlocked(page);
  await page.goto('/#/?b=rom&c=16');
  await expect(page.locator('[data-verse="10"] [data-text]')).toBeVisible();
  await holdOnTop(page, 12);
  const firstVerse = () =>
    page.evaluate(() => {
      const box = document.querySelector<HTMLElement>('main[data-reader]')!;
      const top = box.getBoundingClientRect().top;
      const el = [...document.querySelectorAll<HTMLElement>('[data-verse]')].find((v) => v.getBoundingClientRect().top >= top - 1);
      return Number(el?.dataset.verse);
    });
  await expect.poll(firstVerse).toBe(12);
  const other = await context.newPage();
  await other.goto('/#/settings?setting=layout');
  await other.getByRole('button', { name: 'Paragraph', exact: true }).click();
  await expect(page.locator('main[data-reader]')).toHaveAttribute('data-layout', 'paragraph');
  await expect.poll(firstVerse).toBe(12);
  await other.getByRole('button', { name: 'Verse by verse', exact: true }).click();
  await expect(page.locator('main[data-reader]')).toHaveAttribute('data-layout', 'verse');
  await expect.poll(firstVerse).toBe(12);
});

// What a fixed sleep before a check stood for: the lines have been laid again and have stopped moving. Two animation frames pass between looks, and the Reader's height, its scroll place
// and the verse on top must be the same for three looks in a row, with that verse the one expected, before the check is passed (the Reader restores the place after a reflow, in a frame).
async function stillOnTop(page: Page, verse: number) {
  let last = '';
  let steady = 0;
  await expect
    .poll(
      async () => {
        const now = await page.evaluate(
          () =>
            new Promise<string>((done) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  const box = document.querySelector<HTMLElement>('main[data-reader]')!;
                  const top = box.getBoundingClientRect().top;
                  const el = [...document.querySelectorAll<HTMLElement>('[data-verse]')].find((v) => v.getBoundingClientRect().top >= top - 1);
                  done(`${Math.round(box.scrollHeight)}/${Math.round(box.scrollTop)}/${el?.dataset.verse}`);
                }),
              ),
            ),
        );
        steady = now === last ? steady + 1 : 0;
        last = now;
        return steady >= 3 ? `verse ${last.split('/')[2]} on top and still` : `looked ${steady} times in a row alike (${now})`;
      },
      { message: `verse ${verse} is on top and the lines have stopped moving` },
    )
    .toBe(`verse ${verse} on top and still`);
}

// Text size and Font reach an open Reader at the root (src/appearance/appearanceSync.ts: html's --lp-scale and --lp-font-english), a change by the tutor or in Settings in another window,
// and every line is laid again at its new size: the verse on top stays on top (mw-9ji6ek0.46). A number of pixels is not a place.
test.describe('Text size, Font, the weave’s Grammar and the Immersive reader changed under an open Reader keep the verse that is on top', () => {
  const firstVerse = (page: Page) =>
    page.evaluate(() => {
      const box = document.querySelector<HTMLElement>('main[data-reader]')!;
      const top = box.getBoundingClientRect().top;
      const el = [...document.querySelectorAll<HTMLElement>('[data-verse]')].find((v) => v.getBoundingClientRect().top >= top - 1);
      return Number(el?.dataset.verse);
    });
  async function openAt12(page: Page, hash = '/#/?b=rom&c=16') {
    await page.setViewportSize({ width: 390, height: 844 });
    await openUnlocked(page);
    await page.goto(hash);
    await expect(page.locator('[data-verse="10"] [data-text]')).toBeVisible();
    // The chapter's lines are still laid when a one-shot scroll lands on a loaded host, so verse 12 is held on top until the page has stopped moving; only then do the changes under test begin.
    await holdOnTop(page, 12);
  }

  test('Text size', async ({ page }) => {
    await openAt12(page);
    // what the tutor's change does to the page: applyTextSize writes --lp-scale on html and nothing else reaches the Reader
    for (const scale of ['1.6', '0.85', '1']) {
      await page.evaluate((s) => document.documentElement.style.setProperty('--lp-scale', s), scale);
      await stillOnTop(page, 12);
    }
    await shot(page, 'weave-switch-text-size');
  });

  test('Font', async ({ page }) => {
    await openAt12(page);
    // what the tutor's change does to the page: applyFont writes --lp-font-english on html (the English faces follow it) and nothing else reaches the Reader
    const stacks = [
      '"Atkinson Hyperlegible", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      '"Lexend", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      '"Literata", Georgia, "Noto Serif", "Times New Roman", serif',
    ];
    for (const stack of stacks) {
      await page.evaluate((s) => document.documentElement.style.setProperty('--lp-font-english', s), stack);
      await page.evaluate(() => document.fonts.ready);
      await stillOnTop(page, 12);
    }
    await shot(page, 'weave-switch-font');
  });

  // A font that arrives after the Reader has stopped settling (a loaded host, a slow phone: the face is fetched the first time it is used) lays the lines again, and the verse on top
  // must stay on top then too (mw-fnvjof.17.159). The font files are held back longer than the settle, so the reflow comes after it.
  test('Font arriving late', async ({ page }) => {
    await page.route('**/*.woff2', async (route) => {
      // a real-time wait: the font file is held back past the Reader's settle, which runs on the page's own clock
      await new Promise((r) => setTimeout(r, 2500));
      await route.continue();
    });
    await openAt12(page);
    for (const stack of ['"Atkinson Hyperlegible", ui-sans-serif, sans-serif', '"Lexend", ui-sans-serif, sans-serif']) {
      await page.evaluate((s) => document.documentElement.style.setProperty('--lp-font-english', s), stack);
      await page.evaluate(() => document.fonts.ready);
      // a real-time wait: a window in which nothing must happen, the late reflow after the font is in must not move the verse
      await page.waitForTimeout(500);
      await expect.poll(() => firstVerse(page)).toBe(12);
    }
  });

  // the rest of what the tutor can change under an open Reader and that lays its lines again: the weave's grammar dial and the Immersive reader, changed in Settings in another window
  for (const { key, group, buttons } of [
    { key: 'weaveGrammar', group: 'Grammar', buttons: ['Solid', 'Any'] },
    { key: 'immersiveReader', group: 'Immersive reader', buttons: ['On', 'Off'] },
  ]) {
    test(group, async ({ page, context }) => {
      await openAt12(page, '/#/?b=rom&c=16&weave=solid');
      const other = await context.newPage();
      await other.goto(`/#/settings?setting=${key}`);
      const row = other.getByRole('group', { name: group, exact: true });
      for (const name of buttons) {
        await row.getByRole('button', { name, exact: true }).click();
        await expect(row.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
        await stillOnTop(page, 12);
      }
    });
  }
});

// A word he is learning draws its English hint under its Greek (src/reader/VerseText.tsx), so its line is taller. A word that gains or loses that hint under an open Reader (the tutor
// or Words, in another window, puts it on his learning list or takes it off) lays the lines again: the verse on top stays on top (mw-5r3p30.994).
test('a word gaining or losing its hint line under an open Reader keeps the verse that is on top', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openUnlocked(page);
  await page.goto('/#/?b=rom&c=16&weave=solid%2Blearning');
  await expect(page.locator('[data-verse="10"] [data-text]')).toBeVisible();
  await holdOnTop(page, 12);
  const firstVerse = () =>
    page.evaluate(() => {
      const box = document.querySelector<HTMLElement>('main[data-reader]')!;
      const top = box.getBoundingClientRect().top;
      const el = [...document.querySelectorAll<HTMLElement>('[data-verse]')].find((v) => v.getBoundingClientRect().top >= top - 1);
      return Number(el?.dataset.verse);
    });
  const hints = () => page.locator('[data-reader] [data-verse] [data-hint]').count();
  await expect.poll(firstVerse).toBe(12);
  const before = await hints();

  // Words in another window: a tap on a solid word makes it learning (a hint line under it where the text has it); a tap on a learning word asks to drop it, which takes the hint off
  const other = await context.newPage();
  await other.setViewportSize({ width: 390, height: 844 });
  await other.goto('/#/words');
  const solid = other.locator('button[data-lemma][data-state="solid"]');
  await expect(solid.first()).toBeVisible();
  const lemmas = await solid.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.lemma!));
  for (const lemma of lemmas) await other.locator(`button[data-lemma="${lemma}"]`).click();
  await expect.poll(hints).toBeGreaterThan(before);
  await stillOnTop(page, 12);
  await shot(page, 'weave-switch-hints-gained');

  const learning = other.locator('button[data-lemma][data-state="learning"]');
  const now = await learning.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.lemma!));
  for (const lemma of now) {
    await other.locator(`button[data-lemma="${lemma}"]`).click();
    await other.getByRole('button', { name: /^Drop/ }).click();
  }
  await expect.poll(hints).toBe(0);
  await stillOnTop(page, 12);
});

// The verse on top: the first verse whose top is at or below the reading box's top.
const topVerse = (page: Page) =>
  page.evaluate(() => {
    const box = document.querySelector<HTMLElement>('main[data-reader]')!;
    const top = box.getBoundingClientRect().top;
    const el = [...document.querySelectorAll<HTMLElement>('[data-verse]')].find((v) => v.getBoundingClientRect().top >= top - 1);
    return Number(el?.dataset.verse);
  });
