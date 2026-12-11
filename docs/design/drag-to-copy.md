# Drag to copy

The design of mw-fnvjof.17.418, written before the code and corrected to what was built. His words
(2026-12-10): "could I long press just like I did to start this but then could I drag up or down, so what I
long pressed on is either the ending or the beginning, and then when I let go it covers all of that; and if I
need it to roll down or up it should follow me but still keep track of how much I'm trying to copy; and
likewise if I try to go to the next chapter it should keep the copy"; and "make sure you are building these
features in reusable components that other things can use: think through what good Lego pieces are".

In one sentence: **hold a verse number, and without lifting drag to another verse; everything between the
two is marked as you go and copied when you let go.**

Contents: [The gesture](#the-gesture) · [What he sees](#what-he-sees-while-dragging) ·
[The scroll at the edge](#the-scroll-at-the-edge) · [Into the next chapter](#into-the-next-or-previous-chapter) ·
[Letting go](#letting-go) · [The views](#the-weave-the-hebrew-and-the-greek-views) ·
[One hand and two](#one-hand-and-two) · [Without dragging](#accessibility-a-way-without-dragging) ·
[Left out](#what-is-left-out) · [Lego pieces](#lego-pieces) · [Other holds](#the-other-places-a-hold-copies) ·
[Where it is proven](#where-it-is-proven)

<!-- toc -->

- [The gesture](#the-gesture)
- [What he sees while dragging](#what-he-sees-while-dragging)
- [The scroll at the edge](#the-scroll-at-the-edge)
- [Into the next or previous chapter](#into-the-next-or-previous-chapter)
- [Letting go](#letting-go)
- [The Weave, the Hebrew and the Greek views](#the-weave-the-hebrew-and-the-greek-views)
- [One hand and two](#one-hand-and-two)
- [Accessibility: a way without dragging](#accessibility-a-way-without-dragging)
- [What is left out](#what-is-left-out)
- [Lego pieces](#lego-pieces)
  - [`rangeBetween` — the range](#rangebetween--the-range)
  - [`createHold` — hold or scroll](#createhold--hold-or-scroll)
  - [`edgeSpeed` and `createEdgeScroller` — the scroll at the edge](#edgespeed-and-createedgescroller--the-scroll-at-the-edge)
  - [`itemAt`, `orderOf`, `markItems` — the items on the page](#itemat-orderof-markitems--the-items-on-the-page)
  - [`bindHold` — the hold on a page](#bindhold--the-hold-on-a-page)
  - [`bindDragSelect` and `useDragSelect` — all of it](#binddragselect-and-usedragselect--all-of-it)
  - [What stays in Lampas](#what-stays-in-lampas)
- [The other places a hold copies](#the-other-places-a-hold-copies)
- [Where it is proven](#where-it-is-proven)

<!-- /toc -->

## The gesture

Nothing he already does changes. A hold on a verse number is still half a second with the finger inside
10 px (`LONG_PRESS_MS`, `LONG_PRESS_SLOP_PX`), it still buzzes, copies that verse at once and raises the
row. What is new begins only if the finger then moves instead of lifting.

| The finger | What it is | What happens |
| --- | --- | --- |
| moves more than 10 px before half a second | the page's own scroll (or a chapter swipe) | as today; nothing is held or copied |
| lifts before half a second | a tap | the Verse view opens, as today |
| stays half a second | **the hold takes** | buzz; the verse is copied; the row comes up; the verse is marked in the text |
| then lifts without moving | a plain hold | exactly today's row, which now also has the mark |
| then moves more than 10 px, still down | **a drag** | the held verse is one end, the verse under the finger the other |
| lifts after a drag | the release | the range is copied and the row says so |

- **The held verse is the anchor; the finger is the other end; either direction.** Drag down from 7:25 to
  7:28 and the copy is 7:25-28. Drag up from 7:25 to 7:20 and it is 7:20-25. Come back onto the held verse
  and it is that verse alone again. The range is always whole verses.
- **A drag is told from a scroll by time, not by direction.** Before the hold takes, any movement belongs
  to the page and the press is let go for good. Once it has taken, the press is the drag's until the finger
  lifts: the page no longer scrolls under that finger. (How: a phone decides at touch-down whether a finger
  may scroll, so as the finger lands on a number that number is given a `touchmove` listener that is not
  passive. It does nothing until the hold takes; after that it calls `preventDefault` on every move, so the
  browser never starts a scroll and the moves keep arriving. A real-touch test holds this.)
- **A drag is told from the hold's row by movement.** Inside 10 px the finger has not moved: lifting gives
  the row as today. Past 10 px it is a drag, and stays one even if the finger comes back.
- The finger does not have to stay on the text. Over a heading, a margin or the gap between two paragraphs
  the nearest verse is the end; over the bars, or off the screen, the verse at that edge of the text is.
- While a finger is down in a hold the chapter swipe is off, and the click that ends a hold taps nothing.
- If the phone takes the press away mid-drag (a call, a system gesture), nothing is lost: the verse the
  hold copied is still on the clipboard and the row shows it.

## What he sees while dragging

His screenshot showed the row saying 'Copied Ezra 7:25' and **nothing marked in the text**. Now the text
itself says what is held.

- **The mark.** The words of every verse of the range have a soft wash of the accent colour behind them,
  as selected text has. It is there from the moment the hold takes, it grows and shrinks under the
  finger, and it stays for as long as the row is up, also after a tap on Paragraph, Pericope or Chapter,
  so each of those now shows how far it reached. It goes when the row goes. It is painted as a highlight
  behind the words, not as a box around the verse, so marking a verse moves no line.
- **The label.** While the finger is down in a drag the row gives way to one line that names the range so
  far, 'Ezra 7:25-28', then 'Ezra 7:25-8:3' once it has crossed the chapter end. It does not say 'Copied'
  yet, because it is not. It is named by the same code that names the copy, so with Jewish verse numbers
  or in the Septuagint it reads exactly as the 'Copied ...' line will.
- **The label keeps out from under the hand.** With the finger in the lower half of the screen it stands
  at the top, under the bars; with the finger in the upper half it stands where the row does.

```text
+----------------------------+
| Ezra 7:25-28               |
+----------------------------+
 24 ...no tribute, duty or
 toll on any of the priests.
 25#And you, Ezra, according#
 #to the wisdom of your God##
 26#If anyone does not keep##
 #the law of your God...#####
   Ezra Blesses God
 27#Blessed be the LORD,#####
 28#and who has shown me#(*)#
 favor before the king...
```

`#` is the wash, `(*)` the finger. After he lets go:

```text
 27#Blessed be the LORD,#####
 28#and who has shown me#####
+----------------------------+
| Copied Ezra 7:25-28        |
| Verse Paragraph ...  Share |
+----------------------------+
```

## The scroll at the edge

A range longer than the screen needs the page to move while the finger is down. With his type size four
verses of Ezra 7 are already more than a screen, so this is the common case, not the rare one.

- **Where.** The top and the bottom 72 px of the text box (never more than a quarter of it) are the zones.
- **How fast.** 90 px a second as the finger enters a zone, about two lines of text a second, slow enough
  to read the verse numbers going by; 900 px a second at the very edge and past it, about a screen in a
  second. Between the two it grows with the square of the depth, so the first half of the zone is gentle.
  These three numbers are provisional (`EDGE_DEFAULTS`).
- **The range follows by itself.** The finger rests, the text moves under it, and the verse that comes
  under the finger becomes the end, with no further movement.
- **It stops** the moment the finger leaves the zone, and a late frame never moves the text more than
  50 ms of scroll.
- **A hold that begins near an edge does not start a scroll.** The page scrolls only towards an edge the
  finger has moved towards since the hold: downward only when the finger is lower than where it began.

## Into the next or previous chapter

**Next: built.** The Reader shows one chapter. When the finger is still resting at the foot and the
chapter has run out, the next chapter of the same book is fetched and **drawn on under the chapter**,
below the chapter buttons: its title ('Ezra 8'), then its verses in the same layout, view and weave. The
scroll simply goes on into it, the range goes with it, and the label reads 'Ezra 7:27-8:2'. If that chapter
runs out too the one after is drawn on in the same way, as far as the end of the book.

```text
 28#...leaders of Israel to##
 #return with me.############

 [ < Ezra 6 ]    [ Ezra 8 > ]

 Ezra 8
 1#These are the family######
 #heads...###################
 2#from the descendants#(*)##
 3 of Shecaniah...
```

- **The chapter shown is still Ezra 7**: the title, the address, Back and the place line do not change, and
  nothing above the finger moves when the next chapter appears, because it is added at the very end.
- The drawn-on text is there to drag over and to show the mark, no more: it takes no tap and a screen
  reader does not read it as a second chapter.
- It stays while a range holds it (the finger down, or the row up) and goes once nothing holds it **and it
  is out of sight**, so taking it away never moves what he is looking at.
- The copy across a chapter end is the one a Pericope end already makes: one paragraph, each verse led by
  its number and the first verse of the new chapter by '8:1', the reference 'Ezra 7:27-8:2', and the link
  to the first verse.
- It does not run on into the next **book**: a copy is of one book.

**Previous: designed, not built.** Dragging up stops at the chapter's first verse. The design is the mirror
image: draw the previous chapter above verse 1 and, in the same frame, add its height to the scroll
position so the text under the finger stays still. It is left out of this story because text added *above*
moves every line of the page, and four parts of the Reader act on the scroll position (keeping the top
verse through a re-layout, the Immersive bars, the remembered place, the percent). Until it is built, the
way to copy 6:20-7:3 is to open Ezra 6, hold 6:20 and drag down across the chapter end.

**Turn pages.** In the page-turning mode there is no box to scroll: a drag picks verses on the page shown,
and neither the scroll at the edge nor the next chapter applies. The row's ends still reach further.

## Letting go

- The range is copied in the 'When you copy' format, in the view he is reading, by the same code as every
  other copy (`useCopyHold`, `copyRange`): there is no second copy system.
- The label gives way to **the existing row**: 'Copied Ezra 7:25-28', the ends, and Share.
  - **Share** shares the range.
  - **The question mark** asks the tutor about the range, as it does for any range the row holds.
  - **The ends** (Verse, Paragraph, Pericope, Chapter) still reach from the held verse. After a range of
    his own none of them is marked as current; a tap on one copies from the held verse to that end, so
    Verse is the way back to the one verse.
- The row's three seconds start when the finger lifts (while a finger is down in a hold the row does not
  time out), and start again when he touches the row or scrolls the text.
- A phone that refuses the clipboard opens the Verse view on the range to copy by hand, as today (for a
  range across chapters, on this chapter's part).

## The Weave, the Hebrew and the Greek views

The gesture knows nothing about the view. It begins on a verse number, and a verse number is drawn in
every view and both layouts; its items are verses, found by where they are on the screen, so a Hebrew
chapter's right-to-left rows and a weave's mixed lines are the same to it as English. What is copied
follows the view exactly as a hold's copy does today (the weave as woven, the variants he has on), and a
chapter drawn on is drawn in the view and weave the Reader would read that chapter in.

Proven by test: English, in Paragraph and in Verse by verse. The other views pass through the same code
path but have no test of their own in this story.

In the split, the dock's second text has no verse-number buttons, so a drag begins only in the passage.

## One hand and two

- **One hand.** Hold with the thumb, slide it down or up; rest it at the foot or the head of the text to
  bring more. The label sits at the other end of the screen from the thumb.
- **Two hands.** Hold a number with one hand and let go: the row is up. Scroll with either hand to the
  other end (scrolling keeps the row up) and tap that verse's number. This is the same way as
  [without dragging](#accessibility-a-way-without-dragging), and it is the comfortable one for a long range.
- **Not built: one finger holding while another scrolls.** It is the natural two-handed wish, and the kit
  is ready for its second half (when the list moves under a finger that does not, the item that arrives
  under it becomes the end: unit-tested, and it is what a mouse wheel does during a mouse drag). But on a
  phone the browser gives a page scroll and a held pointer to the same gesture and takes the pointer away
  when the scroll begins, so the first half needs the hold to be followed by touch events instead of
  pointer events. A second finger never ends a hold that has taken; what it does to the page is the
  browser's, and was not tried on a real phone.

## Accessibility: a way without dragging

A drag is the hardest thing to ask of a hand, so nothing can be reached *only* by dragging.

1. **The ends of the row** need no drag: hold, then tap Paragraph, Pericope or Chapter.
2. **A tap sets the other end.** While the row is up, a tap on any other verse's number copies from the
   held verse to that verse, in either direction: hold 25, tap 28, and it says 'Copied Ezra 7:25-28'. He
   may scroll to find the verse; scrolling the text keeps the row up. With no row up, a tap on a number
   opens the Verse view as it always has.
3. The label and the row are live regions (`role="status"`), so a screen reader says the range as it
   changes and when it is copied.
4. Under 'reduce motion' the scroll at the edge still runs: it is the function, not a flourish.

Not solved here: a hold itself cannot be made from a keyboard or a switch, with or without this story.
The Verse view's Copy is the way for those.

## What is left out

- The previous chapter (above), and a range across two books.
- Part of a verse: the unit is the verse.
- Changing a range after letting go: drag again, or tap another number while the row is up.
- More than one range at a time.
- One finger holding while another scrolls (see One hand and two).
- The scroll at the edge and the next chapter in Turn pages.
- iPhone Safari is not verified. The drag relies on the `touchmove` listener added as the finger lands;
  Chrome honours it (tested with real touches). If Safari wants the listener in place before the touch,
  the drag there falls back to today's plain hold, and `bindHold` needs one more line.
- The Septuagint's folded rows ('15-16') and a chapter read with Jewish verse numbers were not tried.

## Lego pieces

All of it lives in pwa-kit as `pwa-kit/drag-select` (0.15.0; built in Lampas's `src/kit/drag-select/` in mw-fnvjof.17.418, lifted in
mw-fnvjof.17.421 and read from the package since mw-fnvjof.17.422, the folder removed). It imports nothing from Lampas and
no package but React (and that in one file). It knows nothing of verses, chapters or the clipboard: its
items are "elements matching a selector, each with a key". Its tests and a test that fails the build if a file in it reaches
outside live in pwa-kit (`packages/drag-select/tests/`); the files below are the package's `src/`.

| Piece | File | What it is | Needs |
| --- | --- | --- | --- |
| `rangeBetween` | `range.ts` | anchor + moving end over an ordered list | nothing |
| `createHold` | `hold.ts` | hold versus tap versus scroll versus drag, as a machine fed points and times | nothing |
| `edgeSpeed`, `createEdgeScroller` | `edgeScroll.ts` | speed by distance from the edge; moves a scroll box by it | a scroll box |
| `itemAt`, `orderOf`, `markItems` | `hit.ts` | the item under a point (or the nearest), the list's order, marking a run | the DOM |
| `bindHold` | `bindHold.ts` | `createHold` wired to a page's pointers, kept apart from the page's scroll | the DOM |
| `bindDragSelect` | `dragSelect.ts` | the pieces together: hold an item, drag to another | the DOM |
| `usePickedRange`, `useHoldGesture`, `useEdgeScroll`, `useDragSelect` | `react.ts` | a thin hook over each | React |

The examples below pick rows of a table, not verses.

### `rangeBetween` — the range

```ts
interface PickedRange<K> {
  anchor: K; end: K;       // as dragged
  first: K; last: K;       // in list order
  keys: K[];               // first..last
  backward: boolean;       // end before anchor
}
function rangeBetween<K>(order: readonly K[], anchor: K, end: K): PickedRange<K> | null;
```

```ts
const rows = ['r1', 'r2', 'r3', 'r4', 'r5'];
const down = rangeBetween(rows, 'r2', 'r4');
// down.keys: ['r2','r3','r4'], backward: false
const up = rangeBetween(rows, 'r4', 'r2');
// up.keys: the same three, backward: true
```

### `createHold` — hold or scroll

```ts
interface HoldOptions { holdMs: number; slopPx: number }   // 500, 10
type HoldSignal = 'none' | 'scroll' | 'tap' | 'hold' | 'drag' | 'move' | 'release' | 'drop';
interface Hold {
  phase(): 'idle' | 'pending' | 'held' | 'dragging';
  down(point: Point, at: number): void;
  move(point: Point): HoldSignal;   // 'scroll' before the hold, 'drag' then 'move' after it
  tick(at: number): HoldSignal;     // 'hold' once holdMs has passed
  shift(): HoldSignal;              // the list moved under a still finger
  up(): HoldSignal;                 // 'tap' or 'release'
  cancel(): HoldSignal;             // 'drop' after a hold
}
```

```ts
const hold = createHold({ holdMs: 400 });
hold.down({ x: 10, y: 200 }, performance.now());
// 400 ms later, the finger still within 10 px:
hold.tick(performance.now());      // 'hold'
hold.move({ x: 10, y: 260 });      // 'drag'
```

### `edgeSpeed` and `createEdgeScroller` — the scroll at the edge

```ts
interface EdgeOptions { zonePx: number; minSpeed: number; maxSpeed: number }   // 72, 90, 900
function edgeSpeed(y: number, top: number, bottom: number, options?: Partial<EdgeOptions>): number;   // px a second; negative is up
function createEdgeScroller(box: ScrollBox, options?: Partial<EdgeOptions> & {
  onScroll?: () => void;                         // the box moved
  onLimit?: (edge: 'start' | 'end') => void;     // it ran out: add items there if you can
}): { point(y: number | null, allow?: { up: boolean; down: boolean }): void; stop(): void };
```

```ts
const scroller = createEdgeScroller(tableBody, {
  onLimit: (edge) => edge === 'end' && loadMoreRows(),
});
tableBody.onpointermove = (e) => scroller.point(e.clientY);
tableBody.onpointerup = () => scroller.stop();
```

### `itemAt`, `orderOf`, `markItems` — the items on the page

```ts
function itemAt(root: Element, selector: string, x: number, y: number, within?: Bounds): Element | null;
function orderOf<K>(root: Element, selector: string, keyOf: (el: Element) => K | null): K[];
function markItems<K>(root: Element, selector: string, keyOf: (el: Element) => K | null,
  keys: ReadonlySet<K> | null, attribute?: string): void;   // 'data-picked' by default
```

```ts
const idOf = (el: Element) => el.getAttribute('data-row');
const row = itemAt(tbody, '[data-row]', e.clientX, e.clientY);
const order = orderOf(tbody, '[data-row]', idOf);
markItems(tbody, '[data-row]', idOf, new Set(['r2', 'r3']));
// CSS: [data-picked] { background: lightyellow }
```

### `bindHold` — the hold on a page

```ts
function bindHold(root: HTMLElement, options: Partial<HoldOptions> & {
  handle: string;                                        // where a hold may begin
  onHold?: (handle: Element, at: Point) => boolean | void;   // false refuses it
  onDrag?: (at: Point, from: Point) => void;
  onRelease?: (moved: boolean) => void;
  onDrop?: (moved: boolean) => void;
}): { shift(): boolean; point(): Point | null; start(): Point | null; unbind(): void };
```

```ts
const bound = bindHold(list, {
  handle: '[data-grip]',
  onHold: (grip) => grip.classList.add('lifted'),
  onRelease: () => list.querySelector('.lifted')?.classList.remove('lifted'),
});
```

### `bindDragSelect` and `useDragSelect` — all of it

```ts
interface DragSelectOptions<K> extends Partial<HoldOptions> {
  handle: string;                       // '[data-grip]'
  item: string;                         // '[data-row]'
  keyOf: (el: Element) => K | null;
  scroller?: HTMLElement;               // the root by default
  edge?: Partial<EdgeOptions>;
  onHold?: (anchor: K) => void;
  onChange?: (range: PickedRange<K>) => void;
  onPoint?: (at: Point) => void;
  onRelease?: (range: PickedRange<K>, moved: boolean) => void;
  onDrop?: (moved: boolean) => void;
  onLimit?: (edge: 'start' | 'end') => void;
}
function bindDragSelect<K>(root: HTMLElement, options: DragSelectOptions<K>): () => void;   // returns unbind
function useDragSelect<K>(root: HTMLElement | null, options: DragSelectOptions<K> | null): void;
```

```tsx
const [picked, setPicked] = useState<string[]>([]);
useDragSelect<string>(tbody, {
  handle: '[data-grip]', item: '[data-row]',
  keyOf: (el) => el.getAttribute('data-row'),
  onChange: (range) => setPicked(range.keys),
  onRelease: (range) => archiveRows(range.keys),
});
```

### What stays in Lampas

| In Lampas | File |
| --- | --- |
| What an item is: a verse, keyed 'chapter:verse'; where a hold begins: a verse number | `src/copy/useCopyDrag.ts` |
| What a range means: the copy, its format, the clipboard, the row, Share, the tutor's range | `src/copy/useCopyHold.ts` |
| Loading the next chapter at the end, and drawing it on | `src/copy/useCopyDrag.ts`, `src/copy/Onward.tsx` |
| The label and where it stands | `src/copy/HoldRow.tsx` (`LiveRange`) |
| How the mark looks | `src/index.css` (`::highlight(copy-held)` over the verses that carry `[data-held]`) |
| The tap that sets the other end | `src/Reader.tsx`, `useCopyHold.extend` |

## The other places a hold copies

| Hold | Does a drag fit? |
| --- | --- |
| A section heading (copies its pericope) | Yes, small: the heading could be a second place a hold begins, with the heading's first verse as the anchor. Not built. |
| The place line (copies the chapter) | No: it is a bar outside the text, with nothing to drag over, and it already means the whole chapter. |
| The Verse view's passage | Yes: its verses are the same kind of item, and the kit would bind to its box as it does to the Reader's. Its numbers are not buttons today. Not built. |
| A tutor answer (the copy chip) | No: an answer is prose and its copy chip names a passage; the range is the tutor's, not his finger's. |
| A word (a hold says it aloud) | No: that hold means something else. |

## Where it is proven

- `tests/e2e/copy-drag.spec.ts`, at 390x844: the drag down and up, the mark, the label, the scroll at the
  edge, the next chapter, a plain hold, and with real touches (through the browser's own touch pipeline)
  a scroll that copies nothing and a finger drag that does not scroll the page; and the tap way.
- `features/copy-drag.feature`: the behaviours that need no layout, and the tap that sets the other end.
- `tests/unit/kit-drag-select-core.test.ts`, `kit-drag-select-bind.test.ts`, `kit-drag-select-react.test.tsx`:
  the kit by itself, over rows of a table; `kit-drag-select-self-contained.test.ts`: the folder imports
  nothing from outside itself.
