# Timeline and Split within reach: the dock comes back from the foot

A design pass (mw-fnvjof.17.408, Fable at xhigh, the Governor's ask of 2026-12-10) on how the timeline, the split and a map are reached from the Reader. Design only: no app code
here. The Mayor files the build stories from the last section. Everything here is **PROVISIONAL** until the Governor has seen it; each choice that is his is a numbered decision.

His words that rule it (Postern general, 2026-12-10 ~00:14Z, dictated, txid `direct:cf557727ee5ddc30b3624781bb05bb653e018667d0aa3dd0ddd9a36eefa2184b`), whole:

> I feel like split and timeline are very useful features but they're kind of buried I feel like timeline should at least be at the same level as map and split I don't know that's
> it seems like I don't know there should be some elegant way of getting to it I don't know if there's a good gesture or something that would bring it on elegantly. Fable 5.2 xhigh
> design. Also, should split be in tools?

His picture with it: Isaiah 8 in the Immersive reader with the bars away, the timeline in the dock, and `Isaiah 8 · 32%` at the foot. That is the posture to design for: nothing on
the glass but the text, the dock and the chapter line.

The answers in short:

1. **Timeline at Map and Split's level.** `Timeline` becomes a word of the Verse view's line beside `Maps · N` and `Split`, and the three move up the line to where they are seen
   without a scroll. That is the least. The real lift is the next answer, which puts all three one move from the text.
2. **The elegant way in.** The dock already goes away downward: he drags its row down into the foot of the screen. So it comes back from there. The chapter line at the foot gains
   one quiet button, `Split`, and a pull up on that line: either brings the dock back with what it held (his timeline), in every state of the Reader, the Immersive reader with its bars
   away included. The first time, it asks what to put beside the text.
3. **Should Split be in Tools?** No. Tools is the shelf of things that have a screen of their own and take the Reader's place; the split is the Reader. But he looked for it under the
   three lines, so the Menu gets a row of its own, `Split`, above `Tools`.

<!-- toc -->

- [Today's routes](#todays-routes)
- [Timeline at Map and Split's level](#timeline-at-map-and-splits-level)
- [The way in: the dock's door at the foot](#the-way-in-the-docks-door-at-the-foot)
- [The gesture](#the-gesture)
- [Should Split be in Tools?](#should-split-be-in-tools)
- [States](#states)
- [Not done](#not-done)
- [Decisions](#decisions)
  - [D1 Where the way in stands](#d1-where-the-way-in-stands)
  - [D2 Who sees the button](#d2-who-sees-the-button)
  - [D3 What the button opens](#d3-what-the-button-opens)
  - [D4 The order of the Verse view's line](#d4-the-order-of-the-verse-views-line)
  - [D5 The button's tap area](#d5-the-buttons-tap-area)
  - [D6 The pull](#d6-the-pull)
  - [D7 A row in the Menu](#d7-a-row-in-the-menu)
- [Build stories](#build-stories)
  - [Story 1: Timeline is a word of the Verse view's line, beside Maps and Split](#story-1-timeline-is-a-word-of-the-verse-views-line-beside-maps-and-split)
  - [Story 2: The dock's door on the chapter line: Split at the Reader's foot brings the dock back as it was](#story-2-the-docks-door-on-the-chapter-line-split-at-the-readers-foot-brings-the-dock-back-as-it-was)
  - [Story 3: A pull up on the chapter line raises the dock](#story-3-a-pull-up-on-the-chapter-line-raises-the-dock)
  - [Story 4: A docked map's name opens the chooser](#story-4-a-docked-maps-name-opens-the-chooser)
  - [Story 5: Split is a row of the Reader's Menu](#story-5-split-is-a-row-of-the-readers-menu)
- [How this was measured and drawn](#how-this-was-measured-and-drawn)

<!-- /toc -->

## Today's routes

Counted from the Reader with nothing docked, at 390x844, on the build of main at `3740b1175` (measured in Chromium by a throwaway Playwright spec; see the last section).

| To | The way there today | Taps | Where it is drawn |
| --- | --- | --- | --- |
| A map | a verse's number (or a heading, or the chapter line at the foot), `Maps · N` on the Verse view's line, a row of `Maps for …` | 3, and a sideways scroll of the line where the phone has `Share` and Logos | `src/Reader.tsx` (`openVerse`), `src/VerseView.tsx` (the line, `data-verse-tools-line`), `src/maps/MapsDoor.tsx`, `src/maps/openMaps.ts`, `src/maps/MapsSheet.tsx`, `src/maps/MapView.tsx` |
| A map beside the text | the same, then `Split` on the map | 4, and the scroll | `src/maps/MapView.tsx` (`dockMap`), `src/reader/split/splitSettings.ts` (`openSplitWithMap`) |
| Split (a second text) | a verse's number, `Split` at the end of the Verse view's line, a row of `Beside Isaiah 8` | 3, and the scroll | `src/VerseView.tsx` (`data-split-door`), `src/reader/split/SplitChooser.tsx`, `splitSettings.ts` (`openSplitWithText`) |
| Timeline | a verse's number, `Split`, then `Timeline`, the third to fifth row of `Beside Isaiah 8` | 3, and the scroll | the same, and `splitSettings.ts` (`openSplitWithTimeline`), `src/timeline/TimelineDock.tsx` |
| Tools | `Menu` (the three lines), `Tools` | 2 | `src/reader/ReaderHeader.tsx`, `src/reader/ReaderMenu.tsx`, `src/ToolsScreen.tsx`, `src/tools.ts` |
| Another thing in an open dock | the dock's name (`Timeline ▾`), a row of the same sheet | 2, for a text or the timeline; none for a map | `src/reader/split/Dock.tsx` (`onTitle`), `src/Reader.tsx` |
| The dock again, after `Close` | the whole way from a verse's number | 3, and the scroll | nothing in the Reader brings it back |

What makes Timeline and Split feel buried, from the measuring:

- **No word of them is on the Reader.** `Timeline` is first read on the third screen (the Reader, the Verse view, the sheet). Map and Split are first read on the second, and only after a scroll.
- **The Verse view's line hides all three.** It is one row that scrolls sideways, and the floating `?` keeps 72 px of it clear, so 294 px of it show. On the test phone (no Share, Logos off) its six
  doors are 509 px: `Copy`, `Memorize` and `Commentary` show, `Maps · 4` is cut at the edge, and `Split` stands 164 px past it. His phone has `Share`, `In Logos` and `In another book…` before them too.
- **The way in runs through a verse number.** The timeline is about the chapter, yet it is reached by tapping a verse.
- **Closing is one move and coming back is four.** `Close`, or a drag of the row down, puts the dock away. The app still knows what it held (after `Close` the store holds `readerSplit` `off` and
  `splitTimeline` `on`), but nothing on the Reader offers it back.
- **A docked map is a dead end.** A text's name and the timeline's name open the sheet to change what the dock holds; a map's name is not a button (`src/Reader.tsx`, the `onTitle` of `Dock`),
  so from a map the way to the timeline is the whole route again.
- **Where he reads, the header is gone.** With the Immersive reader's bars away there is no header, no chips row and no `?`: the text and the chapter line are all there is. A door in the header is one move further off: the two-finger tap that brings the bars back.
- **Tools is the short one**: two taps, in words, from the header. That is the level he is comparing with.

The Reader's own measures at 390x844, for what follows: the header 51 px, the chips row 40 px, the text's box 731 px, the chapter line a row of 22 px at the foot (`.place-line`), in Scroll and in
Turn pages alike. The floating `?` is 56 px at the Hand's side, halfway down (y 516 to 572), so both ends of the foot row are free. In his picture the line's words stand about 13 px above the edge of the glass.

Read for this map: `src/Reader.tsx`, `src/ReaderControls.tsx`, `src/reader/ReaderHeader.tsx`, `src/reader/ReaderMenu.tsx`, `src/VerseView.tsx`, `src/PlaceLine.tsx`, `src/ReaderChips.tsx`,
`src/ChapterNav.tsx`, `src/ToolsScreen.tsx`, `src/tools.ts`, `src/settings/rows.ts`, `src/settings/definitions/split.ts`, `src/settings/hand.ts`, `src/reader/split/SplitChooser.tsx`, `Dock.tsx`, `splitSettings.ts`
and `useSplit.ts`, `src/maps/MapsDoor.tsx`, `openMaps.ts`, `MapDock.tsx`, `useDockedMap.ts` and parts of `MapView.tsx` and `MapsSheet.tsx`, `src/reader/useChapterSwipe.ts`, parts of `src/reader/usePages.ts`,
`src/immersive.ts`, `src/tutor/door.ts` and `doorRoom.ts`, `src/ui/swipeAway.ts`, `src/ui/longPress.ts`, `src/layout/barFloor.ts`, `src/index.css` (the place line), `tests/e2e/turn-pages.spec.ts` and
`timeline-dock.spec.ts` (parts), and the docs `docs/design/reader-split.md`, `docs/timeline-design.md`, `docs/accessibility.md`, `docs/maps.md`, `docs/overview.md`.

## Timeline at Map and Split's level

Three ways to do what he asked, "at least be at the same level as map and split".

**Option 1: a word of the Verse view's line.** `Timeline` stands beside `Maps · N` and `Split`, and docks the timeline at that verse as the sheet's row does. With it the three move up
the line, after `Copy` and `Share`, so they show without a scroll (verse-line.png below). From the Reader: a verse's number, `Timeline`. Two taps where there were three and a scroll.
For: it is his words to the letter, it is one small story, and the dock opens at the verse he tapped. Against: it still starts at a verse number, it does nothing for coming back after
`Close`, and the line is a crowded row on which any door past the fourth is out of sight.

**Option 2: rows of the Menu.** `Timeline`, `Split` and `Maps` join `Tools` and `Settings` under the three lines. From the Reader: `Menu`, `Timeline`. For: words, in the place he looks
for tools, two taps. Against: the header is away exactly when he reads (a two-finger tap first), a menu of five rows is a list to read each time, and it still does not bring back what he had.

**Option 3: lift all three to the Reader itself.** The dock keeps a door on the chapter line at the foot (the next section). One move brings back what it held; the sheet `Beside Isaiah 8`,
where `Timeline`, the texts and `A map` are already rows of one list, is one move from the text the first time and two after. For: it is there in every state of the Reader, the bars away too;
it mends the real gap, which is coming back; it is the same motion as closing, reversed. Against: one more thing at the foot of every chapter, small as it is; a new gesture to prove on a phone.

**Recommended: Option 3, with Option 1's one word, and from Option 2 only the row `Split`.** Option 3 is the answer to "buried" and to "elegant". Option 1 costs one small story and is the
plain reading of "at least". Option 2's `Timeline` and `Maps` rows are left out: with the door at the foot they would be a third way to the same sheet.

| After the build stories | From the Reader | Moves |
| --- | --- | --- |
| The timeline (or whatever the dock held) | the `Split` button on the chapter line, or a pull up on that line | 1 |
| The timeline at a verse | the verse's number, `Timeline` | 2 |
| A map | the verse's number, `Maps · N`, a map's row | 3, no scroll |
| Something else beside the text | the dock's name `▾`, a row (a map's name too) | 2 from an open dock |
| The sheet, by its name | `Menu`, `Split` | 2 |

## The way in: the dock's door at the foot

**The one idea.** `docs/design/reader-split.md` made the split "a sheet that stops halfway": it rises from the bottom, and a drag of its row down past its smallest size sends it back into
the foot. Today it then vanishes without a trace. This design leaves its door where it went. The chapter line (`Isaiah 8 · 32%`), the one row every state of the Reader keeps, is where the
dock rests, and from there it comes back: by a tap on the small button at the line's end, or by pulling the line up, the reverse of the drag that closed it.

At rest (the bars up; with the bars away the header, the chips and the `?` are gone and the rest is the same):

```
+----------------------------+
| Isaiah 8 v   [Eng|Heb] > = |
| [Today] [New 3]            |
+----------------------------+
| 6 "Because this people has |
|      rejected              |
|    the gently flowing      |
|      waters of Shiloah (?) |
|    and rejoiced in Rezin   |
|      and the son of        |
|      Remaliah,             |
+----------------------------+
|       Isaiah 8 . 11%   [=] |
+----------------------------+
```

After a tap on `[=]`, or a pull up on the line:

```
+----------------------------+
|    the mighty floodwaters  |
|      of the Euphrates      |
| 8  It will pour into Judah |
+----------------------------+
|Timeline v Whole Bible Close|
|        | Isaiah 8 |        |
|  [ Prophecies of Isaiah ]  |
|  760 BC   740 BC   720 BC  |
|  Uzziah --|  Hezekiah ---- |
+----------------------------+
|       Isaiah 8 . 26%   [#] |
+----------------------------+
```

The foot row itself, 22 px tall and 390 px wide:

```
+----------------------------+
|<24>   Isaiah 8 . 11%   [=] |
+----------------------------+
  ^          ^            ^
 edge    tap: the     tap: the
 kept    chapter.     dock, up
 clear   hold: copy   or down
  <-- pull up: the dock -->
```

| The same, drawn over the real build | Picture |
| --- | --- |
| At rest: the button at the Hand's end of the chapter line, as dim as the line | ![the door at rest](reach-timeline-split/foot-rest.png) |
| The timeline brought up: the button pressed, in the accent | ![the dock open](reach-timeline-split/foot-open.png) |
| The Verse view's line with `Maps · 4`, `Timeline` and `Split` after `Copy` | ![the Verse view's line](reach-timeline-split/verse-line.png) |
| The Menu with `Split` above `Tools` | ![the Menu](reach-timeline-split/menu.png) |

**The button.** A real button named `Split`, pressed while the dock is open (`aria-pressed`). Its picture is a page with a line across it, the lower part filled while the dock is up:
the sign for a panel at the bottom. It stands at the Hand's end of the row (Settings > Reading > Layout > Hand; right until he says), 24 px in from the side so it is clear of the
glass's round corner and of Android's back swipe. At rest it has the line's own colour and weight, so the foot stays one quiet line; pressed it takes the accent.

**What a tap does.**

- The dock has held something (`splitTimeline` is `on`, or `splitText` or `splitMap` is not empty): the dock opens with it, at the size he left it. No sheet, no question. A text opens at the
  passage's place; a map and the timeline follow the open chapter, as they do today.
- The dock has never held anything: the sheet `Beside Isaiah 8` opens, as the Verse view's `Split` opens it. A row docks.
- The dock is open: it closes, as `Close` does. One place opens and shuts it, at the thumb.

**What changes what it holds.** The dock's name, as today (`Timeline ▾`, `Septuagint · Greek ▾`), and now a map's name too: all three open `Beside Isaiah 8` with the present one ticked.

**The size of the button's box.** The foot row's own height and 48 px wide; it does not reach up into the text's box. With Turn pages every point of the outer thirds of that box turns the
page, down to its last pixel (`tests/e2e/turn-pages.spec.ts`), and a button's box over its corner would take that away. So the button is as tall as the chapter line beside it, which he taps
today: 22 px in a browser tab and in full screen, 70 px where the installed app keeps its 48 px floor under it (`--lp-bar-inset`). That is under the 44 px the rest of the app keeps, as the
chapter line itself is; decision D5 gives the other way.

**Nothing new to keep.** The door reads the settings the split already keeps (`readerSplit`, `splitTimeline`, `splitText`, `splitMap`, `splitSize`). No new setting, so nothing new for the tutor's table (`src/tutor/knows.ts`).

## The gesture

**One gesture fits: a pull up on the chapter line.** Up from the row at the foot, at least 60 px, more up than across, done within 600 ms: the dock opens as the button opens it. It is the
app's own measure of a swipe (`SWIPE_MIN_PX`, `SWIPE_MAX_MS` in `src/ui/swipeAway.ts`), the one the chapter swipe and the swipe that puts the `Resume` bar away already use. It is the reverse
of the move that closes the dock, on the row the dock went into, so there is nothing to remember: what was pushed down there is pulled up from there. The button is its twin, so the pull is
never the only way (docs/accessibility.md 'Gesture-only actions').

What it meets:

| What is already there | Its gesture | Does the pull collide? |
| --- | --- | --- |
| The chapter swipe, Scroll (`src/reader/useChapterSwipe.ts`) | left or right on the text, 60 px in 600 ms, more across than down | No. It listens on the text's box; the pull starts on the foot row, outside that box, and must be more up than across. |
| Turning a page, Turn pages (`src/reader/usePages.ts`) | a swipe across the text; a tap on its outer thirds | No. The same box; the button's box and the pull stay on the foot row and take no pixel of it. |
| The text's own scroll | a drag up or down in the text's box | No. A drag that starts in the text scrolls the text and never raises the dock; the foot row is not part of the scroll box and takes `touch-action: none`. A finger that lands a little high scrolls, which harms nothing. |
| Choosing text, and the hold | a hold of 500 ms: on a word it says it, on the chapter line it copies the chapter (`src/ui/longPress.ts`) | No. The chapter line cannot be selected (`user-select: none`), and a hold gives up once the finger has moved 10 px (`LONG_PRESS_SLOP_PX`); a pull is moving by then. A tap on the line still opens the chapter. |
| The two-finger tap (`src/immersive.ts`, `src/tutor/doorHidden.ts`) | in the Reader's text it puts the bars away and brings them back; elsewhere it puts the `?` away | No. The pull is one finger, and a second finger landing ends it. The two-finger tap listens on the text's box. |
| The three-finger tap (`src/handsFree/HandsFreeGate.tsx`) | Hands-free on or off | No, for the same reason. |
| The phone's Back, and Android's back swipe | Back closes a sheet or the Verse view; Android reads a swipe in from either side edge | No. The dock is not a Back step and stays so (reader-split.md D3): Back never opens or closes it. The pull does not start within 24 px of a side edge (`EDGE_PX`), as the chapter swipe does not. |
| The dock's own row (`src/reader/split/useSplit.ts`) | a drag sizes the dock; 80 px past its smallest closes it | No. With the dock open the pull does nothing; the row is the dock's handle then. |
| The `Resume` bar (`src/ui/swipeAway.ts`) | a swipe up on the bar, under the header, puts it away | No. Another row, at the top. The sense agrees: a thing goes the way it is pushed. |
| **Android's swipe up from the bottom edge** | Home; in full screen it shows the phone's own bars | **Yes, at the very edge.** See below. |

**The one real neighbour is the phone's own edge.** `src/immersive.ts` says it: "No gesture from a screen's edge: Android's gesture navigation owns the edges." The pull is not from the edge,
it is from a row, but that row can be the last 22 px of glass. Where it stands, by case:

- The installed app with the three-button bar (his phone, bars up): the row stands on the 48 px floor, well above the edge. The pull is the app's.
- A browser tab: the phone's bar is outside the page. The pull is the app's.
- Full screen, which the Immersive reader asks for (his picture): the row is the bottom edge of the glass. A pull that starts in the lowest few millimetres may be read by Android as its own:
  it shows its bars for a moment, or goes Home. Nothing in the app breaks, and nothing is lost, but the pull may not land.

So the pull is an extra, and the button is the sure way: a tap at the edge is always the app's. How often the pull lands in full screen cannot be learned from Chromium on a desk; it is
tried on his phone when the story lands (its HOW TO CHECK IT says how). If it lands poorly there, the pull stays for the other cases and nothing else changes.

**Gestures weighed and left out:**

- A swipe up from the very bottom edge, or in from a side: the phone's own.
- Two fingers dragged up in the text: it needs the second hand, sits beside the two-finger tap, and is TalkBack's scroll.
- A hold on the chapter line: it copies the chapter already.
- A double tap: Lampas has none anywhere, and the tap guard drops a second quick tap.
- A swipe across the foot row to change what the dock holds: a riddle, and the row's ends are the back swipe's.
- A pull past the end of the chapter: it would work only at the last verse.
- A drag up anywhere in the text with Turn pages (where up and down are free): one gesture must mean one thing in Scroll and Turn pages alike.

## Should Split be in Tools?

**No.** Every row of Tools (`Your Logos library`, `Verse lists`, `Memorize`, `Paradigms`, `Words`, `Review`) opens a screen of its own that takes the Reader's place, and Back returns to
Tools (`src/tools.ts`). Its own line says "What you use on the Bible, beside the Bible itself". The split is not such a place. It is the Reader, in two parts: it needs the open chapter, it
is chosen, sized and closed where he reads, and a `Split` row in Tools would have to send him back out of Tools to the screen he came from before it could do anything. From the Reader that
is `Menu`, `Tools`, `Split`, then the sheet: four taps to where one will do.

**But the place he looked should hold a door.** He asked because the three lines are where he goes for such things. So the Menu itself, which today reads `Tools`, `Settings`, gains a first
row `Split`: it closes the menu and opens `Beside Isaiah 8` over the Reader (menu.png). The Menu holds what the Reader can do and where it can go; Tools stays the shelf.

The Verse view's line of doors is called Tools only to a screen reader (its `aria-label`); `Split` stays on it, since a split asked for at a verse opens at that verse.

A timeline with a screen of its own, to roam with no chapter open, would be a true Tools row. Nobody has asked for it and it is not proposed here.

## States

The foot row and the door in every state of the Reader. "Held" is what the settings keep after the dock is closed.

| State | The foot row | A tap on `Split` | A pull up |
| --- | --- | --- | --- |
| Nothing ever docked | the line, the button at rest | the sheet `Beside <chapter>` | the same sheet |
| Closed, the timeline held | the same | the dock, with the timeline at the chapter's time | the same |
| Closed, a text held | the same | the dock, with the text at the passage's top verse | the same |
| Closed, a map held | the same | the dock, with his map if the chapter has it, else the chapter's first | the same |
| Closed, a held thing the chapter lacks | the same | the dock, its row saying so (`No Septuagint for Romans`, `No map for Genesis 15`, `No dates for 3 John`); its name opens the sheet | the same |
| Open | the line, the button pressed | the dock closes; the passage's top verse stays | nothing |
| Open, the row dragged past its smallest | as today: `Let go to close` | (a finger is down) | nothing |
| Immersive reader, bars away | the same row; no header, chips or `?` | as above; the bars stay away | as above |
| Turn pages | the same row, the line reading `Page 2 of 8` | as above; the page is laid out again in the shorter box, as when the dock opens today | as above |
| A chapter being read aloud | the row above the speaking bar | as above | as above |
| Hand: Left | the button at the left end | as above | as above |
| Sideways or wide (the dock stands at the side) | the same row | the dock opens at the side | nothing: there is no down to reverse |
| The Verse view over the Reader | not drawn (as today) | the view's own `Timeline`, `Maps · N`, `Split` | none |
| A sheet open (a word, the Talk sheet, the chooser) | under the sheet, inert | none | none |
| The chapter loading or failed | not drawn (as today) | none | none |
| No licence | as any other: the split and the timeline ask for none | as above | as above |

## Not done

- No door in the header, because it has no room (the title is left 89 px at 390 px, `src/reader/ReaderHeader.tsx`) and it is away when he reads.
- No chip in the chips row, because that row is status, scrolls sideways when full and goes with the bars (reader-split.md D2 weighed it).
- No second floating button beside the `?`, because one round button over the text is already a word hidden.
- No Back step for the dock, because Back never closes it (reader-split.md D3) and so must never open it.
- No row on the Tools screen, for the reasons above.
- No `Timeline` and `Maps` rows in the Menu, because the door at the foot and the sheet already lead there.
- No new setting, because the door reads what the split already keeps.
- No change to what the chapter line's tap and hold do: a tap opens the chapter, a hold copies it.
- No dock that follows the finger as it is pulled up, in the first build (decision D6).
- No words on the button (`Timeline`, `Split`), because the foot is one quiet line and his rule of 2026-11-03 took the doors out of the chapter's foot; a picture as dim as the line is the least that can be seen.
- Not his picture's other fault, the timeline's names cut at the dock's edge: that is mw-fnvjof.17.317.17.

## Decisions

Each with the recommended answer; the Governor's to change.

### D1 Where the way in stands

- A: On the chapter line at the foot, a button and a pull up.
- B: In the Menu only (`Timeline`, `Split`, `Maps` rows).
- C: A chip in the chips row.
- Recommended: A. It is the only one of the three that is there with the bars away.

### D2 Who sees the button

- A: Every reader, on every chapter.
- B: Only a reader who has docked something once; until then the Verse view and the Menu are the ways in.
- C: Only while the bars are up; with them away the pull alone.
- Recommended: A. A timeline and a map serve a reader of plain English too, and a thing that is sometimes there is harder to learn. B is the answer if he finds the foot should stay bare for a new reader.

### D3 What the button opens

- A: What the dock held last; the sheet only the first time.
- B: Always the sheet, with the last one ticked.
- Recommended: A. One move to his timeline; the dock's name changes it.

### D4 The order of the Verse view's line

- A: `Copy`, `Share`, `Maps · N`, `Timeline`, `Split`, then `Memorize`, `In Logos`, `In another book…`, `Commentary`, `Sermons · N`.
- B: As today, with `Timeline` after `Maps · N`: still past the edge at 390 px.
- Recommended: A. At 390 px `Maps · 4` and `Timeline` then show whole after `Copy` and `Share`, and `Split` shows or peeks past the edge as the sign that the row scrolls.

### D5 The button's tap area

- A: The foot row's own height, 48 px wide, never over the text.
- B: 44 px tall in Scroll, by reaching 22 px up over the corner of the text; the row's height in Turn pages.
- Recommended: A. It is the chapter line's own size, on the same row, and it keeps one rule in both reading modes.

### D6 The pull

- A: A pull of 60 px in 600 ms opens the dock at the size he left it.
- B: The dock's row rises under the finger and rests where he lets go.
- Recommended: A first. B is the finer feel but lays the page out on every frame with Turn pages and overwrites the size he chose; it can follow once A has been used on his phone.

### D7 A row in the Menu

- A: `Split` above `Tools`.
- B: No row; the foot and the Verse view are enough.
- Recommended: A. It is where he looked.

## Build stories

Five, for the Mayor to file. Each has the same path: **rig lampas, branch main, model sonnet, effort high, formula tdd-feature, host auto**. Every e2e spec runs at 390x844 and ends with
`shot(page, name)`; its command is `npm run build && npx playwright test <the spec> --project=shots`. "The gate" is the rig's gate (`mw check <story>`). Stories 1, 4 and 5 stand alone;
story 3 needs story 2. Stories 2, 4 and 5 each touch `src/Reader.tsx`, and 2 and 3 `src/PlaceLine.tsx`. Each story says in Help (`src/help.ts`) what it changed, in one sentence, and says in its
closing comment whether About needed a line.

### Story 1: Timeline is a word of the Verse view's line, beside Maps and Split

Size S. Files: `src/VerseView.tsx`, `tests/e2e/timeline-door.spec.ts` (new), `tests/e2e/verse-tools-line.spec.ts`, `features/verse-view.feature` and its steps, `src/help.ts`, `docs/verse-view.md`, `docs/layout/verse-and-reading.md`.

1. Isaiah 8, the Verse view of verse 8: the line's doors read, in order, `Copy`, `Share` where the phone has it, `Maps · 4`, `Timeline`, `Split`, then the others in today's order; `Maps · 4` and `Timeline` are wholly inside the line with no scroll (`npx playwright test tests/e2e/timeline-door.spec.ts --project=shots`).
2. A tap on `Timeline` closes the Verse view and shows the Reader with the timeline docked (`[data-timeline-strip]` loaded, the row reading `Timeline`) and verse 8 inside the passage's box (the same spec).
3. A chapter with no maps (the Builder finds one) shows `Timeline` and `Split` after `Copy` and `Share` (the same spec).
4. The line is still one row and every door can be scrolled to whole at each size of `tests/e2e/verse-tools-line.spec.ts`, which passes with `Timeline` among the doors of Luke 15:11.
5. A scenario in `features/verse-view.feature` holds the order and the tap (`npm run test:bdd`).
6. The gate passes.

### Story 2: The dock's door on the chapter line: Split at the Reader's foot brings the dock back as it was

Size M. Files: `src/reader/split/DockDoor.tsx` (new), `src/PlaceLine.tsx`, `src/Reader.tsx`, `src/reader/split/splitSettings.ts`, `src/index.css`, `tests/e2e/dock-door.spec.ts` (new), `tests/unit/dock-door.test.ts` (new), `features/timeline-dock.feature` and its steps, `src/help.ts`, `docs/layout/reader.md`, `docs/design/reader-split.md` ('Opening and closing').

1. Isaiah 8, Scroll, nothing docked: the foot row holds the chapter line and one button named `Split` (`data-dock-door`, `aria-pressed="false"`) at the right end, its picture 24 px or more from the side; the button's box is 48 px wide or more and its top is not above the foot row's top; the row is as tall as on main (22 px) and the chapter line's words are where they were within 1 px (`npx playwright test tests/e2e/dock-door.spec.ts --project=shots`).
2. On a phone that has docked nothing, a tap on it opens the sheet `Beside Isaiah 8` with today's rows; `Timeline` docks the timeline and the button is then `aria-pressed="true"` (the same spec).
3. A tap on the pressed button closes the dock (`readerSplit` is `off`) with the passage's top verse unchanged; a tap again opens the dock with the timeline at the size it had, with no sheet (the same spec).
4. The same close and open with a text held (Genesis 14, `Septuagint · Greek`: the row reads it and its top verse is the passage's) and with a map held (Genesis 14: the same map) (the same spec).
5. Which of the three is opened is one pure function of the kept settings (the timeline while `splitTimeline` is `on`, else the text, else the map, else the sheet) (`TZ=UTC npx vitest run tests/unit/dock-door.test.ts`).
6. With Turn pages the button is there and `tests/e2e/turn-pages.spec.ts` passes unchanged; with the Immersive reader's bars away the button opens the dock and the bars stay away; with Hand set to Left the button is at the left end; with the Verse view or a sheet open it cannot be reached (the same spec).
7. The picture meets 3 to 1 against the page on every theme, at rest and pressed (a unit test beside `tests/unit/place-line-contrast.test.ts`), and the Reader passes the axe check of docs/accessibility.md with the button drawn.
8. No setting is added: `tests/unit/tutor-knows.test.ts` passes untouched.
9. A scenario in `features/timeline-dock.feature` holds: closed with the timeline held, the door brings it back (`npm run test:bdd`).
10. The gate passes. The closing comment's HOW TO CHECK IT asks him to open and close the timeline from the foot on his phone, bars up and bars away.

### Story 3: A pull up on the chapter line raises the dock

Size M. Needs story 2. Files: `src/reader/split/useDockPull.ts` (new), `src/PlaceLine.tsx`, `src/ui/swipeAway.ts` (the measure, shared), `src/tips/hints.ts`, `docs/accessibility.md`, `tests/unit/gesture-only-doc.test.ts`, `tests/e2e/dock-door-pull.spec.ts` (new), `tests/e2e/no-gesture-only.spec.ts`, `src/help.ts`, `docs/layout/reader.md`.

1. With touch, a finger put down on the middle of the foot row and moved up 60 px or more within 600 ms, more up than across, opens what story 2's tap opens: the dock with what it held, or the sheet on a phone that has docked nothing (`npx playwright test tests/e2e/dock-door-pull.spec.ts --project=shots`; the drag is `tests/support/gesture.ts`'s, from the row's middle, ended with a short rest).
2. None of these opens anything: a pull of 30 px; a pull that takes over 600 ms; a move more across than up; a start within 24 px of either side edge; a second finger landing. After each, a tap on the chapter line still opens the chapter and a hold of 500 ms still copies it (the same spec).
3. A drag that starts in the text's box scrolls the text and opens nothing; the chapter swipe, the page turn and the two-finger tap do what they did (the same spec asserts the first; `tests/e2e/turn-pages.spec.ts` and `tests/e2e/immersive-reader.spec.ts` pass unchanged).
4. With the dock open the pull does nothing, and at 844x390 (the dock at the side) the pull does nothing while the button opens it (the same spec).
5. Under reduced motion the dock opens with no slide (the same spec, `reducedMotion: 'reduce'`).
6. docs/accessibility.md 'Gesture-only actions' has the pull's row with `Split` as its control (`TZ=UTC npx vitest run tests/unit/gesture-only-doc.test.ts`), and `tests/e2e/no-gesture-only.spec.ts` opens and closes the dock by that button with no touch.
7. The first time he closes the dock, one hint under Tips says the line can be pulled up to bring it back; it is shown once (a unit test on `src/tips/hints.ts`, and the spec).
8. The gate passes. The closing comment's HOW TO CHECK IT asks him to try the pull on his phone in full screen and say whether it lands.

### Story 4: A docked map's name opens the chooser

Size S. Files: `src/Reader.tsx`, `src/reader/split/SplitChooser.tsx`, `src/reader/split/Dock.tsx`, `tests/e2e/map-split.spec.ts`, `features/maps.feature` and its steps, `src/help.ts`, `docs/maps.md`, `docs/design/reader-split.md`.

1. Genesis 14 with a map docked: the dock's name is a button with `▾`, as a text's is; a tap opens `Beside Genesis 14` with `A map` marked as the present one (`aria-current`) (`npx playwright test tests/e2e/map-split.spec.ts --project=shots`).
2. `Timeline` on that sheet puts the timeline in the dock; `A map` opens the Maps sheet, where another map's `Split` swaps the map (the same spec).
3. On a chapter with no map (`No map for Genesis 15`) the muted name is still a button that opens the sheet (the same spec).
4. A drag may still start on the name: the row drags as before (`tests/e2e/reader-split-dock.spec.ts` passes unchanged).
5. The gate passes.

### Story 5: Split is a row of the Reader's Menu

Size S. Files: `src/reader/ReaderMenu.tsx`, `src/reader/ReaderHeader.tsx`, `src/Reader.tsx`, `tests/e2e/reader-menu-split.spec.ts` (new), `features/tools.feature` and its steps, `src/help.ts`, `docs/layout/reader.md`.

1. The Menu holds three rows, `Split`, `Tools`, `Settings`, each an icon beside its word, each 48 px tall, the menu inside the window (`npx playwright test tests/e2e/reader-menu-split.spec.ts --project=shots`).
2. `Split` closes the menu and opens `Beside <chapter>` over the Reader; with the dock open the present text, the timeline or the map is the ticked row (the same spec).
3. Back from that sheet shows the Reader with no menu and no sheet, and one more Back leaves the Reader as it did before the menu was opened (the same spec).
4. `Tools` and `Settings` open what they opened, and the Tools screen's rows are unchanged (`features/tools.feature`, `npm run test:bdd`).
5. The gate passes.

## How this was measured and drawn

A throwaway Playwright spec at 390x844 (Chromium, touch on) opened the build of main at `3740b1175` on Isaiah 8, read the boxes of the header, the chips row, the text, the chapter line, the
floating `?` and each door of the Verse view's line, walked today's route to the timeline, and read the split's settings after `Close`. A second one drew the proposed controls into the
same pages (the button on the foot row, the `Split` row of the Menu, the reordered line with `Timeline`) and took the four pictures under `docs/reach-timeline-split/`. The dock, the strip
and the text in them are the real app's; only the added button, row and word are drawn. Neither spec is kept, and no app code was changed. The distance of the chapter line from the edge of
the glass in his picture was read from the picture (1080 by 2340 px).
