import Dexie, { type EntityTable } from 'dexie';
import type { AppliedChange } from '../settings/applied';
import type { Diagram } from '../diagram/types';
import { cleanGloss } from './gloss';
import { withAoristNote } from './irregular-aorists';
import { isItemId, legacyStoredId, plainIdOf } from './grammar/soundScope';
import { setDbBlocked } from './dbBlocked';
import { moveCompoundLemmas } from './compoundLemma';
import { holdFirstSittings } from './firstSittingUpgrade';

export type WordState = 'solid' | 'learning' | 'dropped';

/** A word he is learning, Greek or Hebrew. */
export interface Word {
  /** The plain headword, the key: 'ἄνθρωπος'; for a Hebrew word the pointed TBESH headword, whole: 'בָּרָא'. */
  lemma: string;
  /** The language the word is in: 'grc' (Koine Greek) or 'hbo' (Biblical Hebrew); not indexed (v32 stamped every word that was stored before 'grc'). */
  lang: 'grc' | 'hbo';
  /** The lexicon lemmas that match it (see lemma.ts); indexed so the weave can look a lemma up. */
  lemmas: string[];
  gloss: string;
  /** The part of speech ('noun', 'verb' ...) when the lexicon gave it, for a word added from a Talk answer; not indexed, so no version bump. */
  pos?: string;
  /** Where it came from when not a lesson: 'frontier' for a new word he took on the teach sheet (it is listed under 'From my reading'); not indexed, so no version bump. */
  source?: 'frontier';
  /** The BMA lesson it came from; 0 for a word added by Import or from a Talk answer, with no lesson. */
  lesson: number;
  state: WordState;
  /** When it last got this state (ms since the epoch). */
  since: number;
}

/** One answer in the Quick test. */
export interface TestResult {
  id?: number;
  lemma: string;
  /** When he answered (ms since the epoch). */
  when: number;
  right: boolean;
}

/** A word of the tutor's answer: a Greek word of the verse, its lemma and a note with its parsing. */
export interface AnswerWord {
  /** the word as it stands in the text: Greek, or Hebrew (pointed) when `language` is 'he'; the key keeps the name it was born with */
  greek: string;
  lemma: string;
  note: string;
  /** the language of the word: absent reads as Greek; 'he' for a Hebrew word of an Old Testament verse (mw-gdcyf98.18), whose lemma is the TBESH headword */
  language?: 'grc' | 'he';
}

/** A link of the tutor's answer to a study resource (mw-5r3p30.75): a word by its lemma (NFC, the dictionary form) or a verse by its reference as the tutor wrote it ('Romans 8:31'); a setting by its key; a work of his Logos library by its id (src/resources/works.ts)
 *  and, for a commentary, the passage to open it at (mw-5r3p30.675); a sermon he named by its number or title (`find-sermon`, mw-qtu3zvz.287: the app looks it up in the sermon sources that are On, src/sermons/forTutor.ts findSermon); a paradigm table by its id (src/data/paradigms, mw-5r3p30.990); a copy or a share of a passage by its reference, a verse, a range or a range across chapters ('Heb.9.11-10.4', mw-5r3p30.1075: a chip that puts its text on the clipboard or opens the share sheet, src/copy/rangeText.ts). */
export type AnswerLink = { kind: 'word'; lemma: string } | { kind: 'verse'; reference: string } | { kind: 'setting'; key: string } | { kind: 'work'; work: string; reference?: string; place?: string } | { kind: 'map'; map: string } | { kind: 'sermon'; sermon: string } | { kind: 'find-sermon'; find: { source?: string; number?: string; title?: string } } | { kind: 'paradigm'; table: string } | { kind: 'copy'; reference: string } | { kind: 'share'; reference: string };

/** One answer the tutor gave to a question about a verse, kept so it is there on return. */
export interface TutorAnswer {
  id?: number;
  /** the verse it was asked about: 'rom.8.28' */
  ref: string;
  /** his words as he said them (the raw transcript) */
  question: string;
  /** the same question as the tutor cleaned it up (punctuation, capitals, no ums); shown in its place when present */
  cleanQuestion?: string;
  /** the question was spoken (src/speech/spoken.ts): the cleaned question is shown with his own words under it */
  spoken?: boolean;
  answer: string;
  words: AnswerWord[];
  /** when it arrived (ms since the epoch) */
  when: number;
  /** the settings the answer changed (when he asked the tutor to switch one): shown under the answer as 'Changed: <setting>: <value>' */
  changes?: AppliedChange[];
  /** the foundation ideas the answer bridged to (mw-1vuvq6.5): shown under the answer with Take me there */
  bridge?: Bridge;
}

/** What a tutor's answer bridges a question he is not ready for to (mw-1vuvq6.5, src/data/grammar/bridge.ts resolveBridge): up to three LADDER ideas he lacks, most
 * important first, the one that is his next step (the lowest unmet need, the one Take me there opens), one plain line why they come first, and whether more than
 * three are missing. */
export interface Bridge {
  ideas: string[];
  next: string;
  why: string;
  many: boolean;
}

/** A share waiting to be placed (mw-y3qno5.2): what another app sent to Lampas's share target, until he picks the talk it goes to or cancels. */
export interface ShareRow {
  /** 'time-random': the share route names the share by it */
  id: string;
  createdAt: number;
  /** the shared title, text and link, one to a line; none for a share of pictures alone */
  text?: string;
  /** the shared files: their bytes and kind, as the service worker read them */
  files: { name: string; type: string; bytes: ArrayBuffer }[];
}

/** One reference as kept: the shape of src/nav/refsInText.ts FoundReference, written out here because the worker reads this file and imports no screen. */
export interface KeptReference {
  printed: string;
  ref: string;
  book: string;
  testament: 'nt' | 'ot';
  chapter: number;
  verse?: number;
  lastVerse?: number;
  lastChapter?: number;
}

/** The running summary of one talk (src/data/repositories/talks.ts, mw-5r3p30.700): what the tutor wrote of every turn that fell out of the 10-turn window, and how many of the talk's
 * oldest turns it holds, so the next request sends only the turns after them to be folded in. */
export interface TalkSummaryRow {
  /** the talk's key ('rom.8', 'rom.8.28:quiz', 'screen.goal') */
  ref: string;
  summary: string;
  /** how many of the talk's oldest turns the summary holds */
  covered: number;
  when: number;
  /** written while Tutor may see History was Off, from turns that held nothing of History (mw-fi2wq9i.50): it is carried however the turns it covers were answered */
  historyFree?: true;
  /** written by an answer from History, so it is not sent while Tutor may see History is Off, whatever turns it covers (mw-fi2wq9i.53) */
  fromHistory?: true;
}

/** The Bible references found in a shared picture (src/data/repositories/pictureRefs.ts, mw-5r3p30.695), kept by the picture's fingerprint so it is never read twice. */
export interface PictureRefsRow {
  /** the SHA-256 of the picture's bytes, in hex: the key */
  hash: string;
  /** when they were kept (ms since the epoch); the oldest go first when there are many */
  at: number;
  /** the checked references (src/share/findRefs.ts checkedReferences), as they are shown */
  found: KeptReference[];
}

/** One book of his Logos library that he has touched (src/data/repositories/library.ts, docs/design/library-at-scale.md 3.2): Off is no row. */
export interface LibraryRow {
  /** the Logos Resource ID, the catalogue's key ('LLS:46.30.18') */
  id: string;
  /** the catalogue's kind of the book (src/resources/catalogue.ts KINDS) */
  kind: string;
  state: 'on' | 'pinned';
  /** when it went On or Pinned (ms since the epoch) */
  since: number;
  /** only on the one row that is no book ('#taken', kind 'taken'): the text of each old settings key as the shelf took it */
  taken?: string;
}

/** One row of the Logos list he imported (src/data/repositories/library.ts, docs/design/library-at-scale.md 5.3), kept so it can be matched again after an update. The list's columns, named as Lampas
 *  reads them, and whether the catalogue had the book when it was matched. 4,795 rows for a large library; nothing here is ever sent. */
export interface ExportedRow {
  /** the Logos Resource ID: the key */
  resource: string;
  type: string;
  title: string;
  series: string;
  languages: string;
  /** the ReferenceSupersets cell as it was (raw tabs between its tokens) */
  refs: string;
  /** the catalogue had the book (its entry was listed) at the last import or re-match */
  matched: boolean;
}

/** A request Lampas sent to the factory (mw-vy3ghg.2), kept with the grist's id so a status that comes back can be matched to it. */
export interface RequestRow {
  /** the grist's transaction id: the key */
  txid: string;
  /** 'grammar-approach', 'tutor-ask', 'book', 'library' or one of the Ask for more kinds (src/services/feedback.ts FeedbackKind); an older phone's rows may say 'grammar-book', 'devotional' or 'study-resource' */
  kind: string;
  /** the tutor's one-line summary of the ask (tutor-ask) */
  summary?: string;
  /** tutor-ask: his own words, as he sent them (mw-5r3p30.794; no index, no version bump); a row kept before has none and shows the summary */
  words?: string;
  /** his words (grammar-approach: the approach he described; book: its title; library: a line that counts the books) */
  text?: string;
  /** a book: the Logos Resource ID he picked, which finds the same ask again (no index, no version bump) */
  resource?: string;
  /** tutor-ask: how many of the talk's pictures went with it (absent for none) */
  pictures?: number;
  /** the build that sent it (config __APP_VERSION__) */
  app_version: string;
  /** when the mill took it, ms since the epoch */
  sentAt: number;
  /** where it stands: 'sent' until a request-status record says otherwise, then that record's status (src/data/repositories/requests.ts) */
  status: string;
  /** the status record the row last took: when the mill sent it (ms), and the bead the factory filed (mw-vy3ghg.5; no index, no version bump) */
  statusAt?: number;
  bead?: string;
  /** landed: the app version it shipped in, the commit and its link on GitHub */
  version?: string;
  commit?: string;
  url?: string;
  /** declined: one plain sentence */
  reason?: string;
  /** adopted as a setting: the setting's name */
  setting?: string;
}

/** A picture he sent with a turn of a Bible talk (mw-y3qno5.1), kept as bytes and a mime (a Blob does not survive every store the tests use). */
export interface TalkPicture {
  id?: number;
  /** the turn it went with (talks.id) */
  turnId: number;
  /** its place among the turn's pictures, from 0 */
  place: number;
  bytes: ArrayBuffer;
  /** one of bsv-kit's photo types (grist.PHOTO_MIMES); always image/jpeg after the cut */
  mime: string;
  /** the file name it was sent under: 'picture-1.jpg' */
  name: string;
}

/** One turn of a Bible talk: what he said and what the companion answered, kept so the conversation is there on return. */
export interface TalkTurn {
  id?: number;
  /** the conversation it belongs to: the chapter 'rom.8', or a verse 'rom.8.28' when it was started on one */
  ref: string;
  /** his words as he said them (the raw transcript, also what is sent as history) */
  q: string;
  /** the same question as the tutor cleaned it up (punctuation, capitals, no ums); shown in its place when present */
  cleanQ?: string;
  /** the question was spoken (src/speech/spoken.ts): the tutor's cleaned question is shown with his own words under it */
  spoken?: boolean;
  a: string;
  words: AnswerWord[];
  /** when the answer arrived (ms since the epoch); for the first turn of a talk the time he asked, which the talk's name to the mill carries (src/services/talk.ts talkNameOf) */
  when: number;
  /** the key points the tutor wrote when this answer began a fresh session of the talk (mw-pxji7y.3): shown behind 'The tutor wrote down the key points of this talk so far' */
  keyPoints?: string;
  /** the settings the answer changed, each with what it replaced so Undo can put it back (src/settings/registry.ts) */
  changes?: AppliedChange[];
  /** a sentence for each change the answer asked for that was ignored */
  refused?: string[];
  /** the chapter the answer took him to ('Colossians 1', mw-5r3p30.172): shown as 'Opened Colossians 1' */
  opened?: string;
  /** the chapter the answer would have taken him to had Talk still been open (mw-5r3p30.199): the answer said so after he pressed Done, so nothing moved; shown as
   * 'You closed Talk before this came, so John 3 was not opened' with a button that opens it then */
  unopened?: { book: string; chapter: number; title: string };
  /** the chapter the answer took him to that he was already on (mw-5r3p30.199): nothing moved; shown as 'Already on Romans 8' */
  stayed?: string;
  /** the lemmas the answer put on his words-to-learn list (words_to_add), each one new to it */
  added?: string[];
  /** the lemmas the answer asked to add that were on his list already */
  already?: string[];
  /** the lemmas the answer asked to add that neither his list nor the lexicon has: not added, and said so */
  unknown?: string[];
  /** the links the answer carried (at most MAX_LINKS), shown as chips for the study resources he has switched on (src/TutorLinks.tsx) */
  links?: AnswerLink[];
  /** the links drew no chip the last time the turn was shown (a setting over a run, a work with Logos Off): the sentences of `a` that promise one are left out of what is shown, copied and sent as history (src/data/linkPromise.ts answerAsShown, mw-fnvjof.17.318); `a` itself stays as the tutor wrote it */
  linksUndrawn?: boolean;
  /** the answer was made from History (the fact `visited`, mw-fi2wq9i.50), with the lines its memory_update wrote: while Settings > Tutor may see History is Off the tutor is told neither (src/data/toldTurns.ts); on his own screen the turn stays whole */
  fromHistory?: { noted: string[] };
  /** he has deleted something in Settings > Memory or About you since, so this answer may repeat it: the tutor is not told it again (mw-fi2wq9i.52, src/data/toldTurns.ts); on his own screen the turn stays whole */
  forgotten?: true;
  /** the study way line the answer proposed (mw-5r3p30.76); the reader keeps it with Keep this, or not */
  studyWayLine?: string;
  /** the goal the answer offered to keep as his quiz goal (mw-5r3p30.185); `quizGoalChoice` says what he did with the offer, absent while he has not answered it */
  quizGoalOffer?: string;
  quizGoalChoice?: 'kept' | 'once' | 'declined';
  /** the pronunciation guide the answer carried for a Hebrew word (mw-5r3p30.98, src/script/HebrewGuide.tsx HebrewSoundGuide) */
  guide?: HebrewSounds;
  /** the tutor's one-line summary of an ask the app cannot meet; its presence offers Send this to the makers (src/Talk.tsx FeedbackOffer) */
  feedbackOffer?: string;
  /** set once the mill has the feedback this offer made: the offer then reads Sent */
  feedbackSent?: boolean;
  /** set when he said no to the feedback offer (mw-5r3p30.186): nothing was sent and the offer reads Not sent */
  feedbackWithdrawn?: boolean;
  /** a setting change the answer offered (mw-5r3p30.186): shown as a button; `settingChoice` says what became of it, absent while it waits */
  settingOffer?: { key: string; value: string | number };
  settingChoice?: 'taken' | 'declined';
  /** the foundation the answer bridged to (mw-1vuvq6.5): shown as 'Take me there: <title>'; `bridgeChoice` says what he did with the offer, absent while he has not answered it */
  bridge?: Bridge;
  bridgeChoice?: 'taken' | 'declined';
  /** the tutor's one offer of the Greek (mw-yrmkdf.4): shown as a button; `greekChoice` says what became of it, absent while it waits */
  greekOffer?: GreekOffer;
  greekChoice?: 'taken' | 'declined';
  /** the tutor's offer to move the rusty items it named back to Frontier and practise them (mw-1vuvq6.6): only items the request listed as rusty; `rustyChoice` says what became of it, absent while it waits */
  rustyOffer?: RustyOffer;
  rustyChoice?: 'taken' | 'declined';
  /** the tutor's offer to open Today (mw-5r3p30.731): only when the request carried `today`; `todayChoice` says what became of it, absent while it waits */
  todayOffer?: true;
  todayChoice?: 'taken' | 'declined';
  /** the passages the answer asked for in `fetch` (mw-5r3p30.734), read from the app's chapter data after the answer was kept: shown as 'Tutor fetched Rev 2:8-11', and every later
   * request of the talk holds them (src/services/talkFetch.ts heldPassagesOf) */
  fetched?: HeldPassage[];
  /** the references of the answer's `fetch` the app could not read (mw-5r3p30.825): shown as 'Could not read Isaiah 53:5' */
  unread?: string[];
  /** what the commands the answer ran (`do`) did, in order (mw-t3xu9a.7, src/talk/DoneLine.tsx): the app's own line for each, and for a confirm command the args it waits to run with */
  done?: TurnDone[];
}

/** One command an answer's `do` named, as the turn keeps it. The undo itself is a function and lives only while the page does (src/talk/doneUndo.ts); `state` is what became of the line. */
export interface TurnDone {
  name: string;
  kind: 'free' | 'undoable' | 'confirm';
  /** the line the sheet shows: what the command said when it ran, or for a confirm command the question put to him */
  said: string;
  /** a confirm command's args, kept so the button can still run it after a reload */
  args?: unknown;
  /** 'undone': the Undo was tapped (the line reads Put back); 'ran': a confirm command's button was tapped and `said` is what it said */
  state?: 'undone' | 'ran';
}

/** A passage the tutor asked for (mw-5r3p30.734): its reference written out ('Revelation 2:8-11'), its Greek and its English (the Reader's, supplied words marked); a passage of an Old Testament chapter
 * has its Hebrew, pointed, under `hebrew` instead of `greek` (mw-gdcyf98.18). */
export interface HeldPassage {
  reference: string;
  greek?: string;
  hebrew?: string;
  english: string;
}

/** The rusty items a tutor's answer offered to move back to Frontier: each with the title the request gave it (src/talk/rustyOffer.ts rustyOfferOf). */
export interface RustyOffer {
  items: Array<{ kind: 'word' | 'idea'; id: string; title: string }>;
}

/** The tutor's offer to raise the dial of the original's language one step (mw-3ased2.3; the Greek dial, or the Hebrew one with `lang` 'he', mw-gdcyf98.17): a tap raises it to `to`, and a `word` offer then opens that word's sheet in Greek (`lemma`, a word of the text);
 * `text` is the button's line, naming the step. `to` is set by the app from the dial as the answer came (the welcome's is Dipping a toe); an offer kept without it raises one step from where the dial stands. */
export interface GreekOffer {
  kind: 'word' | 'view';
  text: string;
  lemma?: string;
  to?: 0 | 1 | 2 | 3 | 4 | 5;
  /** the language of the dial the offer raises (mw-gdcyf98.17): absent reads as 'grc'; 'he' is the Hebrew dial of an Old Testament chapter; 'both' only in the welcome. A turn's field: no Dexie bump. */
  lang?: OfferLang;
}

/** The language an offer of the original is of: Greek, Hebrew, or (the welcome's, for a reader who came for both) both. */
export type OfferLang = 'grc' | 'he' | 'both';

/** How a Hebrew word is said, as the tutor's sound answer gave it: the word, its syllables in Hebrew letters in reading order and how each sounds in Latin letters. */
export interface HebrewSounds {
  word: string;
  syllables: string[];
  /** one per syllable, as many as the tutor gave (a missing one shows nothing under its syllable) */
  sounds: string[];
}

/** One step of one word in the Parsing drill: 'tense' of λέγω, answered rightly or not. */
export interface DrillResult {
  id?: number;
  /** the word's key in the store: the headword he knows it by */
  lemma: string;
  /** the step asked: 'pos', 'tense', 'case', 'number+gender' ... (src/data/drill.ts) */
  step: string;
  /** when he answered (ms since the epoch) */
  when: number;
  right: boolean;
}

/** One word of a reading the mill marked to fix, with its chunks to say and a tip. */
export interface FixWord {
  word: string;
  /** where this exact word stands in the verse's words, from 0; a reading kept before the mill gave one has none and marks every word spelled so */
  index?: number;
  chunks: string[];
  tip: string;
  /** the respelling the English voice speaks right ('blest' for 'blessed'); a reading kept before it existed, or a word the voice says right, has none */
  say?: string;
  /** where the word stands in the recording, seconds (both or neither); a reading kept before the scorer gave times has none, and no 'Me' button */
  start?: number;
  end?: number;
}

/** The result of the last reading check of a verse, kept so it is there on return. */
export interface VerseReading {
  /** the verse it was read from, the key: 'rom.8.28' for an English reading, 'rom.8.28:el' for one in another language */
  ref: string;
  verdict: 'well-read' | 'some-to-fix' | 'partial' | 'incomplete';
  words: FixWord[];
  note: string;
  /** when it arrived (ms since the epoch) */
  when: number;
  /** how far it reached: the index in the verse's words of the last word he read (a whole reading: the last word, an `incomplete` one: -1); a reading kept before it existed has none */
  reached?: number;
  /** the verse's word count when it was read */
  total?: number;
  /** a `partial` reading: the word he stopped at, offered as his next word */
  next?: FixWord;
  /** a `partial` reading that reached past the reading of the same verse and language before it (true; absent otherwise) */
  further?: true;
  /** the text it was scored against, kept only for a woven reading (mw-5r3p30.411): the weave of a later day may show other words in Greek, and its indexes would not stand where the weave of this one put them */
  text?: string;
  /** the clip he recorded for this reading (not indexed; a reading kept before it existed has none) */
  clip?: { bytes: ArrayBuffer; mime: string };
}

/** One reading check of a verse, kept for good (readings keeps only the last of each verse): the sounds or words he misreads are tallied from these. */
export interface ReadingRecord {
  id?: number;
  /** the verse, plain: 'rom.8.28' (the language is its own field) */
  ref: string;
  /** the language it was read and scored in: 'en', or 'el' for Modern Greek */
  lang: string;
  verdict: VerseReading['verdict'];
  /** the words the mill marked to fix, as they came */
  words: FixWord[];
  /** when it arrived (ms since the epoch) */
  at: number;
  /** how far it reached and the verse's word count, as on VerseReading; a reading kept before they existed has neither */
  reached?: number;
  total?: number;
  /** the mark of the Greek words it was read against (readings.ts indexMarkOf) when the verse's words moved in the RP 2026 overlay; absent on a reading of any other verse, and on one kept before the overlay, whose indexes are stale */
  marks?: string;
}

/**
 * How often one sound (Greek) or word (English) was among the words he misread in his last readings in that language
 * (src/data/repositories/readings.ts TALLY_READINGS of them). Rewritten after every reading; one row per language and unit.
 */
export interface MissCount {
  lang: string;
  /** a Greek sound's ladder id ('diphthong-ou', 'pair-gg'), or an English word in lower case */
  unit: string;
  /** the number of those readings in which a misread word holds the unit (a unit counts once a reading) */
  count: number;
}

/**
 * Where he is on the reading ladder of a language (src/data/repositories/ladder.ts, docs/reading-ladder.md): one row per language ('el', 'en'). The place itself
 * is worked out from the readings he has read well, so it is never kept twice; the row keeps what they cannot say.
 */
export interface LadderRow {
  /** the language of the list and of the readings: 'el' (public/data/ladder/el.json) or 'en' */
  lang: string;
  /** the ref of the verse the ladder last opened for him, whose panel says 'Number N of M on the ladder'; null when he is not on the ladder */
  showing: string | null;
  /** the verses he chose to skip for now, each with the time of the skip; they come back after he reads others well (src/data/readingLadder.ts SKIP_GAP) */
  skipped: { ref: string; at: number }[];
}

/**
 * Where he stands on a passage lesson of the approach (src/data/repositories/passageLessons.ts, docs/grammar.md 'Approaches'): one row per passage, keyed
 * 'passage:1jn.1.1-4' (src/approaches passageKey). `read` once he has read it, `passed` once he has shown he followed it; `score` is the share he got right (0 to 1) when he
 * passed, null when he only read it. A passed row is never taken back to read.
 */
export interface PassageLessonRow {
  key: string;
  state: 'read' | 'passed';
  /** when the state was set, ms since the epoch */
  when: number;
  score: number | null;
}

/**
 * One finished run of Drill it on one grammar idea (src/data/repositories/drillRuns.ts, docs/grammar.md 'Drill it, the engine'): the engine's DrillResult
 * (src/data/grammar/drillIt.ts) and the time it was kept. Every run is kept; the latest of an idea says where he stands on it now. The shapes are written out
 * here so db.ts imports no screen or engine (the worker's tsconfig reaches it).
 */
export interface DrillRunRow {
  id?: number;
  ideaId: string;
  /** when the run was kept, ms since the epoch */
  at: number;
  /** two unhinted rights in a row at the top step */
  proved: boolean;
  /** the highest step he holds (0 when he holds none, the top step when proved) */
  edgeStep: number;
  topStep: number;
  /** how the walk ended: 'proved', 'edge' or 'limit' */
  ended: 'proved' | 'edge' | 'limit';
  /** facets right at least once and not weak */
  strong: { id: string; label: string }[];
  /** facets missed at least once and right fewer than twice */
  weak: { id: string; label: string }[];
  /** every question asked, in order */
  answers: { step: number; facet: { id: string; label: string }; key: string; right: boolean; hinted: boolean }[];
}

/** A grammar term he marked I know this on its Grammar sheet ('conjunction'), kept so the word sheet shows it plain. */
export interface KnownTerm {
  /** the term, the key: a word of src/data/grammar-concepts.ts */
  term: string;
  /** when he marked it (ms since the epoch) */
  since: number;
}

export type GrammarLevelName = 'solid' | 'frontier' | 'notYet';

/** What set a grammar level: the placement, a review answer, the idea sheet, the tutor, a term he marked I know this, the right answers he gave on forms that use it (mw-hqd5bz.17), or a run of Drill it (mw-i7xe0n.3: 'Proved by drill'), or the idea that follows the one just proved (mw-i7xe0n.6: 'next'). */
export type GrammarLevelHow = 'placement' | 'review' | 'sheet' | 'tutor' | 'marked' | 'inferred' | 'drill' | 'next';

/** Where one grammar idea (src/data/grammar/ladder.ts) stands for him: solid, at the frontier, or not yet. One row per idea. */
export interface GrammarLevel {
  /** the idea's id: 'case-genitive' */
  id: string;
  level: GrammarLevelName;
  /** when it got this level (ms since the epoch) */
  since: number;
  how: GrammarLevelHow;
}

/**
 * One item on the back-off schedule (src/data/schedule.ts): a word today, anything he reviews later. The key is
 * {kind, id}: kind 'word' with the NFC headword as id, or another kind with its own ids.
 */
export interface Review {
  kind: string;
  id: string;
  /** the position on the steps of src/data/schedule.ts (0 is the shortest gap) */
  step: number;
  /** when it next comes up (ms since the epoch) */
  due: number;
  /** when it was last answered (ms since the epoch) */
  lastWhen: number;
  /** how many times it was answered wrong */
  lapses: number;
  /** rights in a row since it last moved up or was wrong; two move it up a step */
  rights: number;
  /** its last RECENT_ANSWERS answers, oldest first (mw-1vuvq6.6: the tutor notices a solid item he now slips on); not indexed, so a row kept before has none */
  recent?: Array<{ when: number; right: boolean }>;
}

/** One-off facts about the store, such as 'wordsSeeded'. */
export interface MetaRow {
  key: string;
  value: string;
}

/** A saved setting, such as the reader's 'readerView'. */
export interface SettingRow {
  key: string;
  value: string;
}

/** How many times he used one part of the app on one day: an event kind ('verse-selected'), 'screen:<route>' or 'chapter-changed'. Counts only. */
export interface UsageRow {
  /** '2026-10-01|verse-selected' */
  key: string;
  /** the local day, 'YYYY-MM-DD' */
  day: string;
  name: string;
  count: number;
}

/** A tip the tips grind offered (src/tips/): kept so its id is sent as shown next time, and so a card he has not answered is still there. */
export interface TipRow {
  /** the grind's slug, 'try-review' */
  id: string;
  title: string;
  body: string;
  /** the screen the tip's button opens, when it has one */
  action?: { label: string; screen: string };
  /** the local day it was shown, 'YYYY-MM-DD' */
  day: string;
  /** open: the card is up; acted: he tapped Show me; dismissed: Not now or Got it */
  status: 'open' | 'acted' | 'dismissed';
}

/** A list of Bible references he named and saved (src/data/repositories/verseLists.ts, the Verse lists screen #/lists, mw-9q8wp1.1). */
export interface VerseListRow {
  id: number;
  name: string;
  /** the references in the order saved, each a canonical OSIS string with an optional last verse: 'Rom.8.28', 'Ps.62.1-2', 'Ps.23' (src/lists/canonical.ts) */
  refs: string[];
  created: number;
  updated: number;
}

/** How a recall was taken: said aloud, typed, judged by the mill, or graded by him (I had it / Not yet). */
export type RecallHow = 'said' | 'typed' | 'mill' | 'self';

/** One time he recalled a memorized verse in one language (src/data/repositories/memorize.ts, the ONLY file that reads or writes the table): the evidence the schedule row does not keep. */
export interface RecallRow {
  id?: number;
  /** canonical reference: 'Rom.8.28' */
  ref: string;
  /** 'en' | 'el' | 'he' | 'weave' (src/memorize/languages.ts) */
  lang: string;
  when: number;
  /** the rung asked (src/memorize/rung.ts): the step's, 0..6 */
  rung: number;
  /** 0..1: the share of the target's words he had in order */
  score: number;
  /** the target's words he missed */
  missed: string[];
  /** every token that was asked, with the language it was asked in (a weave verse mixes English and Greek) */
  asked: Array<{ token: string; lang: string }>;
  /** days since the last recall of this verse in this language, 0 for the first */
  gap: number;
  how: RecallHow;
}

/** A sentence diagram the tutor drew of a verse or a passage, kept so it is drawn again with no ask (src/data/repositories/diagrams.ts, the ONLY file that reads or writes the table; src/diagram/fetchDiagram.ts, mw-souyao.2). */
export interface DiagramRow {
  /** the unit as the screen names it: 'Colossians 3:1', 'Colossians 3:1-2' */
  ref: string;
  /** the mode it is diagrammed in: its words are the English chunks', the Greek words or the pieces of the Hebrew words */
  lang: 'english' | 'greek' | 'hebrew';
  /** the sentence-diagram grind's version (grinds/sentence-diagram.json versions): a later grind's diagrams are another row */
  version: string;
  /** the tree (src/diagram/types.ts Diagram), checked by validateDiagram before it was kept */
  diagram: Diagram;
  /** when it was kept (epoch ms) */
  at: number;
}

/** A reading set he keeps (src/data/repositories/readingSets.ts, the ONLY file that reads or writes the table; src/reader/readingSets.ts, mw-9ji6ek0.23): the reading he chose in each variant unit.
 *  The built-in sets (Byzantine, NA, ECM) are rules and have no row; Mine (id 'mine') and the sets he names do. */
export interface ReadingSetRow {
  id: string;
  name: string;
  /** a unit's key (`rev 3:2 ἔμελλες ἀποβάλλειν`, src/reader/readingSets.ts unitKey) -> the index of the reading in the unit's `alts`, -1 for the text's own */
  choices: Record<string, number>;
  /** a set started under NA or ECM reads that set's reading in a unit it has no choice for; absent: the text's own */
  from?: 'na' | 'ecm';
}

/** A place in the Bible as History keeps it (src/history/journey.ts is generic in it). Written out here, not imported: data is below every feature (eslint-rules/layers.js). */
export interface HistoryPlace {
  book: string;
  chapter: number;
  verse?: number;
}

/** One time he was on a stop: the chapter, when it began, how long it lasted (ms) and whether it was listened to. */
export interface HistoryVisit {
  chapter: HistoryPlace;
  start: number;
  length: number;
  listened: boolean;
  /** heard while he was elsewhere in the app */
  away?: true;
  /** the first heading of its chapter, kept when that is not the chapter of the stop's place */
  heading?: string;
}

/** A stop of History: src/history/journey.ts's Stop<HistoryPlace>, the same shape (tests/unit/history-store.test.ts holds them together). */
export interface HistoryStop {
  id: string;
  place: HistoryPlace;
  heading?: string;
  parent?: string;
  ahead?: string;
  /** the verse he left from to come here, where the Reader knew it */
  from?: HistoryPlace;
  /** where in its chapter he was when he last left it: the verse at the top and how far below the top it began (px), with Turn pages the page, and the verse he left from when it was in view (not indexed) */
  left?: { chapter: HistoryPlace; verse: number; offset: number; page?: number; pages?: number; named?: number };
  means: 'reference' | 'search' | 'picker' | 'plan' | 'talk' | 'go-to' | 'back' | 'other';
  visits: HistoryVisit[];
}

/** A stop as its row: `last` is when he was last there, indexed to read a window of time (src/data/repositories/stops.ts, the ONLY file that reads or writes the table). */
export interface StopRow extends HistoryStop {
  last: number;
}

// Never edit an old version(): repeat the whole stores map on each bump with a '// vN:' comment
// (docs/pwa-best-practices.md section 15).
class LampasDB extends Dexie {
  words!: EntityTable<Word, 'lemma'>;
  meta!: EntityTable<MetaRow, 'key'>;
  settings!: EntityTable<SettingRow, 'key'>;
  results!: EntityTable<TestResult, 'id'>;
  answers!: EntityTable<TutorAnswer, 'id'>;
  talks!: EntityTable<TalkTurn, 'id'>;
  drills!: EntityTable<DrillResult, 'id'>;
  readings!: EntityTable<VerseReading, 'ref'>;
  grammarKnown!: EntityTable<KnownTerm, 'term'>;
  reviews!: EntityTable<Review, 'kind' | 'id'>;
  grammarLevels!: EntityTable<GrammarLevel, 'id'>;
  usage!: EntityTable<UsageRow, 'key'>;
  tips!: EntityTable<TipRow, 'id'>;
  talkPictures!: EntityTable<TalkPicture, 'id'>;
  shares!: EntityTable<ShareRow, 'id'>;
  requests!: EntityTable<RequestRow, 'txid'>;
  readingHistory!: EntityTable<ReadingRecord, 'id'>;
  missTally!: EntityTable<MissCount, 'lang' | 'unit'>;
  ladder!: EntityTable<LadderRow, 'lang'>;
  drillRuns!: EntityTable<DrillRunRow, 'id'>;
  passageLessons!: EntityTable<PassageLessonRow, 'key'>;
  pictureRefs!: EntityTable<PictureRefsRow, 'hash'>;
  talkSummaries!: EntityTable<TalkSummaryRow, 'ref'>;
  library!: EntityTable<LibraryRow, 'id'>;
  exportRows!: EntityTable<ExportedRow, 'resource'>;
  verseLists!: EntityTable<VerseListRow, 'id'>;
  recalls!: EntityTable<RecallRow, 'id'>;
  diagrams!: EntityTable<DiagramRow, 'ref' | 'lang' | 'version'>;
  readingSets!: EntityTable<ReadingSetRow, 'id'>;
  stops!: EntityTable<StopRow, 'id'>;

  constructor() {
    super('lampas');
    // v1: no stores yet; the reading, licence and progress stories add theirs.
    this.version(1).stores({});
    // v2: the words he knows (key lemma; lesson and state to list them; *lemmas to find one by lexicon lemma), and meta.
    this.version(2).stores({ words: 'lemma, lesson, state, *lemmas', meta: 'key' });
    // v3: settings he chooses (key, value), such as the reader's English | Greek view.
    this.version(3).stores({ words: 'lemma, lesson, state, *lemmas', meta: 'key', settings: 'key' });
    // v4: the Quick test's answers {lemma, when, right}; [lemma+when] reads one word's answers in order.
    this.version(4).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
    });
    // v5: the tutor's answers {ref, question, answer, words, when}; [ref+when] reads one verse's answers in order.
    this.version(5).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
    });
    // v6: the turns of a Bible talk {ref, q, a, words, when}; [ref+when] reads one conversation's turns in order.
    this.version(6).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
    });
    // v7: the Parsing drill's steps {lemma, step, when, right}; [lemma+step] reads one word's answers to one step.
    this.version(7).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
    });
    // v8: the last reading check of each verse {ref, verdict, words, note, when}, one row per verse (key ref).
    this.version(8).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
    });
    // v9: the grammar terms he knows {term, since}, one row per term (key term).
    this.version(9).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
    });
    // v10: the back-off schedule {kind, id, step, due, lastWhen, lapses, rights}, one row per item (key [kind+id]); due finds what is due.
    this.version(10).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
    });
    // v11: where each grammar idea stands {id, level, since, how}, one row per idea (key id); level finds the solid ones.
    this.version(11).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
    });
    // v12: how often he used each part of the app, a row per day and name {key 'day|name', day, name, count}; counts only (src/tips/).
    this.version(12).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
    });
    // v13: the tips he was shown {id key, title, body, action?, day, status}; status finds the card still open.
    this.version(13).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
    });
    // v14: the pictures he sent with a turn of a Bible talk {turnId, place, bytes, mime, name}; turnId finds a turn's pictures.
    this.version(14).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
    });
    // v15: the share waiting to be placed {id key, createdAt, text?, files}, written by the service worker (src/share/target.ts).
    this.version(15).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
    });
    // v16: the requests he sent to the factory {txid key, kind, summary?, text?, app_version, sentAt, status}, written by src/services/feedback.ts.
    this.version(16).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
    });
    // v17: every reading check {id, ref, lang, verdict, words, at}, newest found by [lang+at]; and the tally of the sounds or words he misreads {lang, unit, count}, one row per language and unit (key [lang+unit]).
    this.version(17).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
    });
    // v18: where he is on the reading ladder of each language {lang key, showing, skipped}.
    this.version(18).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
    });
    // v19: every finished run of Drill it {id, ideaId, at, proved, edgeStep, topStep, ended, strong, weak, answers}, found by idea or by time.
    this.version(19).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
    });
    // v20: same tables. The rows of the letters, sounds and marks ideas (grammarLevels, the schedule rows of kind 'grammar', the 'grammarEvidence' setting) are kept per
    // pronunciation scheme under '<scheme>:<id>' (src/data/grammar/soundScope.ts); what he has proved so far was proved in Modern Greek, so those rows move there.
    this.version(20)
      .stores({
        words: 'lemma, lesson, state, *lemmas',
        meta: 'key',
        settings: 'key',
        results: '++id, [lemma+when]',
        answers: '++id, [ref+when]',
        talks: '++id, [ref+when]',
        drills: '++id, lemma, [lemma+step]',
        readings: 'ref',
        grammarKnown: 'term',
        reviews: '[kind+id], due, kind',
        grammarLevels: 'id, level',
        usage: 'key, day, name',
        tips: 'id, status',
        talkPictures: '++id, turnId',
        shares: 'id, createdAt',
        requests: 'txid, sentAt, status',
        readingHistory: '++id, ref, [lang+at]',
        missTally: '[lang+unit], lang',
        ladder: 'lang',
        drillRuns: '++id, ideaId, at',
      })
      .upgrade(async (tx) => {
        const levels = tx.table<GrammarLevel, string>('grammarLevels');
        const moved = (await levels.toArray()).filter((row) => legacyStoredId(row.id) !== row.id);
        await levels.bulkDelete(moved.map((row) => row.id));
        await levels.bulkPut(moved.map((row) => ({ ...row, id: legacyStoredId(row.id) })));
        const reviews = tx.table<Review, [string, string]>('reviews');
        const owed = (await reviews.where('kind').equals('grammar').toArray()).filter((row) => legacyStoredId(row.id) !== row.id);
        await reviews.bulkDelete(owed.map((row) => [row.kind, row.id] as [string, string]));
        await reviews.bulkPut(owed.map((row) => ({ ...row, id: legacyStoredId(row.id) })));
        const settings = tx.table<{ key: string; value: unknown }, string>('settings');
        const evidence = await settings.get('grammarEvidence');
        if (typeof evidence?.value === 'string') {
          try {
            const kept = JSON.parse(evidence.value) as Record<string, unknown>;
            await settings.put({ key: 'grammarEvidence', value: JSON.stringify(Object.fromEntries(Object.entries(kept).map(([id, e]) => [legacyStoredId(id), e]))) });
          } catch {
            // Not evidence: leave it for getEvidence to start again.
          }
        }
      });
    // v21: same tables. One idea at the frontier at a time (mw-i7xe0n.6): where more than one idea (not a letter, pair or breathing, which are items of a group) was
    // frontier, the one changed most recently stays and the others go back to not yet; their rows, schedule rows and drill runs are kept.
    this.version(21)
      .stores({
        words: 'lemma, lesson, state, *lemmas',
        meta: 'key',
        settings: 'key',
        results: '++id, [lemma+when]',
        answers: '++id, [ref+when]',
        talks: '++id, [ref+when]',
        drills: '++id, lemma, [lemma+step]',
        readings: 'ref',
        grammarKnown: 'term',
        reviews: '[kind+id], due, kind',
        grammarLevels: 'id, level',
        usage: 'key, day, name',
        tips: 'id, status',
        talkPictures: '++id, turnId',
        shares: 'id, createdAt',
        requests: 'txid, sentAt, status',
        readingHistory: '++id, ref, [lang+at]',
        missTally: '[lang+unit], lang',
        ladder: 'lang',
        drillRuns: '++id, ideaId, at',
      })
      .upgrade(async (tx) => {
        const levels = tx.table<GrammarLevel, string>('grammarLevels');
        const learning = (await levels.where('level').equals('frontier').toArray()).filter((row) => !isItemId(plainIdOf(row.id)));
        if (learning.length < 2) return;
        const keep = learning.reduce((latest, row) => (row.since > latest.since ? row : latest));
        await levels.bulkPut(learning.filter((row) => row !== keep).map((row) => ({ ...row, level: 'notYet' as const })));
      });
    // v22: same tables. A word's gloss kept in a source form ('spirit/breath: spirit' from the lexicon, 'dat: in, by, with' from the old seed) is
    // cleaned as every gloss now comes in (src/data/gloss.ts, mw-5r3p30.384); nothing else about the word changes.
    this.version(22)
      .stores({
        words: 'lemma, lesson, state, *lemmas',
        meta: 'key',
        settings: 'key',
        results: '++id, [lemma+when]',
        answers: '++id, [ref+when]',
        talks: '++id, [ref+when]',
        drills: '++id, lemma, [lemma+step]',
        readings: 'ref',
        grammarKnown: 'term',
        reviews: '[kind+id], due, kind',
        grammarLevels: 'id, level',
        usage: 'key, day, name',
        tips: 'id, status',
        talkPictures: '++id, turnId',
        shares: 'id, createdAt',
        requests: 'txid, sentAt, status',
        readingHistory: '++id, ref, [lang+at]',
        missTally: '[lang+unit], lang',
        ladder: 'lang',
        drillRuns: '++id, ideaId, at',
      })
      .upgrade(async (tx) => {
        await tx
          .table<Word, string>('words')
          .toCollection()
          .modify((word) => {
            if (typeof word.gloss === 'string') word.gloss = cleanGloss(word.gloss);
          });
      });
    // v23: a passage lesson of the approach (src/approaches, mw-z370x5.1) {key, state read | passed, when, score}; every other table as it was.
    this.version(23).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
    });
    // v24: the references found in a shared picture {hash, at, found} (src/data/repositories/pictureRefs.ts, mw-5r3p30.695); every other table as it was.
    this.version(24).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
    });
    // v25: the running summary of each talk {ref, summary, covered, when} (src/data/repositories/talks.ts, mw-5r3p30.700); every other table as it was.
    this.version(25).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
      talkSummaries: 'ref',
    });

    // v26: his shelf, one row per book he has touched {id, kind, state, since} (src/data/repositories/library.ts, mw-rfjjzd.3); every other table as it was.
    this.version(26).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
      talkSummaries: 'ref',
      library: 'id, kind',
    });

    // v27: the Logos list he imported, one row per book of it {resource, type, title, series, languages, refs, matched} (src/data/repositories/library.ts, mw-rfjjzd.6); every other table as it was.
    this.version(27).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
      talkSummaries: 'ref',
      library: 'id, kind',
      exportRows: 'resource',
    });

    // v28: his lists of Bible references {id, name, refs, created, updated} (src/data/repositories/verseLists.ts, mw-9q8wp1.1); every other table as it was.
    this.version(28).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
      talkSummaries: 'ref',
      library: 'id, kind',
      exportRows: 'resource',
      verseLists: '++id, created',
    });

    // v29: same tables. A word taught before 0.1.419 is stored with the gloss it had ('to come/go'); it gets the aorist note every gloss now comes in with
    // (src/data/irregular-aorists.ts withAoristNote, mw-bsf54t.12) so Review and the word list read as the word sheet does. A word with no gloss yet stays
    // without one (addWordToLearn fills it); withAoristNote leaves a gloss that already has its note as it is. The words table is the only one that keeps a gloss.
    this.version(29)
      .stores({
        words: 'lemma, lesson, state, *lemmas',
        meta: 'key',
        settings: 'key',
        results: '++id, [lemma+when]',
        answers: '++id, [ref+when]',
        talks: '++id, [ref+when]',
        drills: '++id, lemma, [lemma+step]',
        readings: 'ref',
        grammarKnown: 'term',
        reviews: '[kind+id], due, kind',
        grammarLevels: 'id, level',
        usage: 'key, day, name',
        tips: 'id, status',
        talkPictures: '++id, turnId',
        shares: 'id, createdAt',
        requests: 'txid, sentAt, status',
        readingHistory: '++id, ref, [lang+at]',
        missTally: '[lang+unit], lang',
        ladder: 'lang',
        drillRuns: '++id, ideaId, at',
        passageLessons: 'key, state',
        pictureRefs: 'hash, at',
        talkSummaries: 'ref',
        library: 'id, kind',
        exportRows: 'resource',
        verseLists: '++id, created',
      })
      .upgrade(async (tx) => {
        await tx
          .table<Word, string>('words')
          .toCollection()
          .modify((word) => {
            if (typeof word.gloss === 'string' && word.gloss !== '') word.gloss = withAoristNote(word.lemma, word.gloss);
          });
      });

    // v30: recalls `++id, [ref+lang], when`, every time he recalled a memorized verse (repositories/memorize.ts, mw-fu7dqf.4); the schedule rows of those verses are kind 'verse' in reviews; every other table as it was.
    this.version(30).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
      talkSummaries: 'ref',
      library: 'id, kind',
      exportRows: 'resource',
      verseLists: '++id, created',
      recalls: '++id, [ref+lang], when',
    });

    // v31: diagrams `[ref+lang+version]`, the sentence diagram the tutor drew of each verse or passage in each mode {ref, lang, version, diagram, at} (repositories/diagrams.ts, mw-souyao.2); every other table as it was.
    this.version(31).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
      talkSummaries: 'ref',
      library: 'id, kind',
      exportRows: 'resource',
      verseLists: '++id, created',
      recalls: '++id, [ref+lang], when',
      diagrams: '[ref+lang+version]',
    });

    // v32: same tables. Every stored word is Greek until now; the upgrade stamps each `lang: 'grc'` (a Hebrew word of the list, mw-gdcyf98.16, says 'hbo'). `lang` is not indexed.
    this.version(32)
      .stores({
        words: 'lemma, lesson, state, *lemmas',
        meta: 'key',
        settings: 'key',
        results: '++id, [lemma+when]',
        answers: '++id, [ref+when]',
        talks: '++id, [ref+when]',
        drills: '++id, lemma, [lemma+step]',
        readings: 'ref',
        grammarKnown: 'term',
        reviews: '[kind+id], due, kind',
        grammarLevels: 'id, level',
        usage: 'key, day, name',
        tips: 'id, status',
        talkPictures: '++id, turnId',
        shares: 'id, createdAt',
        requests: 'txid, sentAt, status',
        readingHistory: '++id, ref, [lang+at]',
        missTally: '[lang+unit], lang',
        ladder: 'lang',
        drillRuns: '++id, ideaId, at',
        passageLessons: 'key, state',
        pictureRefs: 'hash, at',
        talkSummaries: 'ref',
        library: 'id, kind',
        exportRows: 'resource',
        verseLists: '++id, created',
        recalls: '++id, [ref+lang], when',
        diagrams: '[ref+lang+version]',
      })
      .upgrade(async (tx) => {
        await tx
          .table<Word, string>('words')
          .toCollection()
          .modify((word) => {
            word.lang = 'grc';
          });
      });

    // v33: readingSets `id`, the reading sets he keeps {id, name, choices: unit key -> reading index, from?}, repositories/readingSets.ts, mw-9ji6ek0.23; the set in force is db.settings 'readingSet' (default 'byzantine'). The other tables are as v32.
    this.version(33).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
      talkSummaries: 'ref',
      library: 'id, kind',
      exportRows: 'resource',
      verseLists: '++id, created',
      recalls: '++id, [ref+lang], when',
      diagrams: '[ref+lang+version]',
      readingSets: 'id',
    });

    // v34: same tables. A word he saved before 0.7.19 sits under a compound lemma ('Ἕλλην=Ἕλλην'); the upgrade rewrites every stored lemma and every key built from one
    // to the part before '=', merging a row that meets one under the plain lemma (src/data/compoundLemma.ts, mw-5r3p30.868).
    this.version(34)
      .stores({
        words: 'lemma, lesson, state, *lemmas',
        meta: 'key',
        settings: 'key',
        results: '++id, [lemma+when]',
        answers: '++id, [ref+when]',
        talks: '++id, [ref+when]',
        drills: '++id, lemma, [lemma+step]',
        readings: 'ref',
        grammarKnown: 'term',
        reviews: '[kind+id], due, kind',
        grammarLevels: 'id, level',
        usage: 'key, day, name',
        tips: 'id, status',
        talkPictures: '++id, turnId',
        shares: 'id, createdAt',
        requests: 'txid, sentAt, status',
        readingHistory: '++id, ref, [lang+at]',
        missTally: '[lang+unit], lang',
        ladder: 'lang',
        drillRuns: '++id, ideaId, at',
        passageLessons: 'key, state',
        pictureRefs: 'hash, at',
        talkSummaries: 'ref',
        library: 'id, kind',
        exportRows: 'resource',
        verseLists: '++id, created',
        recalls: '++id, [ref+lang], when',
        diagrams: '[ref+lang+version]',
        readingSets: 'id',
      })
      .upgrade(moveCompoundLemmas);

    // v35: same tables. A verse learned from nothing in one sitting was due a step's gap out (90 days for step 7 of 7); the upgrade brings such a verse row to the day after it was
    // learned (src/data/firstSittingUpgrade.ts, mw-5r3p30.1200).
    this.version(35)
      .stores({
        words: 'lemma, lesson, state, *lemmas',
        meta: 'key',
        settings: 'key',
        results: '++id, [lemma+when]',
        answers: '++id, [ref+when]',
        talks: '++id, [ref+when]',
        drills: '++id, lemma, [lemma+step]',
        readings: 'ref',
        grammarKnown: 'term',
        reviews: '[kind+id], due, kind',
        grammarLevels: 'id, level',
        usage: 'key, day, name',
        tips: 'id, status',
        talkPictures: '++id, turnId',
        shares: 'id, createdAt',
        requests: 'txid, sentAt, status',
        readingHistory: '++id, ref, [lang+at]',
        missTally: '[lang+unit], lang',
        ladder: 'lang',
        drillRuns: '++id, ideaId, at',
        passageLessons: 'key, state',
        pictureRefs: 'hash, at',
        talkSummaries: 'ref',
        library: 'id, kind',
        exportRows: 'resource',
        verseLists: '++id, created',
        recalls: '++id, [ref+lang], when',
        diagrams: '[ref+lang+version]',
        readingSets: 'id',
      })
      .upgrade(async (tx) => {
        await holdFirstSittings(tx);
      });

    // v36: stops `id, last`, History's stops, each with its visits (repositories/stops.ts, mw-fi2wq9i.1); every other table as it was.
    this.version(36).stores({
      words: 'lemma, lesson, state, *lemmas',
      meta: 'key',
      settings: 'key',
      results: '++id, [lemma+when]',
      answers: '++id, [ref+when]',
      talks: '++id, [ref+when]',
      drills: '++id, lemma, [lemma+step]',
      readings: 'ref',
      grammarKnown: 'term',
      reviews: '[kind+id], due, kind',
      grammarLevels: 'id, level',
      usage: 'key, day, name',
      tips: 'id, status',
      talkPictures: '++id, turnId',
      shares: 'id, createdAt',
      requests: 'txid, sentAt, status',
      readingHistory: '++id, ref, [lang+at]',
      missTally: '[lang+unit], lang',
      ladder: 'lang',
      drillRuns: '++id, ideaId, at',
      passageLessons: 'key, state',
      pictureRefs: 'hash, at',
      talkSummaries: 'ref',
      library: 'id, kind',
      exportRows: 'resource',
      verseLists: '++id, created',
      recalls: '++id, [ref+lang], when',
      diagrams: '[ref+lang+version]',
      readingSets: 'id',
      stops: 'id, last',
    });
  }
}

export const db = new LampasDB();
// An upgrade waits on an older tab that still holds the database: the screens say so (src/data/dbBlocked.ts) instead of waiting in silence; it ends when that tab lets go.
db.on('blocked', () => setDbBlocked(true));
db.on('ready', () => setDbBlocked(false));
