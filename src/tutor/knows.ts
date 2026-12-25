// src/tutor/knows.ts — what each grind is told (mw-5r3p30.242, VISION.md 'The tutor'): the Governor's rule is that the tutor always knows the app's
// current state where it could change what it says, and how far he has got. This is the table of it. For each grind: the settings and the parts of his
// progress its request carries (setting or part -> the request field that holds it) and, for every one it is not sent, the written reason.
// tests/unit/tutor-knows.test.ts fails when a registry setting that bears on speech, language, level, the quiz goal or his study way is in no grind's request
// without a reason here, when a new setting has no entry in BEARS_ON, and when a builder does not send what a row says. A new setting, or a new part of his
// progress, is classified here in the same story that makes it.
import { SOURCES } from '../maps/sources';
import { SOURCES as SERMON_SOURCES } from '../sermons/sources';
import { SOURCES as THEME_SOURCES } from '../themes/sources';
import { SETTINGS } from '../settings/registry';

/**
 * The settings of the settings store that are kept out of the registry (like Hand, src/settings/hand.ts), each with the written reason the tutor is not told of it: the registry is what the tutor
 * reads and changes, and its Settings request and the bible-talk instructions are full. All six of the Reader split's are here (mw-5r3p30.1129.1, .2, mw-5r3p30.1130, mw-fnvjof.17.317.2): whether the dock is open, the share of the box it
 * takes, the map it holds, the text it holds, the Link and whether it holds the timeline. The Bible talk is not yet told what is beside the passage: the instructions of bible-talk sit at their byte room (grinds/bible-talk.instructions), so telling it is a story of its own.
 * tests/unit/tutor-knows.test.ts holds that every key here is declared once, is in no registry, and has its reason.
 */
export const NOT_IN_THE_REGISTRY: Readonly<Record<string, string>> = {
  readerSplit: 'Whether a dock stands below the passage is a layout he chooses in place (Split on a map, Close on the dock); the tutor cannot open or close the split for him, and it is not yet told what the dock holds (mw-5r3p30.1130 brings the second text and tells it then).',
  splitMap: 'Which map the dock holds is what he opened with Split on that map, kept so a reload brings it back; the tutor cannot dock or change a map for him, and is not yet told which map stands beside the passage (mw-5r3p30.1130 tells it with the second text).',
  splitText: 'Which text the dock holds beside the passage (Hebrew, English, the Septuagint\'s Greek or English) is what he chose with Split on the Verse view or the dock\'s name, kept so a reload brings it back; the tutor cannot dock a text for him, and is not yet told which text stands beside the passage (the instructions of bible-talk have no room).',
  splitLink: 'Whether the passage and the dock keep to the same verse as either scrolls is the Link button on the dock\'s row, on until he turns it off; it changes nothing the tutor says, and the tutor cannot press it for him.',
  splitTimeline: 'Whether the dock holds the timeline (the dated events and lives under the passage) is what he chose with Timeline on the Split sheet, kept so a reload brings it back; the tutor cannot dock the timeline for him, and is not yet told that it stands beside the passage (the instructions of bible-talk have no room).',
  splitHistory: 'Whether the dock holds History (the thread of where he has been, or the Shelf) is what he chose with History on the Split sheet, kept so a reload brings it back; the tutor cannot dock it for him, and what it may be told of where he has been is its own switch (mw-fi2wq9i.11).',
  splitSize: 'How tall he dragged the dock is a layout he sets with his thumb, in place; it changes nothing the tutor says, and the tutor cannot move the divider for him.',
};

export const GRINDS = ['bible-talk', 'verse-read', 'tips'] as const;
export type GrindKind = (typeof GRINDS)[number];

/** What a setting bears on: the five that can change an answer, or `screen` for one that only changes how the app looks or what it offers. */
export type Bearing = 'speech' | 'language' | 'level' | 'quizGoal' | 'studyWay' | 'screen';

/** Every setting of the registry by key, and what it bears on. */
export const BEARS_ON: Readonly<Record<string, Bearing>> = {
  theme: 'screen',
  font: 'screen',
  textSize: 'screen',
  layout: 'screen',
  readingMode: 'screen',
  chapterButtons: 'screen',
  verseNumbers: 'screen',
  bookOrder: 'screen',
  variants: 'screen',
  variantWitnesses: 'screen',
  variantLessonsOffer: 'screen',
  crossRefs: 'screen',
  // whether the tutor may read History when it asks (the fact `visited`, mw-fi2wq9i.11): what it may look up, not what he knows. Bible-talk is told it with every setting.
  historyTutor: 'screen',
  rp2026English: 'screen',
  septuagint: 'screen',
  septuagintGaps: 'screen',
  copyReference: 'screen',
  copyNumbers: 'screen',
  copyLink: 'screen',
  sectionHeadings: 'screen',
  immersiveReader: 'screen',
  immersiveHint: 'screen',
  tips: 'screen',
  'resource.strongs': 'screen',
  // which map sources the Maps door and the tutor's map list draw on: what the app offers, not what he knows (one switch per source in src/maps/sources, mw-zbjgn3r.6)
  ...Object.fromEntries(SOURCES.map((source) => [`maps.${source.id}`, 'screen' as const])),
  // which theme lists the Verse view's sheet names a verse's topics from and finds the sermons on the same theme by: what the app offers on a sheet, not what he knows or how the tutor answers (one switch per source in src/themes/sources, mw-qtu3zvz.4)
  ...Object.fromEntries(THEME_SOURCES.map((source) => [`themes.${source.id}`, 'screen' as const])),
  // which sermon lists the Sermons door and its sheet draw on: what the app offers on a sheet, not what he knows or how the tutor answers (one switch per source in src/sermons/sources, mw-qtu3zvz.3)
  ...Object.fromEntries(SERMON_SOURCES.map((source) => [`sermons.${source.id}`, 'screen' as const])),
  'resource.logos': 'screen', // also gives a tapped English word its Look it up in Logos row (Webster's 1828): an offer on a sheet, it changes no answer
  logosBible: 'screen',
  audioBible: 'screen',
  readingPlan: 'screen',
  dailyReview: 'screen',
  dailyMemorize: 'screen',
  dailyPlan: 'screen',
  dailyPsalms: 'screen',
  dailyDevotional: 'screen',
  devotional: 'screen',
  devotionalDraw: 'screen',
  devotionalLogos: 'screen',
  'slot.midday.on': 'screen',
  'slot.midday.choice': 'screen',
  'slot.evening.on': 'screen',
  'slot.evening.choice': 'screen',
  todaysDevotional: 'screen',
  dailyTicks: 'screen',
  greekKeyboard: 'screen',
  hebrewKeyboard: 'screen',
  readSpan: 'speech',
  readTutor: 'speech',
  readLessons: 'speech',
  // whether the app is run by voice and the screen left alone, and the mic mark shows: the answer is the same either way (mw-rl10piw.5)
  handsFree: 'screen',
  // how long a silence ends a spoken command: the answer is the same whatever it is (mw-rl10piw.9)
  handsFreePause: 'screen',
  // whose microphone Hands-free listens on: the answer is the same either way (mw-fnvjof.17.479)
  handsFreeMic: 'screen',
  talk: 'screen',
  send: 'screen',
  bibleVoice: 'speech',
  englishVoice: 'speech',
  greekVoice: 'speech',
  englishRate: 'speech',
  greekRate: 'speech',
  hebrewVoice: 'speech',
  hebrewRate: 'speech',
  greekPronunciation: 'speech',
  hebrewPronunciation: 'speech',
  pronunciation: 'speech',
  // only which of the pronunciation rows is drawn: the schemes it leaves are sent as greekPronunciation and hebrewPronunciation
  pronunciationSeparate: 'screen',
  englishAccent: 'speech',
  // only whether the Goal screen offers the optional IPA lesson: the tutor answers the same either way
  ipaLesson: 'screen',
  hebrewDepth: 'language',
  languages: 'level',
  greekInterest: 'level',
  hebrewInterest: 'level',
  weave: 'level',
  weaveGrammar: 'level',
  weaveOrder: 'screen',
  newWordsADay: 'level',
  pickerGrammar: 'level',
  grammarMove: 'level',
  // which cells a paradigm table shows: what the table screen offers, not what he knows (mw-irpgqi.3: the table's own Ask the tutor tells the tutor the table, the mode, the cell he is on and the word he came from, as screen facts and the paradigm focus)
  paradigmExtent: 'screen',
  goal: 'level',
  grammarApproach: 'level',
  handwritingDrills: 'screen',
  quizGoal: 'quizGoal',
};

/** The parts of his progress besides the settings (the study way is a list of lines he kept, not a setting). */
export const PROGRESS: Readonly<Record<string, string>> = {
  words: 'which words are solid, being learned, new today or due (src/data/learnerSummary.ts)',
  // the Hebrew parts of his progress (mw-gdcyf98.22): told, with the Greek beside them where both are chosen, in the `learner` line, the Greek line unchanged for a Greek-only reader
  hebrewWords: 'which Hebrew words are solid, being learned or new today, for a reader who chose Hebrew (the Hebrew part of src/data/learnerSummary.ts; his solid Hebrew words are among solid_words too)',
  hebrewLadder: 'where he stands on the Hebrew grammar ladder: the ideas known, the one he is learning and the next (ladderFor(\'hbo\'), the Hebrew part of src/data/learnerSummary.ts)',
  hebrewReading: 'where he stands on the Hebrew reading ladder: the next verse and how many he has read well (src/data/readingLadder.ts, the Hebrew part of src/data/learnerSummary.ts)',
  hebrewRust: 'how long since he last met a Hebrew word or idea (src/data/learnerRusty.ts hebrewRustDays); the rusty Hebrew items are among `rusty`, their ids in Hebrew letters or starting \'he-\'',
  grammar: 'where his grammar stands, his goal, the approach and the move (src/data/grammar/learnerGrammar.ts)',
  profile: 'who he is as a student (src/data/learnerProfile.ts, Settings > About you)',
  memory: 'what Lampas remembers of him: the index and the notes named for the place, word and screen (src/data/learnerMemory.ts, Settings > Memory)',
  requests: 'what became of the things he asked the factory for (src/data/requestsForTutor.ts)',
  studyWay: 'the lines he kept about how the tutor quizzes him (src/data/repositories/studyWay.ts)',
  rusty: 'the solid words and ideas he now slips on or has not met for a long while (src/data/rusty.ts, src/data/learnerRusty.ts)',
  works: 'his Logos shelf: the pinned books, the commentaries covering the chapter, and for a question about a form or a reading the grammars and Greek texts, chosen by the place (src/resources/tutorLinks.ts worksForTutor, src/data/repositories/library.ts)',
  maps: 'the maps of the passage the talk holds, as the tutor may link them: the chapter\'s maps with the places the held verse or range names (src/maps/forTutor.ts, Bible Mapper through src/maps)',
  sermons: 'the sermons of the passage the talk holds, as the tutor may link or narrow them: the sheet\'s own rows for the verse (else the chapter) and those on the same theme, at most 12, with the verse\'s themes, at most 6 (src/sermons/forTutor.ts, the free index through src/sermons)',
  variants: "the variant units set in the verses the talk holds, while Settings > Variants is on: each reading in Greek and English with its witness spelled out, the chapter's count, and which reading he is reading under the reading set in force (src/tutor/variantFacts.ts)",
  today: "the items behind the Reader's chip 'Today · N of M', each with its title and whether he ticked it (src/data/learnerToday.ts)",
  history: 'where he has been in his Bible, with when and how long (the fact `visited`, src/history/tutorFact.ts): read only when an answer asks for it, and told as off while Settings > Tutor may see History is Off',
};

export interface GrindKnows {
  /** a setting key -> the request field (a dotted path) that carries it */
  settings: Record<string, string>;
  /** a part of his progress (a key of PROGRESS) -> the request field that carries it */
  progress: Record<string, string>;
  /** a setting or part of progress the request does not carry -> why it does not change this grind's answer (at least a sentence) */
  notSent: Record<string, string>;
}

const bearingKeys = Object.entries(BEARS_ON)
  .filter(([, on]) => on !== 'screen')
  .map(([key]) => key);
/** every key of the registry, each at `settings.<key>` */
const everySetting = Object.fromEntries(SETTINGS.map((s) => [s.key, `settings.${s.key}`]));
/** the tips grind is told by key which settings he has changed and which never, not their values */
const byName = Object.fromEntries(bearingKeys.map((key) => [key, 'summary.settings_changed']));

const READ_LESSONS = 'Whether a lesson reads itself aloud when it opens is a reading control; it changes nothing the answer says.';
const BIBLE_VOICE = 'Which voice reads the Bible aloud (a recording or the phone) changes how a verse is heard, never what a verdict on one reading says. Recording on Wi-Fi only is the start: David plays on Wi-Fi, the phone voice on mobile data (a one-time notice, and one question whether to play David over data at about 1.4 MB a minute), and where David has not recorded a book yet the phone voice reads.';
const SPOKEN_LATER = 'It changes how loud or fast the answer is heard, never what it says.';
const FAMILY_SET_BOTH = 'Pronunciation sets greekPronunciation and hebrewPronunciation together; what it left them at is what the request carries, so it is not sent a second time.';
const NO_QUIZ = 'The quiz is the Bible talk\'s Quiz me mode alone; this grind never quizzes him.';

export const TUTOR_KNOWS: Readonly<Record<GrindKind, GrindKnows>> = {
  'bible-talk': {
    // currentSettings(): what every registry setting holds now, in `settings`; the pronunciation also has its own field the sound questions use (mw-5r3p30.241)
    // each dial is also its own field, greek_interest and hebrew_interest, with the step's name and the one step above it: all an offer may name, the chapter's language picking
    // which (mw-3ased2.3, mw-gdcyf98.3). The languages he reads is sent in `settings` (everySetting). The text of an Old Testament chapter goes under `hebrew` with `hebrew_words` (mw-gdcyf98.18),
    // from the Hebrew dial's Curious up; at Just English the request holds the English alone, and `hebrew_interest` tells the tutor why. `settings.hebrewDepth` is how it writes a Hebrew word.
    settings: { ...everySetting, greekPronunciation: 'pronunciation', greekInterest: 'greek_interest', hebrewInterest: 'hebrew_interest' },
    progress: { words: 'solid_words', hebrewWords: 'learner', hebrewLadder: 'learner', hebrewReading: 'learner', hebrewRust: 'learner', grammar: 'learner_grammar', profile: 'learner_profile', memory: 'memory', requests: 'requests', studyWay: 'study_way', rusty: 'rusty', today: 'today', works: 'works', maps: 'maps', sermons: 'sermons', variants: 'variants', history: 'asked' },
    notSent: {},
  },
  'verse-read': {
    settings: {
      greekPronunciation: 'pronunciation',
      englishAccent: 'english_accent',
      goal: 'learner_grammar.goal',
      pickerGrammar: 'learner_grammar.picker_level',
      grammarApproach: 'learner_grammar.approach',
    },
    progress: { words: 'learner', hebrewWords: 'learner', hebrewLadder: 'learner', hebrewReading: 'learner', hebrewRust: 'learner', grammar: 'learner_grammar', profile: 'learner_profile', memory: 'memory' },
    notSent: {
      readSpan: 'Where the header\'s Play stops (Play to) has no part in the verdict on one verse he read.',
      readLessons: READ_LESSONS,
      readTutor: 'The verdict is written to be safe to speak whether or not it is read aloud to him (no words the voice mispronounces).',
      bibleVoice: BIBLE_VOICE,
      englishVoice: SPOKEN_LATER,
      greekVoice: SPOKEN_LATER,
      hebrewVoice: SPOKEN_LATER,
      englishRate: SPOKEN_LATER,
      greekRate: SPOKEN_LATER,
      hebrewRate: SPOKEN_LATER,
      pronunciation: FAMILY_SET_BOTH,
      hebrewPronunciation: 'A reading verdict is about English or Greek and never respells a Hebrew word.',
      hebrewDepth: 'A reading verdict is about English or Greek and never writes a Hebrew word.',
      weave: 'What the Reader weaves into the English has no part in the verdict on a reading of the verse as it is.',
      weaveGrammar: 'What the Reader weaves into the English has no part in the verdict on a reading of the verse as it is.',
      newWordsADay: 'The pace of new words has no part in the verdict on a reading.',
      greekInterest: 'How much Greek he wants in the app is for the talk and the asks to meet him at; a verdict on one reading is about that reading.',
      hebrewInterest: 'How much Hebrew he wants in the app is for the talk and the asks to meet him at; a verdict on one reading is about that reading.',
      languages: 'Which languages he reads is for the talk and the asks to meet him at; a verdict on one reading is about that reading.',
      grammarMove: 'The level move is the Bible talk\'s offer; learner_grammar.picker_level is the level it left.',
      quizGoal: NO_QUIZ,
      studyWay: NO_QUIZ,
      requests: 'What became of his requests to the factory has no part in the verdict on a reading.',
      rusty: 'A verdict on one reading is about that reading; what he has gone rusty on in his words and grammar is for the talk and the asks to name.',
      today: 'A verdict on one reading is about that reading; what is on his Today list is for the Bible talk to name and to offer to open.',
      works: 'A verdict on one reading is about that reading as he said it; the books of his Logos shelf have no part in it, and the verdict links nothing.',
      maps: 'A verdict on one reading is about that reading as he said it; the maps of its chapter have no part in it, and the verdict links nothing.',
      sermons: 'A verdict on one reading is about that reading as he said it; the sermons preached on its chapter have no part in it, and the verdict links nothing.',
      variants: 'A verdict on one reading is about that reading as he said it; the variant readings of the manuscripts have no part in it.',
      history: 'A verdict on one reading is about that reading as he said it; where he has been in his Bible has no part in it.',
    },
  },
  tips: {
    // the summary names, by key, the settings he has changed and the ones he never has (src/tips/summary.ts); a tip is about the app's features, never a sound
    settings: { ...byName, goal: 'learner_grammar.goal', pickerGrammar: 'learner_grammar.picker_level', grammarApproach: 'learner_grammar.approach' },
    progress: { words: 'learner', hebrewWords: 'learner', hebrewLadder: 'learner', hebrewReading: 'learner', hebrewRust: 'learner', grammar: 'learner_grammar', profile: 'learner_profile', memory: 'memory' },
    notSent: {
      requests: 'A tip is about what he has not yet tried in the app; his requests to the factory are not a feature to try.',
      studyWay: 'A tip may point at My study way through screens_never; the lines he kept change nothing a tip says.',
      rusty: 'A tip is about a feature he has not tried; rust in his words and ideas is the talk\'s to name and to offer to move back.',
      today: 'A tip is about a feature he has not tried; what is on his Today list is the Bible talk\'s to name and to offer to open.',
      works: 'A tip is about a feature he has not tried; which books his Logos shelf holds is for the talk and the asks to speak of.',
      maps: 'A tip is about a feature he has not tried; which maps a chapter has is for the Bible talk to name and to link.',
      sermons: 'A tip is about a feature he has not tried; which sermons a passage has is for the Bible talk to name and to link.',
      variants: 'A tip is about a feature he has not tried; which variants a verse has is for the Bible talk to explain.',
      history: 'A tip is about a feature he has not tried; where he has been is for the Bible talk to look up when he asks.',
    },
  },
};
