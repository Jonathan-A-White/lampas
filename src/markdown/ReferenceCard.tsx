// src/markdown/ReferenceCard.tsx — a Bible reference in the tutor's answer (mw-5r3p30.133), the pop-up Logos gives a verse: a tap on the link opens a small card
// under it with the reference as its heading, the passage as the Reader draws it now (English, the Weave with his weave settings, or Greek, mw-5r3p30.697) and Open,
// which opens the Reader on the verse's chapter with the verse brought to the top and the rest above and below it (never the Verse view). A whole chapter ('Micah 5') is headed by the chapter alone and shows every verse of it, scrolling in the card (a range of chapters shows its first chapter). Lampas holds every book of the Bible (books.ts isHeld, by the data it has), so that card is the Old Testament's too and Daniel 2:28-29 opens in the Reader; a book it holds no data for says 'Not in Lampas yet' and has no Open: with Logos linked in Settings it has 'Open in Logos' instead (a held Old Testament card has it too, second to Open), at that
// verse (a whole chapter at its first) in the Bible he chose there (src/resources/logosBible.ts), and with no Bible app linked a link to Settings where he links Logos. A tap outside the
// card (not on the reference itself: a second tap there changes nothing, mw-5r3p30.429), Close, Escape or Back closes it and nothing moves (it is a sheet for Back, src/ui/sheetBack.ts). The card sits below the reference, or above it when
// there is no room below, so it never covers what was tapped.
import { useStillLoading } from '../reader/useStillLoading';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { loadChapter, sourceLanguage, type Chapter, type Verse } from '../data/chapter';
import { TRANSLATION_NAME } from '../reader/englishSource';
import { apocryphaBookOf } from '../data/apocrypha';
import { isHebrewBook, otBookOf, referenceName } from '../data/books';
import { AnotherBookButton } from '../library/InLogosDoors';
import { getLogosBibles, ownedResources } from '../data/repositories';
import { useStudyResources } from '../useStudyResources';
import { offeredBibleFor } from '../library/bibleParts';
import { playAllIndexOf, movePlayAllTo } from '../lists/playAllHandle';
import { openAtVerse } from '../nav/readerRequest';
import { useOffRun } from '../overRun';
import { openSettingsSection } from '../settings/link';
import { verseLink } from '../resources/logosBible';
import { armFallback } from '../resources/openApp';
import { clearPlace, getPlace, refKey, subscribePlace } from '../speech/passagePlace';
import { getPassagePlayer, onPassageChange, pausePassage, playPassages, resumePassage, stopPassage } from '../speech/passagePlayer';
import { afterSheetEntryGone, useSheetBack } from '../ui/sheetBack';
import { VerseText } from '../reader/VerseText';
import { settingsFor, useViewSettings } from '../reader/useViewSettings';
import { useWoven } from '../reader/useWoven';
import { isOrdered, rowAttrs } from '../reader/sourceText';
import { cardForm, isSeptuagint, lampasNumber } from '../reader/septuagint';
import { septuagintGapsSetting } from '../settings/definitions/septuagintGaps';
import { useSetting } from '../settings/store';
import { textClass } from '../reader/textClass';
import { MARGIN, WIDTH, spotFor, type Spot } from './cardSpot';
import { DialogAskTutor } from '../AskTutor';
import { useSheetTalk } from '../tutor/sheetTalk';
import { useOnline } from '../ui/online';
import { SWIPE_AWAY_CLASS, SWIPE_HINT_CLASS, SWIPE_LEAVING_CLASS, useSwipeAway } from '../ui/swipeAway';
import { KeepOnPhoneLink } from '../ui/KeepOnPhoneLink';
import { cardOf, elsewhereOf, referenceHash, type HeldPlace, type ReferenceCard as Card } from './verseLinks';

/** The edition its Greek follows; the translation the reader's English is depends on the testament (the Old Testament's is the Berean Standard Bible, the New's the Majority Standard Bible; mw-5r3p30.1088). */
const GREEK_TEXT = 'Robinson-Pierpont Greek';
const HEBREW_TEXT = 'Westminster Leningrad Codex';

/** `null` while the chapter loads, `'failed'` when it cannot be had. */
type Passage = Chapter | 'failed' | null;

/** The indices of the Greek words of `verse` that are `form`: the first place it stands (a form that stands twice in a verse is marked at its first place). A phrase's form ('εἰ μὴ', Review's εἰ μή) marks each of its words. */
const markedIn = (chapter: Chapter, verse: Verse, form: string): ReadonlySet<number> => {
  // a Septuagint form is asked about without Swete's mark (cardForm), so it is found the same way
  const parts = form.split(' ');
  const at = verse.g.findIndex((_, i) => parts.every((part, k) => verse.g[i + k] !== undefined && cardForm(chapter, verse.g[i + k]) === part));
  return new Set(at < 0 ? [] : parts.map((_, k) => at + k));
};

/** The passage as the Reader would draw it, in his view and Weave, with the Greek word `mark` marked when there is one (mw-5r3p30.652). The words are plain text: a tap on a card opens nothing. */
function MarkedPassage({ chapter, held, mark }: { chapter: Chapter; held: HeldPlace; mark?: string }) {
  const saved = useViewSettings();
  // the dial of the chapter's own language decides the view and the weave, as it does in the Reader (mw-gdcyf98.3)
  const settings = saved && settingsFor(saved, chapter);
  const source = sourceLanguage(chapter);
  const woven = useWoven(chapter, settings ?? {});
  const still = useStillLoading(!settings);
  // Show manuscript gaps governs Brenton's brackets in a Septuagint card's English as it does in the chapter (mw-u2w5klk.348)
  const gapsOn = useSetting(septuagintGapsSetting) === 'on';
  const gaps = isSeptuagint(chapter) ? gapsOn : undefined;
  if (!settings) return <p role="status" className="py-1 text-base text-muted">{still ? 'Still loading. Close this card and open it again.' : 'Loading…'}</p>;
  // a reference is in Lampas's verses; a Septuagint chapter's own numbers are the Greek's (Greek 9:22 is Psalm 10:1), so its verses are found by the Lampas verse they answer (mw-u2w5klk.18)
  const inRange = chapter.verses.map((v, i) => ({ v, i })).filter(({ v }) => lampasNumber(chapter, v) >= held.first && lampasNumber(chapter, v) <= held.last);
  return (
    <p data-reference-text data-view={settings.view} {...rowAttrs(settings.view, source, isOrdered(woven))} className={`break-words leading-snug ${textClass(settings.view, source)}`}>
      {inRange.map(({ v, i }, k) => (
        <span key={v.n}>
          {inRange.length > 1 ? <sup className="mr-0.5 font-sans text-xs text-muted">{lampasNumber(chapter, v)}</sup> : null}
          <VerseText verse={v} view={settings.view} source={source} gaps={gaps} woven={woven?.[i] ?? null} onLook={() => undefined} marked={mark === undefined ? undefined : markedIn(chapter, v, mark)} still />
          {k < inRange.length - 1 ? ' ' : ''}
        </span>
      ))}
    </p>
  );
}

/** Settings, scrolled to the Study resources, where Logos is linked. */
const LINK_LOGOS_HASH = '#/settings?section=resources';

/** An Old Testament place, for a link to a Bible app: the book's code, the chapter and the verse (none for a whole chapter). */
export interface ElsewherePlace {
  book: string;
  chapter: number;
  verse?: number;
}

/** 'Open in Logos' at `place`, in the Bible he chose in Settings; nothing while Logos is not linked or the place has no link there. `className` is its look. */
function LogosDoor({ place, className }: { place: ElsewherePlace; className: string }) {
  const resources = useStudyResources();
  const bibles = useLiveQuery(getLogosBibles, []);
  const owned = useLiveQuery(ownedResources, []);
  const bible = bibles !== undefined && owned !== undefined ? offeredBibleFor(place.book, bibles, owned) : undefined;
  const link = resources?.on.includes('logos') && bible !== undefined ? verseLink(place.book, place.chapter, place.verse ?? 1, bible) : undefined;
  if (!link) return null;
  return (
    <a href={link.url} data-fallback={link.fallback} onClick={() => armFallback(link.fallback)} className={className}>
      Open in Logos<span aria-hidden="true"> ↗</span>
    </a>
  );
}

/** What a card for a place Lampas holds no data for says under its heading: that Lampas lacks it and where to read it instead. `onSettings` opens Settings. `said` is false where the
 *  words 'Not in Lampas yet' are already said above it (the notice a link leaves under the header). */
export function ElsewhereLine({ place, said = true, onSettings }: { place: ElsewherePlace | null; said?: boolean; onSettings?: () => void }) {
  const resources = useStudyResources();
  const bibles = useLiveQuery(getLogosBibles, []);
  const owned = useLiveQuery(ownedResources, []);
  const not = said ? 'Not in Lampas yet' : null;
  if (!resources || bibles === undefined || owned === undefined) return not ? <p className="py-1 text-lg text-muted">{not}</p> : null;
  const bible = place ? offeredBibleFor(place.book, bibles, owned) : undefined;
  const link = resources.on.includes('logos') && place && bible !== undefined ? verseLink(place.book, place.chapter, place.verse ?? 1, bible) : undefined;
  if (!link) {
    return (
      <p className="py-1 text-lg text-muted">
        {not ? `${not}. ` : null}
        {onSettings ? <a href={LINK_LOGOS_HASH} onClick={(e) => { e.preventDefault(); onSettings(); }} className="text-accent underline">Link Logos in Settings</a> : 'Link Logos in Settings'} to open it there.
      </p>
    );
  }
  return (
    <>
      {not ? <p className="py-1 text-lg text-muted">{not}</p> : null}
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <a
          href={link.url}
          data-fallback={link.fallback}
          onClick={() => armFallback(link.fallback)}
          className="inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-base font-medium text-accent-fg"
        >
          Open in Logos<span aria-hidden="true"> ↗</span>
        </a>
        {/* the second door: his Bibles and interlinears that cover the place (docs/design/library-at-scale.md 3.6; Lampas lists no commentary of the Old Testament) */}
        {place ? (
          <AnotherBookButton
            place={{ book: place.book, chapter: place.chapter, verse: place.verse ?? 1 }}
            name={`${referenceName((otBookOf(place.book) ?? apocryphaBookOf(place.book))?.name ?? place.book)} ${place.chapter}:${place.verse ?? 1}`}
            className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-base font-medium text-accent active:bg-line"
          />
        ) : null}
      </div>
    </>
  );
}

/** True when a tap at (x, y) is on the reference that opened the card: the backdrop covers it, but a second tap there is not one outside the card. */
function onReference(reference: HTMLElement | null, x: number, y: number): boolean {
  return [...(reference?.getClientRects() ?? [])].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
}

const PLAY_BUTTON = 'inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-base font-medium text-accent active:bg-line';

/** Play, Pause and Stop for the card's passage (mw-9q8wp1.4): Play reads it through the passage player, in the language he reads in; an Old Testament card's Play says that no
 *  Old Testament is present. While the card's own reference is being read, Play is Pause (Resume once paused) and Stop. Closing the card stops it (ReferenceCardView). A card of a list's reference (`listed`) while that list's Play all is going has no reading of its own: its button, 'Play all from here',
 *  moves Play all there (src/lists/playAllHandle.ts, mw-zbgo4ep.73), and the reference Play all is at has Play all's Pause, Resume and Stop. */
function PlayControls({ card, listed }: { card: Card; listed: boolean }) {
  const player = useSyncExternalStore(
    (listener) => onPassageChange(listener),
    getPassagePlayer,
    getPassagePlayer,
  );
  const key = refKey(card.heading);
  const place = useSyncExternalStore(subscribePlace, () => getPlace(key), () => null);
  // a swipe up on the Resume pair forgets the saved place for good (mw-fnvjof.17.402, his word on mw-fnvjof.17.399): the pair slides up and fades, then the place is cleared and Play is left;
  // Resume is offered again only after he next listens to this reference and a new place is saved (src/ui/swipeAway.ts). A small grab handle on the pair hints that it can be swiped.
  const { away, leaving, bind } = useSwipeAway(place?.label ?? '', () => clearPlace(key));
  const going = leaving ? ` ${SWIPE_LEAVING_CLASS}` : '';
  // a reference of a list whose Play all is going (playing or paused): that Play all is the reading, so this card's controls are its own, or, for another reference, a move of Play all here (mw-zbgo4ep.73)
  const inPlayAll = listed && player.state !== 'idle' && playAllIndexOf(card.heading) >= 0;
  const readNow = inPlayAll && player.current?.heading === card.heading;
  if (inPlayAll && !readNow) {
    return (
      <button type="button" onClick={() => movePlayAllTo(card.heading)} className={PLAY_BUTTON}>
        <span aria-hidden="true">▶ </span>
        Play all from here
      </button>
    );
  }
  if (!readNow && (player.state === 'idle' || player.current !== card)) {
    // where he stopped reading this reference is kept: Resume goes on from that verse, 'From the start' clears it (mw-5r3p30.1236)
    const kept = place && place.heading === card.heading && place.verse > 0 && !away ? place : null;
    return (
      <span {...(kept ? bind : {})} className="contents">
        <button type="button" onClick={() => playPassages([card], kept ? { verse: kept.verse, place: key } : { place: key })} className={kept ? `${PLAY_BUTTON} relative pt-2 ${SWIPE_AWAY_CLASS}${going}` : PLAY_BUTTON}>
          {kept ? <span aria-hidden="true" data-swipe-hint className={SWIPE_HINT_CLASS} /> : null}
          <span aria-hidden="true">▶ </span>
          {kept ? `Resume · ${kept.label}` : 'Play'}
        </button>
        {kept ? (
          <button
            type="button"
            onClick={() => {
              clearPlace(key);
              playPassages([card], { place: key });
            }}
            className={`inline-flex min-h-11 items-center rounded-lg px-3 text-base text-muted underline ${SWIPE_AWAY_CLASS}${going}`}
          >
            From the start
          </button>
        ) : null}
      </span>
    );
  }
  return (
    <>
      {player.state === 'playing' ? (
        <button type="button" onClick={pausePassage} className={PLAY_BUTTON}>Pause</button>
      ) : (
        <button type="button" onClick={resumePassage} className={PLAY_BUTTON}>Resume</button>
      )}
      <button type="button" onClick={stopPassage} className={PLAY_BUTTON}>Stop</button>
    </>
  );
}

function ReferenceCardView({ card, listed, place, mark, from, anchor, onClose, onOpen, onSettings }: { card: Card; listed: boolean; place: ElsewherePlace | null; mark?: string; from?: ReferenceFrom; anchor: RefObject<HTMLElement | null>; onClose: () => void; onOpen?: () => void; onSettings?: () => void }) {
  useSheetBack(onClose);
  const { held } = card;
  const online = useOnline();
  const [passage, setPassage] = useState<Passage>(null);
  const saved = useViewSettings();
  // the view the passage is drawn in: by the dial of its chapter's language (the Greek one's until the chapter has loaded)
  const view = saved && settingsFor(saved, passage !== null && passage !== 'failed' ? passage : {}).view;
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  // z-40 (drawn into document.body), over the Talk sheet (z-10): the ? asks about the reference the card shows, in a Talk drawn inside the card's layer so it stands in front (mw-5r3p30.1124)
  const ask = useSheetTalk({
    name: 'Reference card',
    facts: [
      { label: 'Reference', value: card.heading },
      held ? { label: 'Shown in', value: view === 'greek' ? (passage !== null && passage !== 'failed' && sourceLanguage(passage) === 'hbo' ? HEBREW_TEXT : GREEK_TEXT) : TRANSLATION_NAME[otBookOf(held.book) ? 'bsb' : 'msb'] } : { label: 'In Lampas', value: 'Not in Lampas yet' },
      mark ? { label: 'Marked word', value: mark } : null,
      from ? { label: 'Cross-reference from', value: from.verse } : null,
      from?.phrase ? { label: 'Phrase', value: from.phrase } : null,
    ],
    suggestions: [...(from ? [`How does ${card.heading} bear on ${from.verse}?`] : []), `What is ${card.heading} about?`, `How does ${card.heading} fit the verses around it?`],
  });

  const stillPassage = useStillLoading(!!held && passage === null);
  useEffect(() => {
    if (!held) return;
    let live = true;
    loadChapter(held.book, held.chapter).then(
      (loaded) => live && setPassage(loaded),
      () => live && setPassage('failed'),
    );
    return () => {
      live = false;
    };
  }, [held]);

  // closing the card (Close, Open, a tap outside, Escape, Back) stops what it is reading, and only that
  useEffect(
    () => () => {
      if (getPassagePlayer().current === card) stopPassage();
    },
    [card],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Placed once drawn, and again when its text arrives or the screen turns (the card's own height is read from its content).
  useLayoutEffect(() => {
    const place = (): void => {
      if (!anchor.current || !box.current || !layer.current) return;
      const rect = layer.current.getBoundingClientRect();
      const inset = Number.parseFloat(getComputedStyle(layer.current).paddingBottom) || 0;
      // the text's least height: three of its lines, or all of a shorter verse (a card whose side leaves less takes the whole layer, mw-indx1x6.73)
      const verse = box.current.querySelector<HTMLElement>('[data-reference-text]');
      const line = verse ? Number.parseFloat(getComputedStyle(verse).lineHeight) : Number.NaN;
      const body = verse && line > 0 ? Math.min(3 * line, verse.offsetHeight) : 0;
      const next = spotFor(anchor.current.getBoundingClientRect(), box.current.scrollHeight, rect, (head.current?.offsetHeight ?? 0) + (foot.current?.offsetHeight ?? 0) + 2, inset, body);
      setSpot((was) => (was && was.top === next.top && was.bottom === next.bottom && was.left === next.left && was.width === next.width && was.maxHeight === next.maxHeight ? was : next));
    };
    place();
    window.addEventListener('resize', place);
    // the visible area shrinks and grows under a bar or a keyboard without the window resizing
    window.visualViewport?.addEventListener('resize', place);
    // the layer starts below the bars: it is resized when a bar comes or goes; the card itself grows when its text arrives
    const watch = typeof ResizeObserver === 'undefined' || !layer.current ? undefined : new ResizeObserver(place);
    if (watch && layer.current) watch.observe(layer.current);
    if (watch && box.current) watch.observe(box.current);
    // the verse is drawn a moment after the card (its view settings load): a card already at its side's largest does not change size then, so the text's arrival is watched too
    const drawn = typeof MutationObserver === 'undefined' || !box.current ? undefined : new MutationObserver(place);
    if (drawn && box.current) drawn.observe(box.current, { childList: true, subtree: true });
    return () => {
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
      watch?.disconnect();
      drawn?.disconnect();
    };
  }, [anchor, passage]);

  // a verse longer than the card's box scrolls inside it: the marked word is brought into the box, so it is read without a scroll (mw-indx1x6.73). It is done when the verse is
  // drawn (a moment after the card: its view settings load) and when the box is sized (the card's place is found after its text is), not on every scroll of his own.
  useLayoutEffect(() => {
    const scroller = text.current;
    if (!scroller) return;
    const bring = (): void => {
      const word = scroller.querySelector<HTMLElement>('[data-marked]');
      if (!word) return;
      const inBox = scroller.getBoundingClientRect();
      const at = word.getBoundingClientRect();
      if (at.top < inBox.top) scroller.scrollTop -= inBox.top - at.top;
      else if (at.bottom > inBox.bottom) scroller.scrollTop += Math.min(at.bottom - inBox.bottom, at.top - inBox.top);
    };
    bring();
    const drawn = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(bring);
    drawn?.observe(scroller, { childList: true, subtree: true });
    const sized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(bring);
    sized?.observe(scroller);
    return () => {
      drawn?.disconnect();
      sized?.disconnect();
    };
  }, []);

  return createPortal(
    <div ref={layer} data-reference-backdrop style={{ paddingBottom: 'var(--lp-bar-inset)' }} className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); if (!onReference(anchor.current, e.clientX, e.clientY)) onClose(); }}>
      <div
        ref={box}
        role="dialog"
        aria-label={card.heading}
        data-reference-card
        onClick={(e) => e.stopPropagation()}
        style={spot ? { top: spot.top, bottom: spot.bottom, left: spot.left, width: spot.width, maxHeight: spot.maxHeight } : { top: 0, left: MARGIN, width: Math.min(WIDTH, window.innerWidth - 2 * MARGIN), visibility: 'hidden' }}
        className="absolute flex flex-col overflow-hidden rounded-xl border border-line bg-surface text-fg shadow-lg"
      >
        <div data-door-clear ref={head} className="flex items-center justify-between gap-2 px-4 pt-2">
          <h2 className="text-lg font-semibold">{card.heading}</h2>
          <button type="button" onClick={onClose} className="-mr-2 min-h-11 min-w-11 rounded-lg px-2 text-base text-muted">
            Close
          </button>
        </div>
        {/* pt-1.5: a marked word's own box stands a few px above its line, and the box clips at its top edge */}
        <div ref={text} className="min-h-0 flex-1 overflow-y-auto px-4 pb-2 pt-1.5">
          {!held ? (
            <ElsewhereLine place={place} onSettings={onSettings} />
          ) : passage === null ? (
            <p role="status" className="py-1 text-base text-muted">{stillPassage ? 'Still loading. Close this card and open it again.' : 'Loading…'}</p>
          ) : passage === 'failed' ? (
            <div role="status" className="py-1 text-base text-muted">
              <p>{online ? 'This passage could not be fetched.' : 'This passage is not on this phone yet, and you are offline.'}</p>
              {onSettings ? <KeepOnPhoneLink onOpen={onClose} className="mt-1 block min-h-11 content-center text-base text-accent underline" /> : null}
            </div>
          ) : (
            <MarkedPassage chapter={passage} held={held} mark={mark} />
          )}
        </div>
        <div ref={foot} className="flex flex-col gap-1 border-t border-line px-4 py-2">
          {held ? <span className="text-sm text-muted">{view === 'greek' ? (passage !== null && passage !== 'failed' && sourceLanguage(passage) === 'hbo' ? HEBREW_TEXT : GREEK_TEXT) : TRANSLATION_NAME[otBookOf(held.book) ? 'bsb' : 'msb']}</span> : null}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <PlayControls card={card} listed={listed} />
            </div>
            {held && onOpen ? (
              <button type="button" onClick={onOpen} className="min-h-11 rounded-lg bg-accent px-5 text-base font-medium text-accent-fg">
                Open<span aria-hidden="true"> ›</span>
              </button>
            ) : null}
          </div>
          {/* the Old Testament's second door, Logos at the verse, one tap away (mw-5r3p30.840); the New Testament's cards have none */}
          {held && isHebrewBook(held.book) ? (
            <div className="flex">
              <LogosDoor place={{ book: held.book, chapter: held.chapter, verse: held.first }} className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-base font-medium text-accent active:bg-line" />
            </div>
          ) : null}
        </div>
      </div>
      {/* a tap inside the Talk is not a tap outside the card (the layer closes the card on one): React bubbles it through the portal's parents */}
      <div onClick={(e) => e.stopPropagation()}>
        <DialogAskTutor {...ask} />
      </div>
    </div>,
    document.body,
  );
}

/** Where a card was opened from, when it is a chip of a verse's list of cross-references (src/xrefs/XrefSheet.tsx): the verse as the Reader names it ('Ezra 3:11') and the phrase of it the open group is about (none for the verse as a whole).
 *  The card tells the tutor both with its ? and offers 'How does Psalm 106:1 bear on Ezra 3:11?' first (mw-fnvjof.17.433). */
export interface ReferenceFrom {
  verse: string;
  phrase?: string;
}

/** A reference link in an answer: the words stay where they are; a tap opens the card. With `mark` (a Greek form, as a Review question gives it) the card shows
 *  the passage as the Reader draws it, in his view and Weave, with that word marked, instead of the plain English (mw-5r3p30.652). `onLeave` is called before Open opens the reader (the Talk sheet closes there). `replacing`: Open puts the Reader in the place of the screen's own entry rather than after it (the Share to Lampas list, whose
 *  entries Back must find again: src/nav/route.ts replaceReader).
 *  A reference found by name rather than written for the tutor's `cardOf` (Share to Lampas lists 'Song of Solomon 2:1', 'Gen. 1:28' with their book known) gives
 *  its `old` Testament place and `heading`, or, for the New Testament, its `found` card (what `referencesIn` gives), and a `className`, `href` (what a long press has) and `data` of its own. */
export function ReferenceLink({ written, onLeave, replacing, listed, old, found, mark, from, className, href, data, children }: { written: string; onLeave?: () => void; replacing?: boolean; listed?: boolean; mark?: string; from?: ReferenceFrom; old?: { heading: string; place: ElsewherePlace }; found?: Card; className?: string; href?: string; data?: Record<string, string>; children: ReactNode }) {
  const card = useMemo(() => (old ? { heading: old.heading, held: null } : found ?? cardOf(written, mark !== undefined)), [written, old, found, mark]);
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLAnchorElement>(null);
  // Open leaves for the Reader and the Settings link for Settings: over a run (a talk over a drill) the one guard gives nothing and the card only reads the verse (src/overRun.ts, mw-indx1x6.98)
  const offRun = useOffRun();
  if (!card) return <>{children}</>;
  const held = card.held;
  return (
    <>
      <a
        ref={anchor}
        href={href ?? referenceHash(written)}
        aria-haspopup="dialog"
        className={className}
        {...data}
        onClick={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        {children}
      </a>
      {open ? (
        <ReferenceCardView
          card={card}
          listed={listed === true}
          place={old ? old.place : found ? null : elsewhereOf(written)}
          mark={mark}
          from={from}
          anchor={anchor}
          onClose={() => setOpen(false)}
          onOpen={offRun(() => {
            if (!held) return;
            onLeave?.();
            setOpen(false);
            // History: a reference, from the verse whose cross-reference this is; a whole chapter's card names no verse (src/history/means.ts)
            const left = from ? cardOf(from.verse, true)?.held : undefined;
            const said = { means: 'reference' as const, ...(left && { from: { book: left.book, chapter: left.chapter, verse: left.first } }), ...(card.through !== undefined && { verse: undefined }) };
            if (replacing) afterSheetEntryGone(() => openAtVerse(held.book, held.chapter, held.first, true, said));
            else openAtVerse(held.book, held.chapter, held.first, false, said);
          })}
          onSettings={offRun(() => {
            onLeave?.();
            setOpen(false);
            openSettingsSection('resources');
          })}
        />
      ) : null}
    </>
  );
}
