// src/speech/crossing.ts — the reading goes on into the chapter it crossed into (mw-fnvjof.17.436): the Reader's effect hands the chapter and its plan here, and the voice is decided.
// A reading David began stays in him while the next chapter is recorded, whatever Weave puts into it (the recording reads the English; woven Greek or Hebrew stays on screen, not spoken). Where he cannot
// go on (Recording on Wi-Fi only and the phone now on mobile data, the chapter not recorded) the phone's voice reads, and says so aloud in one short line first as well as showing it: he may be driving.
// A reading that began in the phone's voice stays in it, with nothing said.
// While he is on another screen there is no Reader to hand the chapter over, and none is opened: it is read here, laid out as the Reader would show it (mw-fi2wq9i.19). The Reader he then comes back to,
// on the chapter he left, is turned to the chapter being read (readOnFrom).
import { loadChapter, sourceLanguage, type Chapter } from '../data/chapter';
import { getOpenChapter } from '../data/readerChapter';
import { layRp2026English } from '../data/rp2026English';
import { saidNow } from '../history/means';
import { readerOf, routeOf, watchAddress } from '../nav/route';
import { englishRows, isSeptuagint, septuagintAligned, septuagintSettings, septuagintView } from '../reader/septuagint';
import { readViewSettings, settingsFor, type SavedViewSettings } from '../reader/useViewSettings';
import { wovenOf } from '../reader/useWoven';
import { rp2026EnglishSetting } from '../settings/definitions/rp2026English';
import { getSetting } from '../settings/store';
import { continueReading, getReading, planOf, readingChapter, readingInDavid, stopReading, subscribeReading, type ChapterRef, type PlanVerse } from './readAloud';
import { bibleVoiceChosen } from './recordedVoice';
import { decideVoice, timingsReady } from './voiceDecision';

/** The chapter a reading crossed into is here with its plan: decide the voice and start its first verse. */
export function continueInto(book: string, chapterNumber: number, chapter: Chapter | null, plan: PlanVerse[]): void {
  const inDavid = readingInDavid();
  const say = decideVoice(book, chapter, plan, false, inDavid);
  continueReading({ book, chapter: chapterNumber, plan, recorded: say.recorded, notice: say.notice, say: say.spoken, through: inDavid });
}

/** The chapter and the plan the Reader would make of a fetched chapter under these settings (src/Reader.tsx): the RP 2026 English, a Septuagint chapter's rows and Weave, the view and the Weave. */
function asShown(laid: Chapter, saved: SavedViewSettings): { chapter: Chapter; plan: PlanVerse[] } {
  const settings = settingsFor(saved, laid);
  const septuagint = isSeptuagint(laid);
  const aligned = septuagint && septuagintAligned(laid);
  const folds = septuagint && septuagintView(settings.view, settings.weaveShown, aligned) === 'english';
  const chapter = folds ? { ...laid, verses: englishRows(laid.verses) } : laid;
  const woven = wovenOf(chapter, septuagint ? septuagintSettings(settings, aligned) : settings);
  return { chapter, plan: planOf(chapter.verses, settings.view, woven, sourceLanguage(chapter)) };
}

const readerShown = (): boolean => routeOf(window.location.hash) === 'home';

/** The chapter the Reader was on when a reading first went on into another without it, until a Reader is drawn again or the reading ends; else null. */
let leftOn: ChapterRef | null = null;
/** The latest hand-over asked for: an earlier one still fetching does nothing. */
let asked = 0;

async function handOver(to: ChapterRef, mine: number): Promise<void> {
  const [fetched, saved, rp2026] = await Promise.all([
    loadChapter(to.book, to.chapter),
    readViewSettings(),
    getSetting(rp2026EnglishSetting),
    timingsReady(to.book, bibleVoiceChosen()),
  ]);
  // he came back to the Reader meanwhile: it hands the chapter over itself
  if (mine !== asked || readerShown()) return;
  const { chapter, plan } = asShown(layRp2026English(fetched, rp2026), saved);
  continueInto(to.book, to.chapter, chapter, plan);
}

function onReading(): void {
  const { status, crossing } = getReading();
  if (status === 'idle') leftOn = null;
  if (!crossing || readerShown()) return;
  leftOn ??= getOpenChapter();
  const mine = ++asked;
  // a chapter that cannot be fetched ends the reading that was going on into it, as in the Reader
  handOver(crossing, mine).catch(() => {
    if (mine === asked) stopReading();
  });
}

if (typeof window !== 'undefined') {
  subscribeReading(onReading);
  // a way in that says how he got there is his own choice of a chapter: it is shown as asked
  watchAddress(() => {
    if (saidNow()?.means) leftOn = null;
  });
}

/** The chapter to show in place of the Reader's address: it is the plain Reader on the chapter he left, and the reading has gone on past it since. Null otherwise. */
export function readOnFrom(open: ChapterRef, address: string): ChapterRef | null {
  if (!leftOn || leftOn.book !== open.book || leftOn.chapter !== open.chapter) return null;
  const { verse, passage } = readerOf(address);
  // a list or an answer read since is not the chapter reading he left
  if (verse !== undefined || passage !== undefined || getReading().answer !== null) return null;
  const at = readingChapter();
  return at && (at.book !== open.book || at.chapter !== open.chapter) ? at : null;
}

/** A Reader is drawn on a chapter: what he sees there is his own from now on. */
export function readerDrawn(): void {
  leftOn = null;
}
