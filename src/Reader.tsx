// src/Reader.tsx — a chapter verse by verse (Romans 8 on a fresh install; the title opens the picker, src/ChapterPicker.tsx): the composition (docs/module-map.md R1).
// It draws with src/reader/ (ChapterText, VerseText, ReaderHeader, ChapterFailed), reads through useReaderSettings, useChapter, useWoven, useReadFrom and
// useReaderTutor, and keeps the scroll, reading-position and selection effects. English (the MSB) | Greek (Byzantine); every word is tappable and opens the
// word sheet; a tapped verse number opens the Verse view (src/VerseView.tsx, docs/verse-view.md) over the Reader as a Back step of its own (src/nav/route.ts
// openVerse), and a section heading opens it for its passage (src/data/passage.ts). The address is the truth: its verse (v) is "selected" while the view is open.
// The selection, the view and the weave are told to the rest of the app on the event bus (src/events/bus.ts, docs/events.md). The chapter comes from
// /data/<book>/<n>.json; which chapter is open is the address's (b and c), else the one last open (src/data/readerChapter.ts); a chapter is a
// ReaderBody keyed by it, so choosing another starts the screen afresh.
import { useLiveQuery } from 'dexie-react-hooks';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReadHold } from './ReadCheck';
import { VerseView } from './VerseView';
import { useVerseAction } from './verse/action';
import { Away } from './Away';
import { setImmersiveReader } from './appearance/appearanceSync';
import { moveBox, useImmersive, useImmersiveSetting, useScrolledPercent } from './immersive';
import { PlaceLine } from './PlaceLine';
import { HoldRow, LiveRange } from './copy/HoldRow';
import { copyReference, copyUnitOf } from './copy/format';
import { Onward } from './copy/Onward';
import { useCopyDrag } from './copy/useCopyDrag';
import { useCopyHold } from './copy/useCopyHold';
import { ImmersiveHint } from './ImmersiveHint';
import { ReaderControls } from './ReaderControls';
import { Dock } from './reader/split/Dock';
import { useSplit } from './reader/split/useSplit';
import { HISTORY_ROW_MIN, TEXT_ROW_MIN, TIMELINE_ROW_MIN } from './reader/split/splitSize';
import { closeSplit, keepSplitLink, noteDockVerse, keepSplitHistory, openSplitWithHistory, openSplitWithMap, openSplitWithText, openSplitWithTimeline, partDock, takeVerseBeside, useDockDoorOpens, useDockHold, useSplitHistory, useSplitLink, useSplitOpen, useSplitText, useSplitTimeline } from './reader/split/splitSettings';
import { useHandAtOnce } from './settings/hand';
import { DockDoor } from './reader/split/DockDoor';
import { DockBackHint } from './reader/split/DockBackHint';
import { TextDock } from './reader/split/TextDock';
import { HistoryDock } from './reader/split/HistoryDock';
import { SplitChooser } from './reader/split/SplitChooser';
import { useDockedText } from './reader/split/useDockedText';
import { OWN_NUMBERS, topVerse, useLinkedScroll, type PassageNumbers } from './reader/split/useLinkedScroll';
import { noTextFor, splitTextNamed } from './reader/split/splitTexts';
import { passageMarks, passageNumbers } from './reader/split/splitPairing';
import { openMaps } from './maps/openMaps';
import { MapDockBody } from './maps/MapDock';
import { LAYOUT as TIMELINE } from './timeline/design';
import { TimelineDock } from './timeline/TimelineDock';
import { useTimelineDock } from './timeline/useTimelineDock';
import { dockedTitle, MAP_CREDIT_ROW, useDockedMap } from './maps/useDockedMap';
import { useAiAllowed } from './gate/licenceContext';
import { LicenceTip } from './gate/LicenceTip';
import { FootNav } from './history/FootNav';
import { SmallThread } from './history/SmallThread';
import { useReportSpot } from './history/spot';
import { useJourney } from './history/useJourney';
import { TalkSheet } from './Talk';
import { ErrorBoundary } from './ErrorBoundary';
import { sourceLanguage, type SourceLanguage, type Verse } from './data/chapter';
import { loadBookTimings } from './data/audioTimings';
import { onConnectionChange } from './speech/connection';
import { timingsReady, timingsWarmFor } from './speech/voiceDecision';
import { chooseReading, getGrammarApproach, getGreekPronunciation, setReaderView, talkRef, type ReaderView } from './data/repositories';
import { chapterOf, getOpenChapter, setOpenChapter, setOpenReadLanguage, type OpenChapter } from './data/readerChapter';
import { neighbours, verseNeighbours } from './data/neighbours';
import { passageAt, passageVerse, passagesOf, rangeOf, unitId, type Passage } from './data/passage';
import { useOnward } from './reader/useOnward';
import { approachOf, DEFAULT_APPROACH, lessonForRange, passageLabel } from './approaches';
import { ChapterNav } from './ChapterNav';
import { ReaderSeamNote } from './SeamNote';
import { ChapterPicker } from './ChapterPicker';
import { latest, publish, useLatest } from './events/bus';
import { blocksOf, DEFAULT_LAYOUT } from './layout/layouts';
import { LinkOpener } from './nav/LinkOpener';
import { pendingLink, takeLink } from './nav/linkRequest';
import { lemmaSheet, linkOf } from './nav/links';
import { answerReadHere, bringVerse, openAtVerse, pendingRead, pendingRequest, reopenTalk, takeRead, takeRequest } from './nav/readerRequest';
import { closeVerse, entryNumber, openPassage, openVerse, openVerseRange, readerOf, replaceReader, routeOf, useAddress } from './nav/route';
import { hasKeptScroll, useScrollMemory } from './nav/scrollMemory';
import { useReadChecks } from './useReadChecks';
import { stepOf, stepOfVerse } from './reader/steps';
import { LinkNotice } from './reader/LinkNotice';
import { SwipeNote } from './reader/SwipeNote';
import { type SwipeEnd, swipeBlocked, useChapterSwipe } from './reader/useChapterSwipe';
import { canCross, crossChapter } from './reader/crossChapter';
import { flipSeptuagint, useBringFlipped } from './reader/flipSeptuagint';
import { useBringLastVerse, useNoteLastVerse } from './reader/lastPlace';
import { GAP, useBringVerse } from './reader/useBringVerse';
import { topVerseOf, useKeepTopVerse, weavedWordsKey } from './reader/useKeepTopVerse';
import { usePages } from './reader/usePages';
import { useSetting } from './settings/store';
import { layRp2026English } from './data/rp2026English';
import { Rp2026Sheet } from './reader/Rp2026Sheet';
import { bibleVoiceSetting } from './settings/definitions/bibleVoice';
import { readingModeSetting } from './settings/definitions/readingMode';
import { rp2026EnglishSetting } from './settings/definitions/rp2026English';
import { septuagintGapsSetting } from './settings/definitions/septuagintGaps';
import { septuagintSetting } from './settings/definitions/septuagint';
import { leaveSheetsThen, useSheetOpen } from './ui/sheetBack';
import { TrailChip } from './kit/peek/react';
import { leaveXrefPlace, pendingXrefReturn, reopenXrefs, takeXrefReturn, useTrailNow, watchXrefReturn, xrefTrail, type XrefPlace } from './xrefs/trail';
import { CHIP, CHIP_PLAIN } from './chipStyle';
import { BOOKS, bookOf, isHebrewBook, referenceName, shortTitleOf } from './data/books';
import { ChapterFailed } from './reader/ChapterFailed';
import { ChapterStill } from './reader/ChapterStill';
import { useStillLoading } from './reader/useStillLoading';
import { useDbBlocked } from './data/dbBlocked';
import { db } from './data/db';
import { useChapter } from './reader/useChapter';
import { holdDrawn } from './reader/drawn';
import { useReadFrom } from './reader/useReadFrom';
import { useWoven } from './reader/useWoven';
import { wovenReading } from './services/reading';
import { chosenHebrewPronunciation, pronunciationOf } from './speech/pronunciation';
import { GREEK_VIEW_FROM } from './settings/definitions/greekInterest';
import { ReaderHeader } from './reader/ReaderHeader';
import { useReaderSettings, useSettingsLate, type ReaderSettings } from './reader/useReaderSettings';
import { crossRefsSetting } from './settings/definitions/crossRefs';
import { useCrossRefs } from './reader/crossRefs';
import type { VerseXrefs } from './reader/VerseText';
import { answeredVerses, groupsOf, letterNames, lettersOf, septuagintGroups } from './xrefs/letters';
import type { XrefGroup } from './xrefs/load';
import { XrefSheet } from './xrefs/XrefSheet';
import { useXrefs, useXrefWash } from './xrefs/useXrefs';
import { useReaderVariants, variantsLayoutKey, type ShownUnit } from './reader/variants';
import { VariantSheet } from './reader/VariantSheet';
import { VariantKeyBar, VariantKeySheet } from './reader/VariantKey';
import { VariantKeyContext } from './reader/variantKeyContext';
import { sharingKeys, unitKey } from './reader/readingSets';
import { readDraft, talkDraftKey, writeDraft } from './ui/unsentDraft';
import { useAppearanceKey } from './ui/useAppearanceKey';
import { askAboutVariant, clearVariantAsked, VARIANT_QUESTION } from './tutor/variantFacts';
import { useReaderTutor } from './reader/useReaderTutor';
import { READER_SUGGESTIONS } from './tutor/screen';
import { useDoorTarget } from './tutor/door';
import { useTalk } from './useTalk';
import { voiceTurnWaits } from './handsFree/voiceTurn';
import { useVoiceTutor } from './reader/useVoiceTutor';
import { speakTutor, startAnswerWhenSeen } from './speech/tutorVoice';
import { getReading, isReadingOf, pauseReading, PASSAGE_LISTEN, stopReading, updatePlan, useReading, type ChapterRef } from './speech/readAloud';
import { continueInto, readerDrawn, readOnFrom } from './speech/crossing';
import { DataVoiceQuestion } from './speech/DataVoiceQuestion';
import { answerRuns, syllableRuns } from './speech/answerRuns';
import { spokenAnswer } from './talk/drawnLinks';
import { ReaderChips } from './ReaderChips';
import { TeachSheet } from './TeachSheet';
import { useNewWords } from './useNewWords';
import { usePace } from './usePace';
import { TipCard } from './tips/TipCard';
import { SeptuagintDoor } from './reader/SeptuagintDoor';
import { SeptuagintNote } from './reader/SeptuagintNote';
import { SeptuagintSources } from './reader/SeptuagintSources';
import { englishRows, isSeptuagint, lampasNumber, SEPTUAGINT_SUBTITLE, septuagintAligned, septuagintSettings, septuagintTitle, septuagintView, septuagintWeaveNoted } from './reader/septuagint';
import { useNotReadyName } from './reader/useNotReadyName';
import type { InterestLang } from './settings/definitions/interest';
import { ReadingBar, ResumeOffer } from './speech/ReadControls';
import { BarSlot } from './speech/SpeakingBarSlot';
import { useBarShown } from './speech/barShown';
import { warmVoices } from './speech/greek';
import { WordSheet, type Lookup } from './WordSheet';
import { PassageText, ParagraphView, SectionHeading, VerseLine } from './reader/ChapterText';
import { hasHebrewNumbers, VerseNumberingProvider } from './reader/verseNumbering';
import { verseNumbersSetting } from './settings/definitions/verseNumbers';
import { VerseText } from './reader/VerseText';
import { isHolding } from './talk/holding';

const NO_SETTINGS: Partial<ReaderSettings> = {};
const NO_VERSES: readonly number[] = [];
const EMPTY_LEMMAS: ReadonlySet<string> = new Set();
/** What a tap on a Septuagint English chunk paired to no Greek word does in the Verse view, whose verse is already open (VerseProps.onUnlinked, mw-u2w5klk.278) */
const stay = (): void => undefined;

/** The chapter the Reader shows: the one the address names (a book and chapter; a chapter alone is Romans), else the one last open. */
function openFrom(address: string): OpenChapter {
  const named = readerOf(address);
  if (named.book === undefined && named.chapter === undefined) return getOpenChapter();
  return chapterOf(named.book ?? 'rom', named.chapter ?? 1) ?? getOpenChapter();
}

/** The section passage the Verse view's arrows step from: the range itself when a heading starts it, else the passage its first verse stands in (a lesson's range runs across headings). */
function arrowsFrom(passages: Passage[], range: Passage): Passage {
  return passages.find((p) => p.first === range.first) ?? passages.find((p) => p.first <= range.first && range.first <= p.last) ?? range;
}

export function Reader() {
  const address = useAddress();
  // A link in the address (#/?ref=… or #/?word=…) is resolved first and replaced by the plain reader address (src/nav/LinkOpener.tsx).
  const link = linkOf(address);
  if (link) return <LinkOpener link={link} />;
  // back from another screen, on the chapter he left, while the voice has gone on (src/speech/crossing.ts, mw-fi2wq9i.19): the chapter being read is shown
  const readOn = readOnFrom(openFrom(address), address);
  if (readOn) return <ReadOn book={readOn.book} chapter={readOn.chapter} />;
  return <ReaderAt address={address} />;
}

/** Turns the Reader to the chapter being read, in place of the entry he is on: the voice running on, no step of his. */
function ReadOn({ book, chapter }: ChapterRef) {
  useEffect(() => replaceReader({ book, chapter }, { running: true }), [book, chapter]);
  return null;
}

function ReaderAt({ address }: { address: string }) {
  const open = openFrom(address);
  // What he has open is kept, so Quick test, the Parsing drill and Review (which draw from it) and the next open follow it.
  const { book, chapter } = open;
  useEffect(() => setOpenChapter(book, chapter), [book, chapter]);
  useEffect(() => readerDrawn(), [book, chapter]);
  // A throw while the chapter draws shows the error screen with Reload, not a black page (src/ErrorBoundary.tsx); another chapter starts afresh.
  return (
    <ErrorBoundary key={`${book}/${chapter}`} where="reader">
      <ReaderBody open={open} />
    </ErrorBoundary>
  );
}

/** The list of cross-references kept open, from a place Back has come home to (src/xrefs/trail.ts): it was left with Settings > Cross-references On. */
const xrefKeptFrom = (back: XrefPlace) => ({ place: `${back.book}.${back.chapter}.true`, verse: back.verse, group: back.group, names: back.names, fromLetter: false, listTop: back.listTop });

/** Whether an address is of this chapter: it says so, or says nothing of the chapter (a bare open). */
const isHere = (a: { book?: string; chapter?: number }, book: string, chapter: number): boolean =>
  a.chapter === undefined || (a.chapter === chapter && (a.book ?? 'rom') === book);

function ReaderBody({ open }: { open: OpenChapter }) {
  const { book: BOOK, chapter: CHAPTER, title: TITLE } = open;
  const [picking, setPicking] = useState(false);
  const closePicker = useCallback(() => setPicking(false), []);
  // An Old Testament chapter ('hbo') is read in English or in its Hebrew (mw-5vvlay.1): the switch's second choice is the chapter's one source view ('greek' in code, the Hebrew of this
  // chapter and the Greek of a New Testament one, so the saved view opens either), and the weave lays the English against the Hebrew. With Settings > Old Testament in Greek (Septuagint) On
  // and the book shipped, the chapter is Swete's Greek with Brenton's English under it (src/reader/septuagint.ts): an 'grc' chapter, read by the Greek dial, so which of the two an Old
  // Testament book is waits for its file; the settings wait with it (useReaderSettings null).
  const { chapter: fetched, failed, retry: retryChapter } = useChapter(BOOK, CHAPTER);
  const ownLang: InterestLang | null = isHebrewBook(BOOK) ? (fetched ? (sourceLanguage(fetched) as InterestLang) : null) : 'grc';
  const hbo = ownLang === 'hbo';
  // The Greek tools (Quick test, Parsing drill, Review, Memorize) take the open Old Testament chapter as Greek while this is the Septuagint's (mw-u2w5klk.15)
  useEffect(() => {
    if (ownLang) setOpenReadLanguage(BOOK, CHAPTER, ownLang);
  }, [BOOK, CHAPTER, ownLang]);
  const settings = useReaderSettings(ownLang) ?? NO_SETTINGS;
  const { level, view, weave, weaveShown, weaveOrder, weaveGrammar, solid, learning, layout, headings, readSpan } = settings;
  const immersive = useImmersiveSetting();
  // English from the 2026 Greek (mw-9ji6ek0.33): with it On, the places where the 2026 Greek changes the English read in Lampas's own words, marked; the chapter waits for the setting, as it waits for the others
  // (a database that is late is not waited for: the default, Off, is read until the saved value comes, mw-5r3p30.1042)
  const savedRp2026 = useSetting(rp2026EnglishSetting);
  const settingsLate = useSettingsLate(savedRp2026 !== undefined);
  const rp2026 = savedRp2026 ?? (settingsLate ? rp2026EnglishSetting.default : undefined);
  const laid = useMemo(() => (fetched && rp2026 ? layRp2026English(fetched, rp2026) : null), [fetched, rp2026]);
  // The Septuagint chapter: where its verses carry aligned chunks it is woven as the New Testament is; where its English is one chunk a verse the Weave has nothing to lay a Greek word over: the Weave position
  // draws the Greek alone and a note says so, once (septuagintView); a book that is not shipped says so and stays Hebrew
  const septuagint = isSeptuagint(laid);
  const aligned = septuagint && septuagintAligned(laid);
  // In the English view of a Septuagint chapter a Greek verse Brenton's English holds inside the verse before is not a row of its own: the pair is one row, its number a range (mw-u2w5klk.307)
  const folds = septuagint && view !== undefined && septuagintView(view, weaveShown ?? false, aligned) === 'english';
  const chapter = useMemo(() => (laid && folds ? { ...laid, verses: englishRows(laid.verses) } : laid), [laid, folds]);
  const septuagintOn = useSetting(septuagintSetting) === 'on';
  // the notice for an Old Testament chapter shown in Hebrew while the Septuagint is on names the chapter when the book ships and this chapter does not, else the book (mw-u2w5klk.298)
  const hebrewHeld = septuagintOn && !!chapter && !failed && isHebrewBook(BOOK) && sourceLanguage(chapter) === 'hbo';
  const heldNotice = useNotReadyName(hebrewHeld, BOOK, chapter?.chapter ?? CHAPTER, bookOf(BOOK)?.name ?? BOOK);
  // Show manuscript gaps (mw-u2w5klk.280): the Greek view prints Swete's lacuna brackets only while it is On
  const gaps = useSetting(septuagintGapsSetting) === 'on';
  // Verse numbers: Jewish (mw-fnvjof.17.375): an Old Testament chapter's verses are drawn by their Hebrew numbers (never the Septuagint's, which has its own); the chapter keeps its name, and its place line says so
  const hebrewNumbers = useSetting(verseNumbersSetting) === 'jewish' && !septuagint && !!chapter && hasHebrewNumbers(BOOK, CHAPTER, chapter.verses.map((v) => v.n)) ? { book: BOOK, chapter: CHAPTER } : null;
  const placeTitle = hebrewNumbers ? `${TITLE} (Hebrew numbers)` : TITLE;
  const wovenSettings = useMemo(() => (septuagint ? septuagintSettings(settings, aligned) : settings), [septuagint, aligned, settings]);
  const heading = chapter ? septuagintTitle(TITLE, CHAPTER, chapter) : TITLE;
  const [rpShown, setRpShown] = useState<string | null>(null);
  const [sourcesShown, setSourcesShown] = useState(false);
  // 'Loading …' that goes on 8 s (the chapter's fetch hangs, or the settings wait on a database an older tab blocks) offers Try again instead of a black screen (mw-5r3p30.846).
  const dbBlocked = useDbBlocked();
  const toDraw = !failed && !(chapter && view && layout && headings);
  const stillLoading = useStillLoading(toDraw);
  // History writes nothing until the verses, or the card that says the chapter cannot be fetched, are on screen (src/reader/drawn.ts)
  useLayoutEffect(() => (toDraw ? holdDrawn() : undefined), [toDraw]);
  const retry = useCallback(() => {
    retryChapter();
    if (!db.isOpen()) db.open().catch(() => undefined);
  }, [retryChapter]);
  // the language of the chapter's own words (the switch's last choice, the Hebrew or the Greek view); the book says it before the chapter has loaded
  const source: SourceLanguage = chapter ? sourceLanguage(chapter) : isHebrewBook(BOOK) ? 'hbo' : 'grc';
  // What the address said when the reader opened (a reopen, Back to an earlier place): the selected verse (the view and weave it names are
  // put back in the settings by useReaderSettings). The address is the place; the settings follow it.
  const [opened] = useState(() => readerOf(window.location.hash));
  const scrollRef = useScrollMemory('reader');
  const main = useRef<HTMLElement | null>(null);
  // the passage's box as state too, for the Link of the split (src/reader/split/useLinkedScroll.ts)
  const [mainEl, setMainEl] = useState<HTMLElement | null>(null);
  const mainRef = useCallback(
    (el: HTMLElement | null) => {
      main.current = el;
      setMainEl(el);
      scrollRef(el);
    },
    [scrollRef],
  );
  // The Immersive reader (src/immersive.ts): the bars slide away while he scrolls the text down.
  const bars = useImmersive(immersive, main);
  useEffect(() => {
    setImmersiveReader(immersive);
    return () => setImmersiveReader(false);
  }, [immersive]);
  const reading = useReading();
  const address = useAddress();
  const current = useRef({ view });
  useEffect(() => {
    current.current = { view };
  });
  const selectedEvent = useLatest('verse-selected');
  const selected = selectedEvent?.chapter === CHAPTER ? selectedEvent.verse : null;
  const [lookup, setLookup] = useState<Lookup | null>(null);
  // A tap on a word of an Old Testament chapter opens the word sheet like a Greek word's, but Hebrew (mw-5vvlay.2): a Hebrew word's own sheet, an English chunk's sheet with the Hebrew words it renders
  // and, under them, the English sheet of its words; below the Hebrew dial's Curious step (mw-gdcyf98.3) an English chunk opens the English sheet alone (WordSheet).
  // The teach sheet (src/TeachSheet.tsx), opened by the 'New N' chip.
  const [teaching, setTeaching] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);
  const pace = usePace(source);
  const newWords = useNewWords(chapter, pace?.count);
  // A request from another screen (the Parsing drill's links) is met once, as the Reader opens: the Talk sheet on that verse,
  // or the Ask box on it holding the question.
  const [request] = useState(() => {
    const pending = pendingRequest();
    return pending?.chapter === CHAPTER && pending.book === BOOK ? pending : undefined;
  });
  useEffect(() => {
    // a verse to bring to the top is met when the chapter is on screen (src/reader/useBringVerse.ts), not as the Reader opens
    if (request && request.action !== 'verse') takeRequest(request);
  }, [request]);
  // A link in the address (src/nav/linkRequest.ts) is met once, as the Reader opens: its notice, and for a word link the word's sheet.
  const [link] = useState(() => pendingLink(BOOK, CHAPTER));
  useEffect(() => {
    if (link) takeLink(link);
  }, [link]);
  const [notice, setNotice] = useState(link?.notice ?? (request?.action === 'opened' ? `Opened ${TITLE}` : null));
  // Swiping the text goes to the next or previous chapter (useChapterSwipe, bound below beside the drag to copy); past Genesis 1 or Revelation 22 a short note says so.
  const sheetOpen = useSheetOpen();
  // The split (src/reader/split/): a dock below the passage, side by side sideways and wide, whose handle row is the divider. The box is the passage and the dock in one column; shut, it is no box at all.
  // The dock holds the timeline (mw-fnvjof.17.317.2, src/timeline/), else a text beside the passage (mw-5r3p30.1130) or, while it holds none, a map (mw-5r3p30.1129.2).
  const splitOn = useSplitOpen();
  // History (mw-fi2wq9i.10, src/reader/split/HistoryDock.tsx) is over all of these while it is kept
  const historyFace = useSplitHistory();
  const historyDocked = splitOn && historyFace !== null;
  // the clock of the foot row, with History docked, asks it to show where he is
  const [seekHere, setSeekHere] = useState(0);
  const timelineKept = useSplitTimeline();
  const dockTimeline = historyFace === null && timelineKept;
  const keptText = useSplitText();
  const dockText = historyFace !== null || dockTimeline ? null : keptText;
  // With the Link off the dock's text stays in the book and chapter it was in while the passage moves on (mw-fnvjof.17.377); the place is held outside the Reader, which is made again with each chapter
  const hold = useDockHold();
  const parted = hold !== null && !hold.map && splitOn && dockText !== null;
  // a map docked from the chapter a parted dock held stays in that chapter (mw-fnvjof.17.378); otherwise a map follows the passage
  const mapAt = hold?.map ? { book: hold.book, chapter: hold.chapter } : { book: BOOK, chapter: CHAPTER };
  const docked = useDockedMap(splitOn && dockText === null && !dockTimeline && historyFace === null, mapAt);
  const dockBook = parted ? hold.book : BOOK;
  const dockChapter = parted ? hold.chapter : CHAPTER;
  // the dock is in another chapter than the passage: it names where it is, its verse numbers bring the passage nowhere, and the passage's verses are not its rows' (the Link went off and the passage moved on)
  const apart = dockBook !== BOOK || dockChapter !== CHAPTER;
  const textDocked = useDockedText(splitOn ? dockText : null, dockBook, dockChapter);
  const timeline = useTimelineDock(`${BOOK}/${CHAPTER}`, bookOf(BOOK)?.name ?? BOOK);
  const split = useSplit({ body: dockTimeline ? TIMELINE.STRIP_MIN : docked ? MAP_CREDIT_ROW : undefined, across: historyFace !== null ? HISTORY_ROW_MIN : dockTimeline ? TIMELINE_ROW_MIN : dockText !== null ? TEXT_ROW_MIN : undefined });
  const { setBox: boxRef, setFoot: footRef, setHandle: handleRef } = split;
  const [dockBody, setDockBody] = useState<HTMLElement | null>(null);
  const [choosing, setChoosing] = useState(false);
  const linkOn = useSplitLink();
  const inner = useRef<HTMLDivElement | null>(null);
  const [swipeEnd, setSwipeEnd] = useState<SwipeEnd | null>(null);
  const dismissSwipeNote = useCallback(() => setSwipeEnd(null), []);
  // Turn pages (Settings > Reading, src/reader/usePages.ts): the chapter in pages, turned by a tap on the outer thirds or a swipe; past the first or last
  // page they open the previous or next chapter, the chapter swipe being off. The page he is on is kept per chapter, so he comes back to it from any screen the Reader gives way to (mw-5r3p30.608).
  const readingMode = useSetting(readingModeSetting);
  const paging = readingMode === 'pages';
  // how far through the chapter he is, for the place line (Scroll only: Turn pages says the page)
  const percent = useScrolledPercent(!paging, main);
  // with the Immersive reader On, turning to the next page puts the bars away, as scrolling down does (src/immersive.ts, mw-5r3p30.611)
  const hideBars = bars.hide;
  const onTurned = useCallback((by: 1 | -1) => {
    if (by > 0) hideBars();
  }, [hideBars]);
  // past the first or last page the previous or next chapter opens, on its last or first page (src/reader/crossChapter.ts, mw-5r3p30.620)
  const cross = useCallback((by: 1 | -1, swipe: boolean) => crossChapter(BOOK, CHAPTER, by, swipe), [BOOK, CHAPTER]);
  const crossable = useCallback((by: 1 | -1) => canCross(BOOK, CHAPTER, by), [BOOK, CHAPTER]);
  const around = neighbours(BOOK, CHAPTER);
  // the page follows the finger and every turn is drawn as a page of a book turning (src/reader/pageTurn.ts, mw-5r3p30.621)
  const pages = usePages(paging && chapter !== null && !failed, main, inner, sheetOpen, `${BOOK}/${CHAPTER}`, onTurned, cross, crossable);
  const showPage = pages.show;
  // Choose a book's Go to John 18:2: the chapter, with that verse brought to the top of the reading area (no Verse view)
  useBringVerse(main, inner, BOOK, CHAPTER, chapter, readingMode === undefined ? null : paging, showPage, pages.showKept);
  // where he is in the text, for the arrows at the foot to bring him back to (mw-fi2wq9i.4)
  useReportSpot(main, BOOK, CHAPTER, readingMode === undefined ? null : paging);
  // A chapter he has read before opens at the verse he was last on in it (mw-5r3p30.1148), unless the open names a place (a verse asked for, a link, a verse in the address) or a scroll offset is kept for it
  const [placed] = useState(() => request !== undefined || link !== undefined || opened.verse !== undefined || opened.passage !== undefined || hasKeptScroll(window.location.hash, 'reader'));
  useNoteLastVerse(main, BOOK, CHAPTER, readingMode === undefined ? null : paging);
  useBringLastVerse(main, inner, BOOK, CHAPTER, chapter, readingMode === undefined ? null : paging, placed);
  // a hold on the header's Greek / Hebrew button flips the Septuagint and keeps the verse on top (mw-u2w5klk.293)
  useBringFlipped(main, inner, BOOK, chapter);
  const flipText = useCallback(() => flipSeptuagint({ book: BOOK, chapter: CHAPTER, shown: chapter, top: main.current && !paging ? topVerseOf(main.current) : null }), [BOOK, CHAPTER, chapter, paging]);
  // English, Weave and Greek (Hebrew) lay a verse out at different heights: the verse on top before a switch is on top after it (mw-5r3p30.863)
  const [linked, setLinked] = useState(() => (link?.word ? lemmaSheet(link.word) : null));
  const pronunciation = useLiveQuery(getGreekPronunciation, []);
  // the reading check follows the view; in an Old Testament chapter the Hebrew view is read in Hebrew (useReadChecks turns the source view into 'hebrew' by the book, mw-gdcyf98.14)
  const checks = useReadChecks(BOOK, CHAPTER, TITLE, view ?? 'english', pronunciation, undefined, chapter);
  // The conversation the Talk sheet is open on (kept current by useReaderTutor); an answer that comes while its sheet is open is read aloud.
  const openTalkRef = useRef<string | null>(null);
  const closeTalk = useRef<() => void>(() => {});
  const leaveTalk = useRef<() => (() => void) | void>(() => {});
  const talk = useTalk(BOOK, CHAPTER, (ref, id, answer, info) => {
    // an answer that comes while he holds waits: page audio can take the microphone from the recogniser
    if (openTalkRef.current !== ref || isHolding()) return;
    // Sound it out: the word was said before the answer; now each syllable it lists, slowly, one after another.
    if (info.focus?.kind === 'sound' && !info.focus.language && info.syllables?.length) startAnswerWhenSeen(id, syllableRuns(info.syllables));
    else spokenAnswer(id, answer, info.links, (words) => speakTutor(id, answerRuns(words), () => openTalkRef.current === ref));
  }, {
    // the tutor takes him to a chapter or another place (the answer's `go`) while this talk's sheet is open: the sheet closes, the place opens as a new Back step, and Back opens the sheet again
    // a question asked by voice (Hands-free 'ask') is answered with the sheet closed: the place it names opens all the same
    allowed: (ref) => openTalkRef.current === ref || voiceTurnWaits(ref),
    here: (place) => place.book === BOOK && place.chapter === CHAPTER,
    leave: () => leaveTalk.current(),
  });
  // A tap on a verse number opens the Verse view as a Back step of its own; the address then names the verse and the effect below tells the bus.
  const selectVerse = useCallback((n: number) => openVerse(n), []);
  // A tap on the place line opens the whole chapter in the view a section heading opens (mw-5r3p30.699), as a Back step; Back returns to the reader where it was.
  const openChapter = useCallback(() => {
    const verses = chapter?.verses;
    if (!verses?.length) return;
    const { view: v, weave: w } = readerOf(window.location.hash);
    openVerseRange({ book: BOOK, chapter: CHAPTER, from: verses[0].n, to: verses[verses.length - 1].n, view: v, weave: w });
  }, [chapter, BOOK, CHAPTER]);
  const [action, chooseAction] = useVerseAction();
  const woven = useWoven(chapter, wovenSettings);
  // the variant units Settings > Variants shows (mw-9ji6ek0.5): marked in the text with a brace after them, counted by the chip in the row under the header; the Immersive reader has the marks and braces too (mw-9ji6ek0.12), not the chip
  const variants = useReaderVariants(chapter);
  // whether the letters of cross-references are on the page (the Refs chip, src/reader/XrefChip.tsx)
  const crossRefs = useCrossRefs();
  const savedCrossRefs = useSetting(crossRefsSetting);
  // the letters (mw-fnvjof.17.429): the book's file is fetched once, by its fingerprint, only while the setting is On (src/xrefs/load.ts); a Septuagint chapter's are those of the Lampas verses it answers
  const xrefBooks = useMemo(() => (!chapter ? [] : septuagint ? [...new Set(chapter.verses.flatMap((v) => answeredVerses(v).map((r) => r.book)))] : [BOOK]), [chapter, septuagint, BOOK]);
  const xrefFiles = useXrefs(xrefBooks, crossRefs.on);
  const xrefsShown = crossRefs.shown && xrefFiles !== null;
  // the letter he tapped, or the group the Verse view's door opens: the list's sheet is open on it (src/xrefs/XrefSheet.tsx, mw-fnvjof.17.430); the letter is filled and its phrase washed while it is (useXrefWash).
  // `names` is each group's letter as the text draws them; `fromLetter` is whether a letter was tapped (then the text is kept in sight above the sheet)
  // (kept with the chapter and the setting it was opened under, so a chapter swipe or turning the setting Off leaves it behind)
  const xrefPlace = `${BOOK}.${CHAPTER}.${crossRefs.on}`;
  // Back to the entry of a list left for a passage (its card's 'Open ›', mw-fnvjof.17.431) opens it again on the same group, the list at the scroll he left; the text is where he left it (src/nav/scrollMemory.ts), so it is not moved
  // (fromLetter false). The Reader is made afresh for each chapter: one that opens finds the list waiting (src/xrefs/trail.ts), one already open is told. It was left with the setting On.
  const [xrefKept, setXrefKept] = useState<{ place: string; verse: number; group: number; names: readonly string[]; fromLetter: boolean; listTop?: number } | null>(() => {
    const back = pendingXrefReturn(BOOK, CHAPTER);
    return back ? xrefKeptFrom(back) : null;
  });
  useEffect(() => {
    const back = pendingXrefReturn(BOOK, CHAPTER);
    if (back) takeXrefReturn(back);
    return watchXrefReturn((asked) => {
      if (asked.book !== BOOK || asked.chapter !== CHAPTER) return;
      takeXrefReturn(asked);
      setXrefKept(xrefKeptFrom(asked));
    });
  }, [BOOK, CHAPTER]);
  const xrefOpen = xrefKept?.place === xrefPlace ? xrefKept : null;
  const setXrefOpen = useCallback((next: { verse: number; group: number; names: readonly string[]; fromLetter: boolean } | null) => setXrefKept(next && { ...next, place: xrefPlace }), [xrefPlace]);
  // The verses left for a passage, and the chip '‹ Ezra 3:11' back to the nearest (src/kit/peek/react.tsx): a tap is the step Back would take to it (the sheets open over the Reader are closed first, as Back would close them)
  const trailNow = useTrailNow();
  const nearestLeft = trailNow === null ? null : xrefTrail.nearest(trailNow);
  // The Back arrow at the foot takes that same step (it lands on the same entry, so the list opens again). The chip is there while the two agree, or while the arrow has nowhere to go: never two ways back to two places (mw-fi2wq9i.4)
  const numbering = useSetting(verseNumbersSetting);
  const journey = useJourney(numbering);
  // the last few places, opened by the clock of the foot row: how far up from the foot of the glass they stand
  const [recentAt, setRecentAt] = useState<number | null>(null);
  const trailBehind = nearestLeft && trailNow !== null && (!journey.back || journey.backEntry === trailNow - nearestLeft.steps) ? nearestLeft : null;
  const goBackOnTrail = useCallback(() => {
    leaveSheetsThen(() => {
      const now = entryNumber();
      const behind = now === null ? null : xrefTrail.nearest(now);
      if (behind) window.history.go(-behind.steps);
    });
  }, []);
  const groupsOfVerse = useCallback(
    (verse: Verse): readonly XrefGroup[] => (!xrefFiles ? [] : septuagint ? septuagintGroups(verse, (book) => xrefFiles.get(book)) : groupsOf(xrefFiles.get(BOOK), CHAPTER, verse.n)),
    [xrefFiles, septuagint, BOOK, CHAPTER],
  );
  const xrefsOf = useCallback(
    (verse: Verse): VerseXrefs | undefined => {
      if (!xrefsShown || !xrefFiles) return undefined;
      const groups = groupsOfVerse(verse);
      if (!groups.length) return undefined;
      return {
        groups,
        septuagint: septuagint || undefined,
        open: xrefOpen?.verse === verse.n ? xrefOpen.group : null,
        onOpen: (group, letters) => setXrefOpen({ verse: verse.n, group, names: letterNames(letters, groups.length), fromLetter: true }),
      };
    },
    [xrefsShown, xrefFiles, groupsOfVerse, septuagint, xrefOpen, setXrefOpen],
  );
  const xrefVerse = xrefOpen && chapter ? chapter.verses.find((v) => v.n === xrefOpen.verse) : undefined;
  const xrefGroups = useMemo(() => (xrefVerse ? groupsOfVerse(xrefVerse) : []), [xrefVerse, groupsOfVerse]);
  // the text moves just enough to keep the phrase he tapped in sight above the sheet (not in Turn pages, which cuts the text into pages)
  const [xrefSheetHeight, setXrefSheetHeight] = useState(0);
  useLayoutEffect(() => {
    if (!xrefOpen?.fromLetter || xrefSheetHeight <= 0 || !mainEl || paging) return;
    const verse = mainEl.querySelector<HTMLElement>(`[data-verse="${xrefOpen.verse}"]`);
    const parts = [verse?.querySelector<HTMLElement>('[data-xref][aria-pressed="true"]'), verse?.querySelector<HTMLElement>('[data-xref-wash]')];
    const floor = (window.visualViewport?.height ?? window.innerHeight) - xrefSheetHeight - 8;
    const bottom = Math.max(...parts.map((el) => (el ? (el.getClientRects()[0] ?? el.getBoundingClientRect()).bottom : -Infinity)));
    if (Number.isFinite(bottom) && bottom > floor) mainEl.scrollBy({ top: bottom - floor });
  }, [xrefOpen?.fromLetter, xrefOpen?.verse, xrefOpen?.group, xrefSheetHeight, mainEl, paging]);
  useXrefWash(mainEl);
  const variantsOf = useCallback((n: number) => variants.byVerse?.get(n), [variants]);
  // the same for the layout and the section headings (the tutor changes them under an open Reader) and for Variants turned on or off, the filter, the reading set: the braces come into the text and leave it and every line reflows (mw-9ji6ek0.45); Turn pages keeps its own anchor
  // and for the Text size and the Font, which the tutor changes at the root under an open Reader and which the Reader does not read, the weave's grammar dial and the Immersive reader (mw-9ji6ek0.46)
  const appearance = useAppearanceKey();
  // and for his solid and learning words, which the tutor or Words changes under an open Reader: a word goes into the Greek or out of it and a learning word gains or loses its hint line (mw-5r3p30.994)
  const wordsKey = useMemo(() => (weaveShown ? weavedWordsKey(solid, learning, weave === 'solid+learning') : ''), [weaveShown, weave, solid, learning]);
  // the letters come with their book's file, read after the chapter is drawn: until the setting and the file are read the key waits (null), so their first coming, while the scroll memory puts back
  // the place he left (Back to this chapter, mw-fnvjof.17.431), is not taken for a change of mode that brings a verse to the top; the Refs chip hiding and showing them is one
  const xrefsSettled = (savedCrossRefs !== undefined || settingsLate) && (!crossRefs.shown || xrefFiles !== null);
  useKeepTopVerse(main, inner, view && xrefsSettled ? `${view}|${weave}|${weaveShown}|${weaveOrder}|${layout}|${headings}|${variantsLayoutKey(variants)}|${appearance}|${weaveGrammar}|${immersive}|${wordsKey}|${xrefsShown ? 'refs' : ''}` : null, paging, `${BOOK}/${CHAPTER}`);
  // the reading set in force lays its readings into the text in place, with Variants Off too (src/reader/chosenReading.ts, mw-9ji6ek0.24)
  const chosenOf = useCallback((n: number) => variants.chosenByVerse.get(n), [variants]);
  // the unit whose brace he tapped: its sheet (src/reader/VariantSheet.tsx, mw-9ji6ek0.6)
  const [variantShown, setVariantShown] = useState<ShownUnit | null>(null);
  // the key to the marks of a brace (mw-9ji6ek0.43, src/reader/VariantKey.tsx): its sheet, opened by a brace's '{' or by the key line under the chips
  const [keyOpen, setKeyOpen] = useState(false);
  const openKey = useCallback(() => setKeyOpen(true), []);
  // A hold on a verse number, a section heading or the place line copies its verse, passage or the chapter in the view the Reader is in (src/copy/useCopyHold.ts)
  const copyHold = useCopyHold(chapter, view ? { view, woven, variants } : undefined, openChapter, layout);
  // Drag to copy (src/copy/useCopyDrag.ts, docs/design/drag-to-copy.md): the hold on a verse number is heard on the text box, and a drag from it holds a range, which may run on into the next chapter
  const copyDrag = useCopyDrag(mainEl, chapter, copyHold, paging);
  // a tap on a verse number while the row of a hold is up makes that verse the other end of the copy (the way without dragging); any other tap opens the Verse view
  const pickVerse = (n: number) => {
    if (!copyHold.extend(n)) selectVerse(n);
  };
  // Swiping the text goes to the next or previous chapter (src/reader/useChapterSwipe.ts); a finger down in a hold is dragging a range, not swiping
  useChapterSwipe(main, inner, BOOK, CHAPTER, swipeBlocked(sheetOpen, readingMode) || copyDrag.pressing, setSwipeEnd);
  const closeSheet = useCallback(() => setLookup(null), []);
  // a row that holds several Greek verses (englishRows) is opened by any of them
  const viewVerse = chapter && selected !== null ? chapter.verses.find((v) => v.n === selected || (v.through !== undefined && selected > v.n && selected <= (v.to ?? v.n))) : undefined;
  // A heading's passage (the address `p`) opens the same view, with the passage as one Verse; a verse in the address wins.
  const named = readerOf(address);
  const wantedPassage = isHere(named, BOOK, CHAPTER) ? named.passage : undefined;
  // Any run of verses (a passage lesson's range, `pt` in the address) opens it too, headed with the lesson's title, else the heading of its first verse, else its reference.
  const wantedTo = isHere(named, BOOK, CHAPTER) ? named.passageTo : undefined;
  const approachId = useLiveQuery(getGrammarApproach, []);
  const approach = approachOf(approachId ?? DEFAULT_APPROACH) ?? approachOf(DEFAULT_APPROACH)!;
  // The passage under a heading is the pericope, which may run on into the next chapter (Isaiah 3:16-4:1): useOnward adds the rest once that chapter is had (mw-fnvjof.17.387). A range is the chapter's own.
  const headingPassage = useMemo(
    () => (chapter && viewVerse === undefined && wantedPassage !== undefined && wantedTo === undefined ? passageAt(chapter.verses, wantedPassage) : undefined),
    [chapter, viewVerse, wantedPassage, wantedTo],
  );
  const pericope = useOnward(chapter, headingPassage);
  const viewPassage = useMemo(() => {
    if (!chapter || viewVerse !== undefined || wantedPassage === undefined) return undefined;
    if (wantedTo === undefined) return pericope;
    const lesson = lessonForRange(approach, BOOK, CHAPTER, wantedPassage, wantedTo);
    // the whole chapter (the place line opens it, mw-5r3p30.699) is headed with the chapter, not with the heading of its first section
    const whole = wantedPassage === chapter.verses[0]?.n && wantedTo >= chapter.verses[chapter.verses.length - 1].n;
    // a lesson's title never names a whole chapter: a lesson that reads one is the chapter's own range, which the place line opens too (mw-5r3p30.704)
    const heading = (whole ? TITLE : (lesson?.lesson.lesson.title ?? chapter.verses.find((v) => v.n === wantedPassage)?.h)) ?? `${TITLE}:${wantedPassage}-${wantedTo}`;
    return rangeOf(chapter.verses, wantedPassage, wantedTo, heading);
  }, [chapter, viewVerse, wantedPassage, wantedTo, pericope, approach, BOOK, CHAPTER, TITLE]);
  // The lesson the view's range reads, when the chosen approach has one for it: the Lesson strip and its Check (src/CheckSheet.tsx).
  const viewLesson = useMemo(() => {
    const step = chapter && viewPassage ? lessonForRange(approach, BOOK, CHAPTER, viewPassage.first, viewPassage.last) : undefined;
    return chapter && viewPassage && step
      ? { key: step.key, label: passageLabel(step.passage), title: step.lesson.lesson.title, from: viewPassage.first, to: viewPassage.last, ideas: step.lesson.lesson.ideas, chapter }
      : undefined;
  }, [chapter, viewPassage, approach, BOOK, CHAPTER]);
  const viewUnit = useMemo(() => viewVerse ?? (viewPassage ? passageVerse(viewPassage) : undefined), [viewVerse, viewPassage]);
  // the Verse view's door 'References · N' (a verse with passages, while Settings > Reading > Cross-references is On, whether or not the letters are shown): it opens the list's sheet with the first group open
  const xrefDoor = useMemo(() => {
    if (!viewVerse || !crossRefs.on) return undefined;
    const groups = groupsOfVerse(viewVerse);
    const count = groups.reduce((sum, g) => sum + g.r.length, 0);
    if (count === 0) return undefined;
    return { count, onOpen: () => setXrefOpen({ verse: viewVerse.n, group: 0, names: letterNames(lettersOf(viewVerse, groups, 'english', { septuagint: septuagint || undefined }), groups.length), fromLetter: false }) };
  }, [viewVerse, crossRefs.on, groupsOfVerse, septuagint, setXrefOpen]);
  // whichever hold is going on is dropped as one: the sheet closed, or another screen asked
  // The Parsing drill's Ask the tutor opens the Talk sheet on its verse (useReaderTutor) with the question in the box, ready to send: he sends it himself; words he had typed there stay
  useState(() => {
    if (request?.action !== 'ask') return;
    const draftKey = talkDraftKey(talkRef(BOOK, CHAPTER, request.verse));
    if (readDraft(draftKey) === '') writeDraft(draftKey, request.question);
  });
  const tutor = useReaderTutor(open, chapter, talk, { request, viewUnit, openTalkRef });
  const { talkScope, talkKey, talkAbout, setTalkAbout } = tutor;
  // The tutor (the Talk sheet and the floating ?) is the AI: not drawn without a licence (mw-8m9dyu.2).
  const ai = useAiAllowed();
  // The talk about one variant unit, its box holding the question ready to send (words he had typed there are his and stay): the brace sheet's Ask the tutor, and what the tutor door asks on that sheet
  const askVariant = () => {
    if (!variantShown) return;
    stopReading();
    if (chapter) askAboutVariant(chapter, variantShown.unit);
    const draftKey = talkDraftKey(talkRef(BOOK, CHAPTER, variantShown.unit.v));
    if (readDraft(draftKey) === '') writeDraft(draftKey, VARIANT_QUESTION);
    setVariantShown(null);
    setTalkAbout(variantShown.unit.v);
  };
  // The Talk sheet's own close (Done), which the answer's `go` calls before the Reader opens the other chapter.
  useEffect(() => {
    closeTalk.current = () => {
      setTalkAbout(undefined);
    };
    // the tutor takes him elsewhere: the sheet closes as Done does and gives the way to open it again on what it was about, for Back from where he is taken
    leaveTalk.current = () => {
      const about = talkAbout;
      closeTalk.current();
      // a sheet that was not open (a question asked by voice) is not opened again by Back
      return about === undefined ? undefined : () => reopenTalk(BOOK, CHAPTER, about ?? null);
    };
  });
  // The unit a talk was opened on from the brace sheet is forgotten when the Talk sheet closes (src/tutor/variantFacts.ts)
  useEffect(() => {
    if (talkAbout === undefined) clearVariantAsked();
  }, [talkAbout]);
  // The verse number on the teach sheet: the reading box is scrolled so that verse stands at its top. The verse is not selected: that
  // would open its Verse view over the Reader.
  const showVerse = useCallback((n: number) => {
    const box = main.current;
    const el = box?.querySelector<HTMLElement>(`[data-verse="${n}"]`);
    if (box && el && paging) showPage(el);
    else if (box && el) box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
  }, [paging, showPage]);
  const closeTeach = useCallback(() => setTeaching(false), []);
  // what the Verse view shows and reads: what the Reader shows, in a Hebrew chapter's view and weave as in a Greek one's (mw-gdcyf98.4)
  const sheetView: ReaderView | undefined = view;
  const sheetWoven = woven;
  // The Verse view's verse or passage as the weave shows it to be read (mw-5r3p30.411): the words shown in Greek in Greek and the others in English, in the order drawn, each verse
  // of a passage after the one before. The reading check sends them as segments, so the mill scores each word in its own language. null when nothing is shown in Greek.
  const viewWeave = useMemo(() => {
    if (!viewUnit || !chapter || !sheetWoven || sheetView === 'greek') return null;
    const verses = viewPassage ? viewPassage.verses : [viewUnit];
    // an Old Testament chapter's woven words are Hebrew: the mill scores them in the Hebrew scheme's language, the English pieces in English (mw-gdcyf98.14)
    return wovenReading(verses, verses.map((v) => sheetWoven[chapter.verses.indexOf(v)] ?? null), hbo ? chosenHebrewPronunciation().scoringLang : pronunciationOf(pronunciation).scoringLang);
  }, [viewUnit, viewPassage, chapter, sheetWoven, sheetView, pronunciation, hbo]);
  // The Verse view's Read bar: the hold of the reading check for the verse the view shows.
  const readOf = (verse: Verse): ReadHold => {
    const phase = checks.states[unitId(verse)]?.phase;
    return { onPress: () => checks.press(verse, viewWeave), onRelease: checks.release, onDrop: checks.drop, disabled: phase === 'sending' || phase === 'waiting' };
  };
  const { plan, readFrom, listenTo, listenVerse, listenedView, kept, resumeKept, fromTheStart, forgetKept } = useReadFrom(BOOK, CHAPTER, chapter, view, woven, readSpan, viewUnit, sheetView ? { view: sheetView, woven: sheetWoven } : undefined);
  // Hands-free's 'play' with nothing paused (src/handsFree/commands.ts, mw-rl10piw.6) is answered here, by the same start as the header's Play, from where he is; it asks
  // no question that needs a tap (the data question waits for one: the decision's notice says which voice reads instead)
  useEffect(() => answerReadHere((verse) => readFrom(verse ?? selected ?? 1, true, false), BOOK, CHAPTER, selected ?? undefined), [readFrom, selected, BOOK, CHAPTER]);
  const chapterReading = reading.status !== 'idle' && reading.answer === null;
  const readingVerse = chapterReading ? reading.verse : null;
  const headerButtons = chapterReading && !reading.onBar;
  // The bars change only on a two-finger tap (src/immersive.ts); a sheet closing or reading aloud stopping does not bring them back. They stay out
  // of view only while the header holds no reading control.
  const away = bars.away && !headerButtons;
  // The tutor door (src/tutor/door.ts, the floating ?): on the Reader it asks about the verse the Verse view shows or the verse selected, else the chapter; over the brace sheet, about its unit
  useDoorTarget(
    ai && chapter && !failed
      ? () => {
          stopReading();
          // the question mark tapped while the row of a hold is up asks about the range it holds (mw-5r3p30.1074); the row goes with it
          const range = viewUnit === undefined ? copyHold.held : null;
          copyHold.closeRow();
          tutor.openOnScreen({ unit: viewUnit, range, selected });
        }
      : undefined,
    // the immersive reader (the bars away, no sheet over it) is the one screen with no tutor door
    away && viewUnit === undefined,
  );
  useDoorTarget(ai && variantShown ? askVariant : undefined);
  // Hands-free's 'ask', 'tutor' and 'close the tutor' (src/handsFree/ask.ts, mw-rl10piw.8): this Reader answers them, with what is on its screen
  useVoiceTutor({ book: BOOK, chapterNumber: CHAPTER, chapter, ai, talk, tutor, about: { unit: viewUnit, range: viewUnit === undefined ? copyHold.held : null, selected }, lookup });
  // The foot of the screen keeps the phone's bottom floor on its lowest row (mw-5r3p30.473): the place line of the Immersive reader (under everything), else the
  // speaking bar's slot or the Turn pages line above it. No bar of the tutor's sits under them any more (the Talk bar is gone, mw-5r3p30.882), licensed or not.
  const barUp = useBarShown();
  const placeShown = chapter && !failed && !viewUnit;
  // the place line is drawn once the reading mode is known. While it is, or the speaking bar is up, that row stands on the floor under the box, so the dock above keeps none of its own (mw-fnvjof.17.317.18)
  const placeDrawn = Boolean(placeShown) && readingMode !== undefined;
  const dockFloor = !placeDrawn && !barUp;
  const percentLine = !paging && immersive && placeShown;
  const passages = useMemo(() => (chapter ? passagesOf(chapter.verses) : []), [chapter]);
  const blocks = useMemo(() => (chapter && layout ? blocksOf(chapter.verses, layout) : []), [chapter, layout]);
  const wovenCount = woven ? woven.reduce((n, w) => n + w.filter(Boolean).length, 0) : 0;
  // The selection is not kept when the reader goes away; the bus holds it only while the reader is on screen.
  useEffect(() => {
    const verse = isHere(opened, BOOK, CHAPTER) ? opened.verse ?? null : null;
    publish({ kind: 'chapter-opened', book: BOOK, chapter: CHAPTER });
    publish({ kind: 'verse-selected', chapter: CHAPTER, verse });
    return () => publish({ kind: 'verse-selected', chapter: CHAPTER, verse: null });
  }, [opened, BOOK, CHAPTER]);
  // Back or Forward to another entry of the reader (the verse, view or weave of that entry) puts that entry's state back.
  useEffect(() => {
    const here = readerOf(address);
    const verse = isHere(here, BOOK, CHAPTER) ? here.verse ?? null : null;
    if ((latest('verse-selected')?.verse ?? null) !== verse) publish({ kind: 'verse-selected', chapter: CHAPTER, verse });
    const { view: shown } = current.current;
    if (here.view && shown && here.view !== shown) void setReaderView(here.view);
  }, [address, BOOK, CHAPTER]);
  useEffect(() => {
    if (plan) updatePlan(plan);
  }, [plan]);
  // A reading that went on into this chapter (Play to, src/speech/readAloud.ts) starts its first verse once the plan is here.
  const crossing = reading.crossing;
  const crossingHere = crossing !== null && crossing.book === BOOK && crossing.chapter === CHAPTER;
  const readingStatus = reading.status;
  // It is heard in the recorded voice by the rule a tap goes by (src/speech/voiceDecision.ts decideVoice), else in the phone's.
  // A crossing into another book (Genesis 50 into Exodus 1) waits, as a spoken start does, for that book's timings (timingsReady): the chapter is here before its timings file is (mw-rl10piw.29).
  const bibleVoice = useSetting(bibleVoiceSetting);
  useEffect(() => {
    // a paused reading is handed the chapter too: continueReading opens it paused only for a skip made while paused (readAloud.ts holdOnCross), else it waits for the Resume
    if (!(plan && crossingHere && readingStatus !== 'idle' && bibleVoice !== undefined)) return;
    let live = true;
    void timingsReady(BOOK, bibleVoice).then(() => {
      if (!live) return;
      // a crossing asks nothing (decideVoice's mayAsk is false); a reading David began stays in him while the chapter is recorded, and says so aloud where it cannot (src/speech/crossing.ts, mw-fnvjof.17.436)
      continueInto(BOOK, CHAPTER, chapter, plan);
    });
    return () => {
      live = false;
    };
  }, [plan, crossingHere, readingStatus, BOOK, CHAPTER, chapter, bibleVoice]);
  // The recorded voice's timings for this book are loaded when a chapter opens, so a tap on Play finds them with no wait (mw-82lb97i.3).
  // They are warmed only when David could play (timingsWarmFor, src/speech/voiceDecision.ts: Recording (David); Recording on Wi-Fi only unless the phone says it is on mobile data, where only until the one
  // question about data is answered), never for the phone voice nor before the saved setting is read, so mobile data spends nothing on a recording that will not play (mw-zbgo4ep.33). It follows his Bible voice setting (Settings > Listening) and the connection
  // (a change from data to Wi-Fi warms them), so choosing the recording while a chapter is open brings its timings too.
  const [, setConnectionTick] = useState(0); // a change of connection draws again, so recordingWanted is asked again
  useEffect(() => onConnectionChange(() => setConnectionTick((n) => n + 1)), []);
  const warmTimings = timingsWarmFor(bibleVoice);
  useEffect(() => {
    if (warmTimings) void loadBookTimings(BOOK);
  }, [BOOK, warmTimings]);
  // A passage asked for by voice ('read John 3', 'next chapter', src/handsFree/commands.ts, mw-rl10piw.7) opened this Reader: it starts its reading, from the verse asked for, once the plan is here
  // AND the book's timings are (timingsReady): the chapter opens a moment before the timings file is fetched, and a start that decided at once found none and read in the phone's voice though
  // Bible voice was Recording (David) (mw-rl10piw.29). The request is taken as the reading starts, so a Reader made again meets it again.
  useEffect(() => {
    const wanted = plan && bibleVoice !== undefined ? pendingRead(BOOK, CHAPTER) : undefined;
    if (!wanted) return;
    let live = true;
    void timingsReady(BOOK, bibleVoice).then(() => {
      if (!live || pendingRead(BOOK, CHAPTER) !== wanted) return;
      takeRead(wanted);
      readFrom(wanted.verse, true, false);
    });
    return () => {
      live = false;
    };
  }, [plan, readFrom, BOOK, CHAPTER, bibleVoice]);
  // A chapter that cannot be fetched ends the reading that was going on into it.
  useEffect(() => {
    if (failed && crossingHere) stopReading();
  }, [failed, crossingHere]);
  // Choosing another chapter than the one a reading was going on into ends it; going on into this one is not leaving it.
  useEffect(() => {
    const going = getReading().crossing;
    if (going && !(going.book === BOOK && going.chapter === CHAPTER)) stopReading();
  }, [BOOK, CHAPTER]);
  // Leaving this screen for another pauses the reading, and coming back offers Resume on the bar (voice-kit/speech); opening another chapter ends it,
  // and so does coming to a chapter that is not the one a paused reading belongs to. Going on into the next chapter is not leaving.
  useEffect(() => {
    void warmVoices();
    const paused = getReading();
    if (paused.status === 'paused' && paused.answer === null && !paused.crossing && !isReadingOf(BOOK, CHAPTER)) stopReading();
    return () => {
      if (getReading().crossing) return;
      // the list's reading that follows along (Play all, src/speech/passagePlayer.ts) has moved on to the next chapter and carried the Reader with it: it is not this chapter's to pause or stop
      if (getReading().listen === PASSAGE_LISTEN && !isReadingOf(BOOK, CHAPTER)) return;
      if (routeOf(window.location.hash) === 'home') stopReading();
      else pauseReading();
    };
  }, [BOOK, CHAPTER]);
  // The verse being read is kept in view, by moving this box and nothing else.
  useEffect(() => {
    const box = main.current;
    const el = readingVerse === null ? null : box?.querySelector<HTMLElement>(`[data-verse="${readingVerse}"]`);
    if (!box || !el) return;
    if (paging) {
      showPage(el);
      return;
    }
    const margin = 16;
    const bar = box.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    if (rect.top < bar.top + margin || rect.bottom > bar.bottom - margin) moveBox(box, box.scrollTop + rect.top - bar.top - margin);
  }, [readingVerse, paging, showPage]);
  // The dock opens beside the passage after Split on a map pressed over a verse's Verse view: the passage shrinks, and that verse is kept in view, by moving this box and nothing else.
  const dockSeen = useRef(false);
  const dockOpen = split.open && split.size !== null;
  useEffect(() => {
    if (!dockOpen) {
      dockSeen.current = false;
      return;
    }
    if (dockSeen.current) return;
    dockSeen.current = true;
    const box = main.current;
    const beside = takeVerseBeside();
    const el = beside !== null ? box?.querySelector<HTMLElement>(`[data-verse="${beside}"]`) : null;
    if (!box || !el) return;
    if (paging) {
      showPage(el);
      return;
    }
    const bar = box.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    if (rect.top < bar.top || rect.bottom > bar.bottom) moveBox(box, box.scrollTop + rect.top - bar.top - GAP);
  }, [dockOpen, paging, showPage]);
  // The Link of a text beside the passage (src/reader/split/useLinkedScroll.ts): the passage and the dock kept on the same verse as either scrolls, by Lampas's verse number (a Septuagint passage's verses are numbered
  // as Lampas numbers them through their `ref`). With Turn pages the passage's top verse is its page's first verse and the dock turns it to the page holding a verse (mw-fnvjof.17.3).
  const numbers = useMemo<PassageNumbers>(() => {
    if (!chapter || !septuagint) return OWN_NUMBERS;
    return {
      toLampas: (n) => {
        const verse = chapter.verses.find((v) => v.n === n);
        return verse && verse.ref !== 'none' ? lampasNumber(chapter, verse) : null;
      },
      fromLampas: (l) => chapter.verses.find((v) => v.ref !== 'none' && lampasNumber(chapter, v) === l)?.n ?? null,
    };
  }, [chapter, septuagint]);
  const passageVerses = useMemo(() => (chapter ? passageNumbers(chapter) : []), [chapter]);
  // the passage's own headings and paragraph starts, by Lampas's verse: the dock's text is set under and in them (mw-fnvjof.17.407)
  const dockMarks = useMemo(() => (chapter ? passageMarks(chapter) : undefined), [chapter]);
  // A verse chip of the timeline's card (mw-fnvjof.17.317.3, src/timeline/EventCard.tsx) moves the text by the Reader's own way to a verse, as Choose a book's Go to does: a verse of the open
  // chapter is brought to the top of the reading box; another chapter or book opens as a new Back step with the verse there, and the strip follows to that chapter's time (src/timeline/follow.ts).
  const timelineVerse = useCallback(
    (book: string, at: number, verse: number) => {
      if (book === BOOK && at === CHAPTER) bringVerse(book, at, numbers.fromLampas(verse) ?? verse, { means: 'reference' });
      else openAtVerse(book, at, verse, false, { means: 'reference' });
    },
    [BOOK, CHAPTER, numbers],
  );
  const textReady = textDocked?.status === 'ready' && chapter !== null;
  useLinkedScroll({ passageBox: mainEl, dockBox: dockBody, numbers, linked: linkOn && !parted && dockText !== null, ready: textReady, place: `${dockText}:${BOOK}/${CHAPTER}`, showPage: paging ? showPage : null });
  // A text swapped for another while the Link is off keeps the verse the dock was on (linked, the passage's verse is the dock's)
  const resumeAt = useRef<number | null>(null);
  useEffect(() => {
    const at = resumeAt.current;
    if (!textReady || at === null || !dockBody) return;
    resumeAt.current = null;
    if (linkOn) return;
    const row = dockBody.querySelector<HTMLElement>(`[data-dock-verse="${at}"]`);
    if (row) moveBox(dockBody, dockBody.scrollTop + row.getBoundingClientRect().top - dockBody.getBoundingClientRect().top);
  }, [textReady, dockText, dockBody, linkOn]);
  // The dock parted from the passage keeps its own scroll place: its top verse is noted as it scrolls, and put back when the Reader is made again for another chapter
  useEffect(() => {
    if (!parted || !dockBody) return;
    const note = () => noteDockVerse(topVerse(dockBody, '[data-dock-verse]', (el) => (el.dataset.dockVerse ? Number(el.dataset.dockVerse) : null)));
    dockBody.addEventListener('scroll', note, { passive: true });
    return () => dockBody.removeEventListener('scroll', note);
  }, [parted, dockBody]);
  const heldVerseBack = useRef(false);
  useEffect(() => {
    if (!parted || !textReady || !dockBody || heldVerseBack.current) return;
    heldVerseBack.current = true;
    const at = hold?.verse ?? null;
    const row = at === null ? null : dockBody.querySelector<HTMLElement>(`[data-dock-verse="${at}"]`);
    if (row) moveBox(dockBody, dockBody.scrollTop + row.getBoundingClientRect().top - dockBody.getBoundingClientRect().top);
  }, [parted, textReady, dockBody, hold]);
  // The Link pressed off parts the dock at the passage's place (it is the dock's, until now) and the verse it is on; pressed on, the dock comes to the passage's place and its top verse
  const toggleLink = () => {
    if (linkOn) {
      const verse = dockBody ? topVerse(dockBody, '[data-dock-verse]', (el) => (el.dataset.dockVerse ? Number(el.dataset.dockVerse) : null)) : null;
      heldVerseBack.current = true;
      partDock({ book: BOOK, chapter: CHAPTER, verse });
    }
    void keepSplitLink(!linkOn);
  };
  const swapText = (key: Parameters<typeof openSplitWithText>[0]) => {
    setChoosing(false);
    if (splitOn && key === dockText) return;
    resumeAt.current = dockBody ? topVerse(dockBody, '[data-dock-verse]', (el) => (el.dataset.dockVerse ? Number(el.dataset.dockVerse) : null)) : null;
    void openSplitWithText(key);
  };
  // The dock's door on the chapter line (mw-fnvjof.17.414): pressed while the dock is open, a tap closes it; else it brings back what the dock held, or opens the sheet 'Beside <chapter>' while it has held nothing
  const doorOpens = useDockDoorOpens();
  const hand = useHandAtOnce();
  const pressDoor = () => {
    if (splitOn) {
      void closeSplit();
      return;
    }
    if (doorOpens.opens === 'history') void openSplitWithHistory();
    else if (doorOpens.opens === 'timeline') void openSplitWithTimeline();
    else if (doorOpens.opens === 'text') void openSplitWithText(doorOpens.key);
    else if (doorOpens.opens === 'map') void openSplitWithMap(doorOpens.map);
    else setChoosing(true);
  };
  const clockTap = (top: number) => {
    if (!historyDocked) return setRecentAt(window.innerHeight - top);
    if (historyFace === 'shelf') void keepSplitHistory('thread');
    setSeekHere((n) => n + 1);
  };
  const foot = {
    hand,
    door: <DockDoor open={splitOn} hand={hand} covered={sheetOpen} onPress={pressDoor} />,
    nav: <FootNav back={journey.back} forward={journey.forward} press={journey.press} hand={hand} covered={sheetOpen} onClock={clockTap} clockOpen={recentAt !== null} docked={historyDocked} />,
    short: shortTitleOf(BOOK, placeTitle),
  };
  // The first time he closes the dock a Tip names the Split button that brings it back: drawn from the close until the dock is open again (adjusting state while rendering), once (HintCard `once`)
  const [dockWasOpen, setDockWasOpen] = useState(splitOn);
  const [dockClosed, setDockClosed] = useState(false);
  if (splitOn !== dockWasOpen) {
    setDockWasOpen(splitOn);
    setDockClosed(!splitOn);
  }
  const dockBookName = bookOf(dockBook)?.name ?? dockBook;
  // the dock's name: the text's, or what the chapter lacks of it ('No Septuagint for Romans'), which is also true before the text has been asked for
  const textNamed = dockText === null ? undefined : splitTextNamed(dockBook, dockText);
  const textLacking = dockText !== null && (textNamed === undefined || textDocked?.status === 'none');
  const dockTitle = historyFace !== null ? 'History' : dockText === null ? (docked ? dockedTitle(docked) : 'Split') : textLacking ? noTextFor(dockText, dockBookName) : apart ? `${textNamed?.label ?? 'Split'} · ${dockBookName} ${dockChapter}` : (textNamed?.label ?? 'Split');

  return (
    <VariantKeyContext.Provider value={openKey}>
      <DataVoiceQuestion />
      <Away enabled={immersive} away={away}>
      <div data-reader-top className="reader-top">
      <ReaderHeader
        title={heading}
        view={view && level !== undefined && level >= GREEK_VIEW_FROM ? view : undefined}
        source={source}
        weave={weave ?? 'off'}
        weaveShown={weaveShown ?? false}
        weaves={!septuagint || aligned}
        weaveOrder={weaveOrder ?? 'english'}
        chapterReading={chapterReading}
        reading={reading}
        from={selected}
        canRead={plan !== null || crossingHere}
        inert={viewUnit !== undefined}
        onPick={() => setPicking(true)}
        onRead={() => readFrom(selected ?? 1, true)}
        onSplit={() => setChoosing(true)}
        onFlip={flipText}
      />
      {septuagint && !chapterReading ? (
        <>
          <div>
            <button
              type="button"
              data-reader-subtitle
              aria-haspopup="dialog"
              onClick={() => setSourcesShown(true)}
              className="mx-auto flex min-h-11 w-fit max-w-[calc(100%-1rem)] items-center justify-center px-1 py-1 text-center text-[calc(0.8125rem/var(--lp-scale))] leading-[1.4] text-balance text-muted underline decoration-dotted underline-offset-4"
            >
              {SEPTUAGINT_SUBTITLE}
            </button>
          </div>
          {view !== undefined && septuagintWeaveNoted(view, weaveShown ?? false, aligned) ? <SeptuagintNote className="mx-2 mb-1" /> : null}
        </>
      ) : null}
      {hebrewHeld && !chapterReading && heldNotice !== null ? (
        <div className="px-2 pb-1 text-center">
          <p role="note" data-septuagint-not-ready className="chrome-small text-balance text-muted">
            {heldNotice}
          </p>
          <SeptuagintDoor book={BOOK} chapter={CHAPTER} />
        </div>
      ) : null}
      <ReaderChips
        hidden={chapterReading}
        newWords={newWords?.length ?? 0}
        onTeach={() => setTeaching(true)}
        tipOpen={tipOpen}
        onTip={() => setTipOpen((open) => !open)}
        wovenCount={woven ? wovenCount : null}
        source={source}
        variants={variants.any ? { count: variants.count, on: variants.on } : null}
        crossRefs={crossRefs.on ? { shown: crossRefs.shown } : null}
        back={trailNow === null || !trailBehind ? null : <TrailChip trail={xrefTrail} now={trailNow} label={(place) => place.label} onGo={goBackOnTrail} className={`${CHIP} ${CHIP_PLAIN} font-medium text-accent`} data={{ 'data-trail-chip': '' }} />}
      />
      {chapterReading || !tipOpen ? null : <TipCard onClose={() => setTipOpen(false)} />}
      <VariantKeyBar braces={!chapterReading && variants.byVerse !== null && variants.count > 0} onMore={openKey} />
      </div>
      </Away>
      {/* what a two-finger tap, a tap on the outer thirds and a swipe do, as buttons that show while focused (src/ReaderControls.tsx) */}
      {chapter && !failed ? (
        <ReaderControls
          immersive={immersive}
          away={away}
          onBars={bars.toggle}
          pages={paging ? { page: pages.page, count: pages.count, turn: pages.turn, chapterBefore: around.previous !== null, chapterAfter: around.next !== null } : null}
          inert={sheetOpen || viewUnit !== undefined}
          split={split.open ? { larger: split.larger, smaller: split.smaller, close: split.close } : null}
          timeline={split.open && dockTimeline ? timeline.controls : null}
          back={trailBehind ? { label: trailBehind.place.label, go: goBackOnTrail } : null}
        />
      ) : null}
      {copyHold.said ? (
        <p role="status" data-copied className="pointer-events-none fixed inset-x-3 toast-top z-20 rounded-xl border border-line bg-surface px-4 py-3 text-base text-fg shadow-lg">
          {copyHold.said}
        </p>
      ) : null}
      {copyDrag.live ? <LiveRange name={copyDrag.live.name} side={copyDrag.live.side} /> : copyHold.row ? <HoldRow row={copyHold.row} onReach={copyHold.reach} onShare={copyHold.share} onTouch={copyHold.touch} /> : null}
      {notice ? <LinkNotice text={notice} onDismiss={() => setNotice(null)} /> : null}
      {swipeEnd ? <SwipeNote end={swipeEnd} lastBook={BOOKS[BOOKS.length - 1].name} onDismiss={dismissSwipeNote} /> : null}
      <ReadingBar reading={reading} />
      {kept && plan && (reading.status === 'idle' || reading.answer !== null) && viewUnit === undefined ? <ResumeOffer kept={kept} onResume={resumeKept} onStart={fromTheStart} onForget={forgetKept} /> : null}
      {chapter && !failed ? <ImmersiveHint enabled={immersive} away={away} mode={paging ? 'pages' : 'scroll'} /> : null}
      {dockClosed && !splitOn ? <DockBackHint /> : null}
      <div ref={boxRef} data-reader-box className={split.open ? `flex min-h-0 min-w-0 flex-1 ${split.axis === 'column' ? 'flex-col' : 'flex-row'}` : 'contents'}>
      <main ref={mainRef} inert={viewUnit !== undefined} data-reader data-view={view} data-weave={weave} data-layout={layout} data-headings={headings} data-read-span={readSpan} data-immersive={immersive ? 'on' : 'off'} data-paging={paging ? 'pages' : 'scroll'} data-place-below={percentLine && away ? '' : undefined} className="screen min-h-0 min-w-0 flex-1 touch-pan-y px-1 pt-2">
        <div ref={inner} data-reader-text data-pages={paging ? '' : undefined}>
        {failed ? (
          <ChapterFailed title={TITLE} onRetry={retry} onPick={() => setPicking(true)} />
        ) : chapter && view && layout && headings ? (
          <VerseNumberingProvider value={hebrewNumbers}>
            {/* a chapter at a seam of the Tanakh says what stitches it, in the Jewish order (mw-fnvjof.17.376) */}
            <ReaderSeamNote book={BOOK} chapter={CHAPTER} />
            {blocks.map((block) => {
              const first = block[0];
              const wovenOf = (v: Verse) => woven?.[chapter.verses.indexOf(v)] ?? null;
              return (
                <Fragment key={first.n}>
                  {headings === 'on' && first.h ? <SectionHeading text={first.h} onOpen={() => openPassage(first.n)} onCopy={() => copyHold.passage(first.n)} mirrored={source === 'hbo' && view === 'greek'} /> : null}
                  {layout === 'paragraph' ? (
                    <ParagraphView
                      verses={block}
                      view={septuagint ? septuagintView(view, weaveShown ?? false, aligned) : view}
                      source={source}
                      septuagint={septuagint ? chapter.chapter : undefined}
                      gaps={septuagint ? gaps : undefined}
                      woven={block.map(wovenOf)}
                      selected={selected}
                      reading={readingVerse}
                      onSelect={pickVerse}
                      onPlay={(n) => readFrom(n, false)}
                      onLook={setLookup}
                      variantsOf={variantsOf}
                      chosenOf={chosenOf}
                      onVariant={setVariantShown}
                      onRp={setRpShown}
                      xrefsOf={xrefsOf}
                    />
                  ) : (
                    <VerseLine
                      verse={first}
                      view={septuagint ? septuagintView(view, weaveShown ?? false, aligned) : view}
                      source={source}
                      septuagint={septuagint ? chapter.chapter : undefined}
                      gaps={septuagint ? gaps : undefined}
                      woven={wovenOf(first)}
                      selected={selected === first.n}
                      reading={readingVerse === first.n}
                      onSelect={() => pickVerse(first.n)}
                      onPlay={() => readFrom(first.n, false)}
                      onLook={setLookup}
                      variants={variantsOf(first.n)}
                      chosen={chosenOf(first.n)}
                      onVariant={setVariantShown}
                      onRp={setRpShown}
                      xrefs={xrefsOf(first)}
                    />
                  )}
                </Fragment>
              );
            })}
            <ChapterNav book={BOOK} chapter={CHAPTER} />
            {/* a drag to copy that runs past the last verse: the next chapter drawn on under this one, to drag over (src/copy/Onward.tsx) */}
            <Onward chapters={copyDrag.onward} layout={layout} />
          </VerseNumberingProvider>
        ) : (
          stillLoading ? (
            <ChapterStill title={TITLE} blocked={dbBlocked} onRetry={retry} onPick={() => setPicking(true)} />
          ) : (
            <p role="status" className="px-4 pt-6 text-center text-muted">
              Loading {TITLE}…
            </p>
          )
        )}
        </div>
      </main>
      {split.open ? (
        <Dock
          split={split}
          footRef={footRef}
          handleRef={handleRef}
          floor={dockFloor}
          bodyRef={setDockBody}
          title={dockTimeline ? timeline.title : dockTitle}
          onTitle={() => setChoosing(true)}
          link={historyFace !== null ? { on: historyFace === 'shelf', toggle: () => void keepSplitHistory(historyFace === 'shelf' ? 'thread' : 'shelf'), label: 'Shelf' } : dockTimeline ? timeline.whole : dockText !== null && textReady ? { on: linkOn, toggle: toggleLink } : undefined}
          quiet={dockTimeline ? timeline.quiet : dockText !== null ? textLacking : docked?.card === null}
          faint={dockTimeline ? timeline.quiet : dockText === null && docked?.card === null}
          inert={sheetOpen || viewUnit !== undefined}
        >
          {historyFace !== null ? (
            <HistoryDock face={historyFace} box={dockBody} numbering={numbering} seek={seekHere} />
          ) : dockTimeline ? (
            // a new chapter is a new strip, which begins where the last chapter's stood and flies to its own chapter's time (src/timeline/follow.ts)
            <TimelineDock key={`${BOOK}/${CHAPTER}`} book={BOOK} chapter={CHAPTER} chapterName={TITLE} box={dockBody} onStrip={timeline.onStrip} onRest={timeline.onRest} onVerse={timelineVerse} />
          ) : dockText !== null ? (
            textDocked?.status === 'ready' && chapter && !textLacking ? (
              <TextDock
                text={dockText}
                book={dockBook}
                lampasChapter={dockChapter}
                chapter={textDocked.chapter}
                passage={apart ? NO_VERSES : passageVerses}
                onLook={(lookup, at) => setLinked({ chapter: at, lookup })}
                onNumber={apart ? undefined : (n) => showVerse(numbers.fromLampas(n) ?? n)}
                layout={layout}
                headings={headings}
                marks={apart ? undefined : dockMarks}
              />
            ) : textDocked?.status === 'failed' ? (
              <p role="status" className="px-4 py-3 text-base text-muted">
                That text could not be loaded.
              </p>
            ) : textDocked?.status === 'loading' && !textLacking ? (
              <p role="status" className="px-4 py-3 text-base text-muted">
                Loading…
              </p>
            ) : null
          ) : docked ? (
            <MapDockBody docked={docked} />
          ) : (
            <p className="px-4 py-3 text-muted">The dock&rsquo;s body: a map or a second text goes here.</p>
          )}
        </Dock>
      ) : null}
      </div>
      {placeDrawn && paging ? <PlaceLine title={placeTitle} at={`Page ${pages.page} of ${pages.count}`} widest={`Page ${pages.count} of ${pages.count}`} onOpen={openChapter} onCopy={copyHold.chapter} floor={!barUp} {...foot} /> : null}
      {/* Scroll: the one line is at the foot in every mode (mw-5r3p30.1247, his words: "I should see the chapter at the bottom regardless of whether it's immersive or not"): the Immersive reader
          Off or On, the bars up or away, the split open or not (mw-5r3p30.1028 had it Off always, and On only with the bars away). It is one row that stays where it is as the bars come and go,
          so the text's box is never a row taller or shorter for a moment (mw-5r3p30.472), and a spec finds one line, not two sliding past each other. */}
      {placeDrawn && !paging ? <PlaceLine title={placeTitle} at={`${percent}%`} widest="100%" onOpen={openChapter} onCopy={copyHold.chapter} floor={!barUp} {...foot} /> : null}
      <BarSlot level={1} inset />
      {chapter && !failed && !viewUnit ? <LicenceTip /> : null}
      {ai && talkScope && talkAbout !== undefined ? (
        <TalkSheet
          scope={talkScope}
          suggestions={talkScope.verse === null && !talkScope.quiz ? READER_SUGGESTIONS : undefined}
          talkRef={talkKey ?? talkRef(BOOK, CHAPTER, talkAbout)}
          state={talk.states[talkKey ?? talkRef(BOOK, CHAPTER, talkAbout)]}
          onSay={(message, focus, pictures) => talk.say(talkScope, message, focus, pictures)}
          onResume={() => talk.resume(talkScope)}
          onHelp={tutor.helpWithWord}
          onAskTerm={tutor.askAboutTerm}
          onClose={() => closeTalk.current()}
        />
      ) : null}
      {chapter && teaching && newWords ? (
        <TeachSheet
          chapter={chapter}
          title={TITLE}
          candidates={newWords}
          solid={solid ?? EMPTY_LEMMAS}
          onClose={closeTeach}
          onShowVerse={showVerse}
          onAsk={ai ? tutor.askAboutNewWord : undefined}
        />
      ) : null}
      {chapter && viewUnit && sheetView ? (
        <VerseView
          title={TITLE}
          book={BOOK}
          chapter={CHAPTER}
          chapterText={chapter}
          onLook={setLookup}
          verse={viewUnit}
          view={sheetView}
          immersive={immersive}
          text={
            viewPassage ? (
              <PassageText
                passage={viewPassage}
                view={sheetView}
                source={source}
                layout={layout ?? DEFAULT_LAYOUT}
                wovenOf={(v) => sheetWoven?.[chapter.verses.indexOf(v)] ?? null}
                reading={readingVerse}
                onLook={setLookup}
                onRp={setRpShown}
                onUnlinked={septuagint ? stay : undefined}
                septuagint={septuagint ? chapter.chapter : undefined}
                gaps={septuagint ? gaps : undefined}
              />
            ) : (
              <VerseText verse={viewUnit} view={sheetView} source={source} gaps={septuagint ? gaps : undefined} woven={sheetWoven?.[chapter.verses.indexOf(viewUnit)] ?? null} onLook={setLookup} onRp={setRpShown} onUnlinked={septuagint ? stay : undefined} poetry />
            )
          }
          previous={viewPassage ? stepOf(BOOK, CHAPTER, passages, arrowsFrom(passages, viewPassage), -1) : stepOfVerse(verseNeighbours(BOOK, CHAPTER, viewUnit.n).previous)}
          next={viewPassage ? stepOf(BOOK, CHAPTER, passages, arrowsFrom(passages, viewPassage), 1) : stepOfVerse(verseNeighbours(BOOK, CHAPTER, viewUnit.through ? viewUnit.to ?? viewUnit.n : viewUnit.n).next)}
          onClose={closeVerse}
          action={action}
          onAction={chooseAction}
          listen={{
            onPlay: () => (viewPassage ? listenTo(viewPassage) : listenVerse(viewUnit)),
            playing: chapterReading,
            again: listenedView,
          }}
          checks={checks}
          read={readOf(viewUnit)}
          weave={viewWeave}
          wovenChapter={sheetWoven}
          onRetryRead={() => checks.retry(viewUnit)}
          quiz={{ started: tutor.quizStarted, onOpen: tutor.openQuiz }}
          lesson={viewLesson}
          references={xrefDoor}
        />
      ) : null}
      {sourcesShown && septuagint ? <SeptuagintSources onClose={() => setSourcesShown(false)} /> : null}
      {rpShown ? <Rp2026Sheet entryKey={rpShown} onClose={() => setRpShown(null)} /> : null}
      {variantShown ? (
        <VariantSheet
          shown={variantShown}
          reference={`${referenceName(bookOf(BOOK)?.name ?? BOOK)} ${CHAPTER}:${variantShown.unit.v}`}
          place={{ book: BOOK, chapter: CHAPTER, verse: variantShown.unit.v }}
          verse={chapter?.verses.find((v) => v.n === variantShown.unit.v)}
          lang={source}
          onLook={setLookup}
          onClose={() => setVariantShown(null)}
          onRead={
            chapter
              ? (index) => {
                  // 'Read this': the reading goes into the set in force (Mine, started from a built-in set) and the text is laid again at once (src/data/repositories/readingSets.ts)
                  const units = chapter.variants ?? [];
                  void chooseReading(unitKey(chapter, variantShown.unit, units), index, sharingKeys(chapter, variantShown.unit, units));
                  setVariantShown(null);
                }
              : undefined
          }
        />
      ) : null}
      {keyOpen ? <VariantKeySheet onClose={() => setKeyOpen(false)} /> : null}
      {xrefOpen && xrefVerse && chapter && xrefGroups.length > 0 ? (
        <XrefSheet
          heading={copyReference(copyUnitOf(chapter, { n: xrefVerse.n }), numbering)}
          groups={xrefGroups}
          letters={xrefOpen.names}
          open={Math.min(xrefOpen.group, xrefGroups.length - 1)}
          onOpen={(group) => setXrefOpen({ ...xrefOpen, group })}
          onClose={() => setXrefOpen(null)}
          numbering={numbering}
          onHeight={setXrefSheetHeight}
          listTop={xrefOpen.listTop}
          onLeave={(listTop) => {
            const place: XrefPlace = { book: BOOK, chapter: CHAPTER, verse: xrefVerse.n, group: xrefOpen.group, names: xrefOpen.names, listTop, label: copyReference(copyUnitOf(chapter, { n: xrefVerse.n }), numbering) };
            if (!leaveXrefPlace(place)) return undefined;
            return () => reopenXrefs(place);
          }}
        />
      ) : null}
      {picking ? <ChapterPicker current={open} onClose={closePicker} /> : null}
      {recentAt !== null ? <SmallThread bottom={recentAt} numbering={numbering} onClose={() => setRecentAt(null)} /> : null}
      {choosing ? (
        <SplitChooser
          book={dockBook}
          chapter={dockChapter}
          title={apart ? `${dockBookName} ${dockChapter}` : TITLE}
          current={splitOn ? dockText : null}
          timeline={splitOn && dockTimeline}
          history={historyDocked}
          map={historyFace === null && !dockTimeline && dockText === null && split.open}
          onClose={() => setChoosing(false)}
          onChoose={swapText}
          onTimeline={() => {
            setChoosing(false);
            void openSplitWithTimeline();
          }}
          onHistory={() => {
            setChoosing(false);
            void openSplitWithHistory();
          }}
          onMap={() => {
            setChoosing(false);
            openMaps({ book: dockBook, chapter: dockChapter }, undefined, () => setChoosing(true));
          }}
        />
      ) : null}
      {linked ? <WordSheet chapter={linked.chapter} lookup={linked.lookup} onClose={() => setLinked(null)} /> : null}
      {chapter && lookup ? (
        <WordSheet chapter={chapter} lookup={lookup} onClose={closeSheet} onHelp={tutor.helpWithWord} onAskEnglish={tutor.askAboutEnglishWord} onAskTerm={tutor.askAboutTerm} />
      ) : null}
    </VariantKeyContext.Provider>
  );
}
