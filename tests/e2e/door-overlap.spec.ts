// tests/e2e/door-overlap.spec.ts — the floating ? does not sit over a foot button (mw-5r3p30.961, the Deputy's job 8 on 0.7.71: "in a Hard sounds lesson the round ? sits partly over the right end of the
// 'Next' button"). The ? is fixed at the Hand side's edge (src/AskTutor.tsx FloatingTutor, z-50, over everything), so a screen whose foot runs the full width must leave its room. Each case opens
// the screen at 390x844 on a licensed phone, once for each hand, scrolls the screen's box so the foot passes the ?'s height (the worst place), and compares boxes. A tap at the right (left) end of
// the button nearest the ? must reach the button, not the ?. The sibling of tutor-door.spec.ts, which mw-5r3p30.956 owns.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expectApartFromDoor } from './door-clear';
import {
  openAllLexicons,
  openAskForBook,
  openInLogosChooser,
  openPlacePicker,
  openReferenceCard,
  openReturnSheet,
  openSermonsSheet,
  openStartPlan,
  openEnglishWord,
  openVariantKey,
} from './door-layers';
import { asInstalledApp } from './installed';
import { openCheck, openDrillIt, openHebrewGuide, openLetterDrill, openShortDrill, openTryIt, openWriteIt } from './large-text-titles';
import { FLOATING } from './open-tutor';
import { holdFor } from '../support/hold';
import { holdMiddleAt } from '../support/settled';
import { shot } from './shot';
import { keepHand } from './tutor-door';
import { rowsAtLevels } from './greek-start';
import { openUnlocked } from './unlocked';
import { openVerseView } from './verse-view';

const VIEWPORT = { width: 390, height: 844 };
test.use({ viewport: VIEWPORT, hasTouch: true });

type Box = { x: number; y: number; width: number; height: number };
const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * Scrolls `box` as far as it will go toward putting `button`'s middle at the ?'s middle, the place a foot button is most likely to be under it, and holds it there until two looks in a row
 * agree (holdMiddleAt): one scroll is not a place while a font or a line arrives late, and a check made after it would read a button that is no longer at the ?'s height (mw-fnvjof.17.505).
 */
async function scrollToTheDoor(page: Page, box: Locator, button: Locator): Promise<void> {
  await holdMiddleAt(
    button,
    async () => {
      const door = (await page.locator(FLOATING).boundingBox())!;
      return door.y + door.height / 2;
    },
    box,
  );
}

/** Asserts no foot button's box meets the ?'s, with the foot at the ?'s height. */
async function expectClear(page: Page, box: Locator, names: string[]): Promise<void> {
  for (const name of names) {
    const button = box.getByRole('button', { name, exact: true });
    await button.scrollIntoViewIfNeeded();
    await scrollToTheDoor(page, box, button);
    const door = (await page.locator(FLOATING).boundingBox())!;
    const at = (await button.boundingBox())!;
    expect(overlaps(door, at), `the ? ${JSON.stringify(door)} is over ${name} ${JSON.stringify(at)}`).toBe(false);
  }
}

const HANDS = ['right', 'left'] as const;

for (const hand of HANDS) {
  test(`a Hard sounds lesson leaves the ? its room: the foot buttons are clear of it, ${hand}-handed, and a tap at the end nearest it reaches Next`, async ({ page }) => {
    await openUnlocked(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
    await keepHand(page, hand);
    await page.goto('/#/sounds?l=tapped-r&s=0');
    const lesson = page.getByTestId('sound-lesson');
    await expect(lesson.getByRole('heading', { name: 'Why it is hard for you', level: 2 })).toBeVisible();
    await expect(page.locator(FLOATING)).toBeVisible();

    // every step of the lesson: the first (Next alone), the middle (Previous and Next) and the last (Previous and Done)
    for (let step = 0; step < 7; step += 1) {
      await expect(lesson.getByTestId('sound-step')).toHaveText(`Step ${step + 1} of 7`);
      const last = step === 6;
      await expectClear(page, lesson, step === 0 ? ['Next'] : last ? ['Previous', 'Done'] : ['Previous', 'Next']);
      if (last) break;
      // a tap at Next's end nearest the ? moves on, so it was Next that was under the finger
      const next = lesson.getByRole('button', { name: 'Next', exact: true });
      await next.scrollIntoViewIfNeeded();
      await scrollToTheDoor(page, lesson, next);
      const at = (await next.boundingBox())!;
      const x = hand === 'right' ? at.x + at.width - 3 : at.x + 3;
      await page.touchscreen.tap(x, at.y + at.height / 2);
      await expect(lesson.getByTestId('sound-step')).toHaveText(`Step ${step + 2} of 7`);
    }
    await shot(page, `door-overlap-${hand}`);
  });
}

test('the Hebrew ayin lesson (the Deputy’s screen) leaves the ? clear of Next at its first step', async ({ page }) => {
  await openUnlocked(page);
  await page.goto('/#/sounds?l=hebrew-ayin&s=0');
  const lesson = page.getByTestId('sound-lesson');
  await expect(lesson.getByTestId('sound-step')).toHaveText(/^Step 1 of /);
  await expect(page.locator(FLOATING)).toBeVisible();
  await expectClear(page, lesson, ['Next']);
});

// ---- the answer buttons of a question card (mw-5r3p30.981): Drill it, the short drill, Check and Try it draw GrammarCard's choices in a scroll box under the ? ----

/** The scroll box a locator stands in: its nearest ancestor that scrolls in y. */
const scrollBoxOf = (inside: Locator): Locator => inside.locator('xpath=ancestor::div[contains(@class,"overflow-y-auto")][1]');

/** Puts settings in the app's store through raw IndexedDB, as the app wrote them, and reloads so the app reads them. */
async function keepSettings(page: Page, values: Record<string, string>): Promise<void> {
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
  await page.reload();
}

const CARDS = [
  { name: 'Drill it', open: (page: Page) => openDrillIt(page, 'The noun') },
  { name: 'the short drill', open: openShortDrill },
  { name: 'Check', open: openCheck },
  { name: 'Try it', open: openTryIt },
];

const CONDITIONS = [
  { name: '390x844', size: { width: 390, height: 844 }, textSize: '100' },
  { name: '360x640', size: { width: 360, height: 640 }, textSize: '100' },
  { name: '390x844, text size 160', size: { width: 390, height: 844 }, textSize: '160' },
];

const QUESTIONS = 3;

for (const { name: card, open } of CARDS) {
  for (const { name: where, size, textSize } of CONDITIONS) {
    for (const hand of HANDS) {
      test(`${card} leaves the ? its room at ${where}, ${hand}-handed: no answer button is under it and a tap at the end nearest it chooses`, async ({ page }) => {
        test.setTimeout(180_000);
        await page.setViewportSize(size);
        await openUnlocked(page);
        await page.goto('/');
        await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
        await keepSettings(page, { hand, textSize });
        const screen = await open(page);
        await expect(page.locator(FLOATING)).toBeVisible();

        for (let question = 0; question < QUESTIONS; question += 1) {
          // a full parsing is steps one after the other: each step's buttons are checked, and a tap goes on or ends the question
          for (let step = 0; step < 8; step += 1) {
            const options = screen.locator('[data-option]:not(:disabled)');
            await expect(options.first()).toBeVisible();
            const box = scrollBoxOf(options.first());
            const count = await options.count();
            let nearest = { index: 0, edge: hand === 'right' ? -Infinity : Infinity };
            for (let i = 0; i < count; i += 1) {
              const button = options.nth(i);
              await button.scrollIntoViewIfNeeded();
              await scrollToTheDoor(page, box, button);
              const door = (await page.locator(FLOATING).boundingBox())!;
              const at = (await button.boundingBox())!;
              const label = (await button.textContent()) ?? '';
              expect(overlaps(door, at), `the ? ${JSON.stringify(door)} is over ${label} ${JSON.stringify(at)}`).toBe(false);
              const edge = hand === 'right' ? at.x + at.width : at.x;
              if (hand === 'right' ? edge > nearest.edge : edge < nearest.edge) nearest = { index: i, edge };
            }
            // the button that reaches furthest toward the ?, with the foot at the ?'s height, is tapped at its end nearest the ?
            const target = options.nth(nearest.index);
            const label = (await target.textContent()) ?? '';
            await target.scrollIntoViewIfNeeded();
            await scrollToTheDoor(page, box, target);
            const at = (await target.boundingBox())!;
            const before = (await screen.getByTestId('parse-step').count()) ? await screen.getByTestId('parse-step').textContent() : null;
            await page.touchscreen.tap(hand === 'right' ? at.x + at.width - 3 : at.x + 3, at.y + at.height / 2);
            await expect
              .poll(
                async () =>
                  (await screen.locator('[data-option][data-result]').count()) > 0 ||
                  (before !== null && (await screen.getByTestId('parse-step').textContent()) !== before),
                { message: `a tap at the end of ${label} nearest the ? chose it` },
              )
              .toBe(true);
            if ((await screen.locator('[data-option][data-result]').count()) > 0) break;
          }
          const next = screen.getByTestId(/-next$/);
          await expect(next).toBeVisible();
          const foot = (await next.boundingBox())!;
          expect(overlaps((await page.locator(FLOATING).boundingBox())!, foot), 'the ? is over the foot button').toBe(false);
          await next.click();
          if (!(await screen.locator('[data-option]').first().isVisible().catch(() => false))) break;
        }
        await shot(page, `door-overlap-${card.replaceAll(' ', '-')}-${where.replaceAll(/[ ,]/g, '-')}-${hand}`);
      });
    }
  }
}

// ---- a sheet's or a dock's handle row (mw-fnvjof.17.497): the ? stands over Close, Done, Split, Zoom in and Zoom out at some heights and widths, so one rule keeps it clear of them ----
// Each case opens the sheet or the dock at 390x844 and 844x390, once for each hand, in the installed app's layout, and compares the box of every button of its handle row (and the strip's Zoom
// buttons) with the box of the ?, then taps the one nearest the ?.

const SIZES = [
  { name: '390x844', size: { width: 390, height: 844 } },
  { name: '844x390', size: { width: 844, height: 390 } },
];

/** Opens the app as the installed one, in the hand, at the size, with `settings` kept; the page then stands at '/'. */
async function openApp(page: Page, size: { width: number; height: number }, hand: 'right' | 'left', settings: Record<string, string> = {}): Promise<void> {
  await asInstalledApp(page);
  await page.setViewportSize(size);
  await openUnlocked(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Romans 8', level: 1 })).toBeVisible();
  await keepSettings(page, { hand, ...settings });
  await keepHand(page, hand);
}

for (const { name: where, size } of SIZES) {
  for (const hand of HANDS) {
    test.describe(`${where}, ${hand}-handed`, () => {
      for (const fraction of ['0.35', '0.41', '0.5']) {
        test(`the Reader's dock at ${fraction} of the box: Close is clear of the ? and a tap on it closes the dock`, async ({ page }) => {
          await openApp(page, size, hand, { readerSplit: 'on', splitSize: fraction });
          await page.goto('/#/?b=mrk&c=12');
          await page.reload();
          await expect(page.getByRole('heading', { name: 'Mark 12', level: 1 })).toBeVisible();
          const dock = page.locator('[data-dock]');
          await expect(dock).toBeVisible();
          const close = page.locator('[data-dock-handle]').getByRole('button', { name: 'Close', exact: true });
          await expectApartFromDoor(page, close, 'Close of the dock', hand);
          await shot(page, `door-overlap-dock-${where}-${hand}-${fraction}`);
          const at = (await close.boundingBox())!;
          await page.touchscreen.tap(hand === 'right' ? at.x + at.width - 3 : at.x + 3, at.y + at.height / 2);
          await expect(dock).toHaveCount(0);
        });
      }

      for (const fraction of ['default', '0.37', '0.5', '0.8']) {
        test(`the Timeline dock at ${fraction === 'default' ? 'the size it opens at' : `${fraction} of the box`}: Whole Bible, Close, Zoom out and Zoom in are clear of the ?`, async ({ page }) => {
          await openApp(page, size, hand, { readerSplit: 'on', splitTimeline: 'on', ...(fraction === 'default' ? {} : { splitSize: fraction }) });
          await page.goto('/#/?b=isa&c=1');
          await page.reload();
          const strip = page.locator('[data-timeline-strip]');
          await expect(strip).toHaveAttribute('data-timeline-loaded', '');
          await expect(strip.getByRole('button', { name: 'Zoom in', exact: true })).toBeVisible();
          const handle = page.locator('[data-dock-handle]');
          for (const [row, name] of [[handle, 'Whole Bible'], [handle, 'Close'], [strip, 'Zoom out'], [strip, 'Zoom in']] as const) {
            await expectApartFromDoor(page, row.getByRole('button', { name, exact: true }), `${name} of the Timeline dock`, hand);
          }
          await shot(page, `door-overlap-timeline-${where}-${hand}-${fraction}`);
        });
      }

      test('the map in the dock: Close is clear of the ?', async ({ page }) => {
        await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#e8dcc0"/></svg>' }));
        await openApp(page, size, hand, { readerSplit: 'on', splitMap: 'gen|14|biblemapper|BattleAtValleyOfSiddim', splitSize: '0.41' });
        await page.goto('/#/?b=gen&c=14');
        await page.reload();
        await expect(page.locator('[data-dock]')).toBeVisible();
        const close = page.locator('[data-dock-handle]').getByRole('button', { name: 'Close', exact: true });
        await expectApartFromDoor(page, close, 'Close of the map dock', hand);
        await shot(page, `door-overlap-map-dock-${where}-${hand}`);
      });

      test("the map's own sheet: Split and Close are clear of the ?", async ({ page }) => {
        await page.route(/^https:\/\/biblemapper\.com\//, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#e8dcc0"/></svg>' }));
        await openApp(page, size, hand);
        await page.goto('/#/?b=gen&c=14');
        await expect(page.locator('[data-verse="15"]')).toBeAttached();
        const view = await openVerseView(page, 15);
        await view.getByRole('button', { name: /^Maps · \d+$/ }).click();
        await page.getByRole('dialog', { name: 'Maps for Genesis 14:15' }).getByRole('button', { name: /The Battle at the Valley of Siddim/ }).click();
        const map = page.getByRole('dialog', { name: 'The Battle at the Valley of Siddim' });
        await expect(map).toBeVisible();
        for (const name of ['Split', 'Close']) await expectApartFromDoor(page, map.getByTestId('maps-handle').getByRole('button', { name, exact: true }), `${name} of the map's sheet`, hand);
        await shot(page, `door-overlap-map-sheet-${where}-${hand}`);
      });

      test("the Verse view's Split sheet 'Beside Isaiah 8': Done is clear of the ?", async ({ page }) => {
        await openApp(page, size, hand);
        await page.goto('/#/?b=isa&c=8');
        await expect(page.locator('[data-verse="8"]')).toBeAttached();
        const view = await openVerseView(page, 8);
        await view.getByRole('group', { name: 'Tools' }).getByRole('button', { name: 'Split', exact: true }).click();
        const sheet = page.getByRole('dialog', { name: 'Beside Isaiah 8' });
        await expect(sheet).toBeVisible();
        await expectApartFromDoor(page, sheet.getByRole('button', { name: 'Done', exact: true }), 'Done of Beside Isaiah 8', hand);
        await shot(page, `door-overlap-beside-isaiah-${where}-${hand}`);
        const at = (await sheet.getByRole('button', { name: 'Done', exact: true }).boundingBox())!;
        await page.touchscreen.tap(hand === 'right' ? at.x + at.width - 3 : at.x + 3, at.y + at.height / 2);
        await expect(sheet).toBeHidden();
      });

      test('Choose a book: Done is clear of the ?', async ({ page }) => {
        await openApp(page, size, hand);
        await page.goto('/#/?b=psa&c=23');
        await page.getByRole('heading', { name: 'Psalms 23', level: 1 }).getByRole('button').click();
        const picker = page.getByRole('dialog', { name: 'Choose a chapter' });
        await expect(picker).toBeVisible();
        await expectApartFromDoor(page, picker.getByRole('button', { name: 'Done', exact: true }), 'Done of Choose a book', hand);
        await shot(page, `door-overlap-choose-a-book-${where}-${hand}`);
      });
    });
  }
}

// ---- every other sheet that draws a DialogAskTutor (mw-fnvjof.17.510): the same check on the button of its header row ----
// mw-fnvjof.17.497 marked the header rows of All lexicons, Ask for a book, Share and the reference card by hand and no case opened them. Each row below opens one sheet or full-screen layer at both sizes
// and both hands and asks the ? to stand clear of the button of its header row (Done, Close, and Stop or Not now where the header has those), then a tap at the button's end nearest the ? takes it.
// SHEETS names, for each source file that draws a DialogAskTutor, the sheet it draws; EXEMPT names, with the reason, each file that has no header button to keep clear of.

interface SheetCase {
  /** The sheet, as the test names it. */
  name: string;
  /** The source file that draws its DialogAskTutor. */
  file: string;
  /** The label of the button of its header row. */
  button: string;
  /** Settings kept before the sheet is opened (the phone's hand is always kept). */
  settings?: Record<string, string>;
  /** The page's clock is installed before it opens (a spec that holds a press). */
  clock?: boolean;
  open: (page: Page) => Promise<Locator>;
  /** The sheet puts the ? away while it is open (it stands over a Talk, where the ? is already put away): the ? is not drawn, and the button still closes it. */
  noDoor?: boolean;
}

const LXX_FIXTURES = async (page: Page): Promise<void> => {
  await page.route('**/data-lxx/**', (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/data-lxx\//, '');
    return route.fulfill({ status: 200, contentType: 'application/json', body: readFileSync(`tests/fixtures/data-lxx/${path}`, 'utf8') });
  });
};

const SHEETS: SheetCase[] = [
  { name: 'All lexicons', file: 'src/library/AllLexiconsSheet.tsx', button: 'Done', open: openAllLexicons },
  { name: 'Ask for a book', file: 'src/library/AskForBook.tsx', button: 'Done', open: openAskForBook },
  {
    name: 'the Share sheet of the Verse view',
    file: 'src/ui/ShareSheet.tsx',
    button: 'Close',
    open: async (page) => {
      // a phone that can share: the Verse view's Share opens the sheet of pieces
      await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: () => Promise.resolve(), configurable: true }));
      await page.reload();
      await page.goto('/#/?c=8&view=english&weave=solid');
      await page.locator('[data-heading]', { hasText: 'Walking by the Spirit' }).getByRole('button').click();
      const view = page.getByRole('region', { name: 'Verse view' });
      await expect(view).toBeVisible();
      await view.getByRole('group', { name: 'Tools', exact: true }).getByRole('button', { name: 'Share', exact: true }).click();
      const sheet = page.getByRole('dialog', { name: /^Share / });
      await expect(sheet).toBeVisible();
      return sheet;
    },
  },
  { name: 'the card of a verse reference', file: 'src/markdown/ReferenceCard.tsx', button: 'Close', open: openReferenceCard },
  { name: 'the Logos chooser (In another book…)', file: 'src/library/InLogosChooser.tsx', button: 'Close', open: openInLogosChooser },
  { name: 'the Sermons sheet', file: 'src/sermons/SermonsSheet.tsx', button: 'Close', open: openSermonsSheet },
  {
    name: 'the English word sheet',
    file: 'src/reader/EnglishOnlySheet.tsx',
    button: 'Done',
    // a phone placed at the dial's 0 (Just English), where a tapped English word opens this small sheet; the app has placed this one already, so the dial is kept, not left to the start seam
    settings: Object.fromEntries(rowsAtLevels({ greek: 0 }).map(({ key, value }) => [key, value])),
    open: openEnglishWord,
  },
  { name: 'the key to the marks of a variant brace', file: 'src/reader/VariantKey.tsx', button: 'Done', open: openVariantKey },
  {
    name: 'the Variants filter sheet',
    file: 'src/reader/VariantFilterSheet.tsx',
    button: 'Done',
    clock: true,
    open: async (page) => {
      await page.goto('/#/?b=rev&c=10&weave=solid');
      const chip = page.getByRole('button', { name: /^Variants,/ });
      await expect(chip).toBeVisible();
      const sheet = page.getByRole('dialog', { name: 'Variants', exact: true });
      // the chips row is still getting its chips (New, Today) as the chapter comes in, and a press that begins on a chip that then moves is a drag, not a hold: press again until the sheet is up
      for (let press = 0; press < 4 && !(await sheet.isVisible()); press += 1) {
        await holdFor(page, chip, 700);
        await sheet.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
      }
      await expect(sheet).toBeVisible();
      return sheet;
    },
  },
  {
    name: "the RP 2026 sheet",
    file: 'src/reader/Rp2026Sheet.tsx',
    button: 'Done',
    settings: { rp2026English: 'on' },
    open: async (page) => {
      await page.goto('/#/?b=phm&c=1');
      await page.locator('[data-verse="1"] [data-text]').locator('[data-rp2026-mark]').click();
      const sheet = page.getByRole('dialog', { name: 'RP 2026: English from the 2026 Greek' });
      await expect(sheet).toBeVisible();
      return sheet;
    },
  },
  {
    name: 'Whose texts these are (the Septuagint)',
    file: 'src/reader/SeptuagintSources.tsx',
    button: 'Done',
    settings: { septuagint: 'on' },
    open: async (page) => {
      await LXX_FIXTURES(page);
      await page.goto('/#/?b=gen&c=1');
      await expect(page.locator('[data-verse="1"]')).toBeVisible();
      await page.locator('[data-reader-subtitle]').click();
      const sheet = page.getByRole('dialog', { name: 'Whose texts these are' });
      await expect(sheet).toBeVisible();
      return sheet;
    },
  },
  { name: 'Write it', file: 'src/handwriting/WriteItScreen.tsx', button: 'Done', open: openWriteIt },
  { name: 'the Hebrew guide', file: 'src/script/HebrewGuide.tsx', button: 'Done', noDoor: true, open: openHebrewGuide },
  { name: 'Start a listening plan', file: 'src/plan/StartPlan.tsx', button: 'Not now', open: openStartPlan },
  { name: 'Where did you get to?', file: 'src/plan/WhereDidYouGetTo.tsx', button: 'Not now', open: openReturnSheet },
  { name: 'Where are you in the plan?', file: 'src/plan/PlacePicker.tsx', button: 'Not now', open: (page) => openPlacePicker(page, 'where') },
  { name: 'the letter drill', file: 'src/LetterDrillScreen.tsx', button: 'Stop', open: openLetterDrill },
  { name: 'Drill it', file: 'src/DrillItScreen.tsx', button: 'Stop', open: (page) => openDrillIt(page, 'The noun') },
  { name: 'the short drill', file: 'src/PlanDrillScreen.tsx', button: 'Stop', open: openShortDrill },
  { name: 'Check', file: 'src/CheckSheet.tsx', button: 'Stop', open: openCheck },
  { name: 'Try it', file: 'src/TryItSheet.tsx', button: 'Stop', open: openTryIt },
];

/** The files the cases above and the rows of the sheet tests (the dock, the map, Beside Isaiah 8, Choose a book) already stand for, or that have no header button, each with the reason. */
const EXEMPT: Record<string, string> = {
  'src/AskTutor.tsx': 'defines DialogAskTutor',
  'src/tutor/sheetTalk.ts': 'a comment names it; the sheet that draws it is a case',
  'src/tutor/workTalk.ts': 'a comment names it; the screen that draws it is a case',
  'src/review/StudyThis.tsx': 'a comment names it; the Layer of src/review/StudyLayer.tsx draws it',
  'src/review/StudyLayer.tsx': 'its header button is the Back of the screen it was opened from, named by that screen (Back to Review, Back to the table): no Done or Close',
  'src/memorize/MemorizeControl.tsx': 'no header button: the sheet is a title, a list and a Done at its foot, over a backdrop',
  'src/plan/SendOff.tsx': 'no header button: the handle row holds only the grip; Go is in the body',
  'src/plan/ScreenshotRead.tsx': 'no header button: the handle row holds the title; Back to the choices is in the body',
  'src/ChapterPicker.tsx': 'the case "Choose a book: Done is clear of the ?" above',
  'src/reader/split/SplitChooser.tsx': "the case \"the Verse view's Split sheet 'Beside Isaiah 8'\" above",
  'src/maps/MapsFrame.tsx': "the case \"the map's own sheet\" above",
};

/** Every file under src/ that names DialogAskTutor, as grep -rl would list it. */
function filesNamingDoor(dir = 'src'): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesNamingDoor(path);
    return /\.tsx?$/.test(entry.name) && readFileSync(path, 'utf8').includes('DialogAskTutor') ? [path] : [];
  });
}

test('each file that draws a DialogAskTutor has a case above or a reason it needs none', () => {
  const stood = new Set([...SHEETS.map((c) => c.file), ...Object.keys(EXEMPT)]);
  expect(filesNamingDoor().filter((f) => !stood.has(f)), 'a file draws a DialogAskTutor and has no case in SHEETS or reason in EXEMPT').toEqual([]);
  const present = new Set(filesNamingDoor());
  expect([...stood].filter((f) => !present.has(f)), 'a case or an exemption names a file that no longer draws a DialogAskTutor').toEqual([]);
});

for (const { name: where, size } of SIZES) {
  for (const hand of HANDS) {
    test.describe(`${where}, ${hand}-handed: the header button of`, () => {
      for (const sheetCase of SHEETS) {
        test(`${sheetCase.name} (${sheetCase.file.replace(/^src\//, '')}): ${sheetCase.button} is clear of the ? and a tap on its end nearest the ? takes it`, async ({ page }) => {
          test.setTimeout(120_000);
          if (sheetCase.clock) await page.clock.install();
          await openApp(page, size, hand, sheetCase.settings);
          const sheet = await sheetCase.open(page);
          // the sheet slides in: the boxes are read once its animation ends (the Reading dot of a screenshot pulses for ever)
          await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)));
          const door = page.locator(FLOATING);
          const button = sheet.getByRole('button', { name: sheetCase.button, exact: true }).first();
          if (sheetCase.noDoor) {
            await expect(button).toBeVisible();
            await expect(page.locator('[data-floating-tutor]'), `the ? is put away while ${sheetCase.name} is open`).toHaveCount(0);
          } else {
            await expect(door).toBeVisible();
            const centre = (await door.boundingBox())!;
            expect(hand === 'right' ? centre.x + centre.width / 2 > size.width / 2 : centre.x + centre.width / 2 < size.width / 2, `the ? is on the ${hand} side`).toBe(true);
            await expectApartFromDoor(page, button, `${sheetCase.button} of ${sheetCase.name}`, hand);
          }
          await shot(page, `door-overlap-sheet-${sheetCase.name.replace(/\W+/g, '-').toLowerCase()}-${where}-${hand}`);
          const at = (await button.boundingBox())!;
          await page.touchscreen.tap(hand === 'right' ? at.x + at.width - 3 : at.x + 3, at.y + at.height / 2);
          await expect(button).toBeHidden();
        });
      }
    });
  }
}
