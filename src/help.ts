// src/help.ts — what Help says (mw-5r3p30.823, his A on mw-5r3p30.821): the app's own notes as a short list of pieces, one line each, each a page of a few lines. The notes used to stand on the
// Preface (src/preface.ts), which keeps only the texts we chose. Plain words, no promise beyond what the app does; a page is under HELP_MAX_WORDS words so it fits a phone screen, and a
// paragraph is under 400 characters because the tutor is told each one as a screen fact (src/tutor/screen.ts FACT_VALUE_MAX).

import { LISTED_HINTS } from './tips/hints';
import { DOOR_BACK_LINE } from './tutor/doorHidden';

export interface HelpPage {
  /** the address: #/help?page=<id> */
  id: string;
  /** the name on the list and over the page */
  title: string;
  /** the one line under the name on the list */
  line: string;
  /** the page: a few short paragraphs */
  body: string[];
  /** a button at the page's foot: its name and the screen it opens */
  opens?: { label: string; route: 'lessons' };
}

/** The most pieces the list holds, and the most words a page holds. */
export const HELP_MAX_PAGES = 13;
export const HELP_MAX_WORDS = 120;

export const HELP_PAGES: HelpPage[] = [
  {
    id: 'reader',
    title: 'The Reader',
    line: 'Chapters, words and verses.',
    body: [
      'The title opens the chapter picker. A verse number opens the Verse view (Listen, Read it aloud, Practise, Share, Memorize); hold it to copy, drag for a range. A word opens its sheet.',
      'An Old Testament chapter reads in Hebrew, or with Old Testament in Greek (Septuagint) on, in Swete’s Greek with Brenton’s English. Its title gives both numberings: Psalms 23 (Greek 22); a book not ready stays Hebrew.',
      'Variants show where manuscripts differ. A variant’s sheet has Go deeper and Read this. The tutor explains it without ruling.',
      'English from the 2026 Greek marks, as RP 2026, where it differs.',
      'Settings, Cross-references adds small letters where other passages bear on a phrase.',
    ],
    opens: { label: 'Lessons on variant readings', route: 'lessons' },
  },
  {
    id: 'history',
    title: 'History',
    line: 'Where you have been, and the way back.',
    body: [
      'At the foot of the Reader, Back returns to the place you came from. Forward goes again to where you went back from. Hold Back for where this sitting began, or Forward for as far as you had gone. The clock between them opens your last few places; with History beside the passage, it shows where you are there.',
      'History, in Tools, has Places (Journey, a List you can search, Shelf) and your Talks with the tutor. Its three dots download it, bring a file in, pause or delete. After a delete, the tutor is not told the notes it wrote from History that name a deleted book; after Delete everything, none of them.',
      'The Menu’s Split, then History, sets it beside the passage, as the thread or the Shelf.',
    ],
  },
  {
    id: 'languages',
    title: 'Greek and Hebrew',
    line: 'How much you see.',
    body: [
      'Lampas opens in English; Settings, Which languages? chooses English only, Greek, Hebrew or both.',
      'Dials: How much Greek? and How much Hebrew?',
      'Below the dials, Old Testament in Greek (Septuagint) is Off to start, from Curious up; hold Hebrew or Greek in the header to flip it. The switch: English | Greek; from Dipping a toe, English | Weave | Greek; Weave aligns Swete’s Greek and Brenton’s English by chunk, with a note where they are not aligned.',
      'With it on, Memorize, Diagram, the Quick test, the Parsing drill and Review read a Septuagint chapter as Greek, and the frontier counts its words. The sentence Diagram works in English, Greek and Hebrew.',
    ],
  },
  {
    id: 'goal',
    title: 'Goal',
    line: 'Where you are and what to learn next.',
    body: [
      'Goal shows where you are on the grammar of the language you are learning. Choose a goal, and Learn next opens the lesson that brings you nearer to it.',
      'Optional on the Goal screen: a course in the standard symbols for the sounds of Greek (the IPA), and short lessons on the Hard sounds an English ear finds hard. Nothing else in Lampas needs them. A Try it step or Say it records you on the phone only and keeps no recording.',
    ],
  },
  {
    id: 'ladders',
    title: 'The ladders',
    line: 'Lessons and Drill it.',
    body: [
      'Grammar is a ladder of ideas, each with a lesson card. Drill it proves an idea only on questions you have not been asked before; when too few are left it says More questions are on their way, and proves nothing meanwhile.',
      'An idea you missed and then answer right is marked to confirm, and counts as known only when a new question on it is right; a miss returns it to missed.',
      'A lesson shows how a word is built, where a source says so. On a lesson’s sheet, the floating ? opens a talk about that lesson. When a drill ends, the tutor is told every question and answer.',
    ],
  },
  {
    id: 'words',
    title: 'Words',
    line: 'New words, Quick test, Parsing drill.',
    body: [
      'In Tools, Words lists the words you are learning. New words each day (from Learning on the dial) offers the commonest words of the chapter you do not have; Got it adds one.',
      'Where both languages are chosen, Words and Review show a Greek | Hebrew switch; the Quick test asks both, the Parsing drill the language you are in.',
      'A Septuagint word’s card says how Lampas read it, by one of five layers: the New Testament’s forms, the paradigm parser, agreement with neighbours, a model’s reading, or a guess. Sure, likely or unsure says how far to trust it. A dotted guess is never learned. See Greek and Hebrew.',
    ],
  },
  {
    id: 'review',
    title: 'Review',
    line: 'What is due, and Today.',
    body: [
      'In Tools, Review asks the words and ideas that are due; with both languages chosen it asks the side the switch is on. A word you pick right asks how well you knew it: Know it well moves it up a step at once, Kind of counts as a right, Don’t know brings it back tomorrow. Going on without a tap counts as Kind of.',
      'After a wrong answer, Study this links to what teaches it: the table, the lesson, the word; or Ask the tutor.',
      'Today lists what is due: Review, Memorize and more. The tutor is told what is on it, and can offer Open today’s drill.',
    ],
  },
  {
    id: 'paradigms',
    title: 'Paradigms',
    line: 'Tables of endings.',
    body: [
      'In Tools, Paradigms are tables of endings, opened as you learn the grammar. A table opened from a word’s sheet, or a Review ending card, can show that word’s own forms: This word | The pattern. Every form the New Testament uses is laid in its cells; a cell the text never uses says not in the NT, and a tap on a form opens the Reader there.',
      'From a Septuagint word, This word also lays the Septuagint’s forms, each cell saying if found in the Septuagint, the NT or both. With the Septuagint On, New Testament words do too.',
      'With Hebrew chosen, the list also has four Hebrew tables, drawn right to left.',
    ],
  },
  {
    id: 'memorize',
    title: 'Memorize',
    line: 'Learn a verse by heart.',
    body: [
      'A Memorize button on a verse, passage or verse-list row puts it on the schedule, in English or the verse’s language your dials allow. Memorize, in Tools, shows Due today with Start, and Your verses with the step each is on. With the Septuagint on (see Greek and Hebrew), an Old Testament verse is learned in Swete’s Greek.',
      'In a session, hold the bar to say the verse, or Type it. Verse lists, in Tools, holds your saved verses, with Memorize this list and Play all. Tick Follow along there and the Reader goes to each passage as it is read, on to the next book; Pause, Resume and Stop stay on screen.',
    ],
  },
  {
    id: 'tutor',
    title: 'The tutor',
    line: 'Ask about a verse, a word or a screen.',
    body: [
      'The floating ? on your hand’s side (Settings > Hand) asks the tutor about what is in front of you: hold to talk, type, or send a picture. Its changes have an Undo.',
      `Two fingers tapped on a screen put the ? away. ${DOOR_BACK_LINE} In the Reader they start immersive reading. Three fingers turn Hands-free on or off (Settings > Listening).`,
      'Settings > Conversations lists and searches your talks. The tutor reads History when asked, unless Tutor may see History is Off.',
    ],
  },
  {
    id: 'library',
    title: 'Your Logos library, maps and sermons',
    line: 'Books you own, maps and sermons.',
    body: [
      'If you own Logos, Your Logos library (in Tools) lists the books Lampas opens, each Off, On or Pinned; Import reads your list. On a verse, In Logos opens it in your Bible.',
      'Maps · N opens a verse’s maps. Timeline and Split dock; the name changes it; the Menu’s Split, or pulling the chapter line up, reopens it.',
      'Sermons · N lists sermons on the verse, then its chapter; videos play here, Spurgeon\'s read aloud, others open on the web. Online, it adds newer ones and a search.',
      'Map sources: Settings > Study resources; sermons: Settings > Study resources > Sermons > Sermon sources.',
    ],
  },
  {
    id: 'licence',
    title: 'The licence',
    line: 'Free to read; what a licence adds.',
    body: [
      'Lampas is free to read: the Greek, the English, the lessons and the quizzes need no licence. A licence unlocks the AI, which is the tutor and everything sent to it. Until a phone has one, Settings shows those options off, with “Needs a licence”.',
      'The Licence page has Get a licence: it is free, asks for an email and a phone (Twilio sends a code to each to prove them; Lampas keeps them only as scrambled fingerprints). A licence covers up to five devices: My devices lists them, each with Rename and Remove, and a new phone joins by Get a licence with the same phone number.',
    ],
  },
  {
    id: 'tips',
    title: 'Tips',
    line: 'The one-line tips, to read again.',
    body: [
      'A tip shows once on its screen until you tap Got it. Settings > Tips turns them off. All of them:',
      ...tipParagraphs(),
    ],
  },
];

/** The tips, as sentences in paragraphs of at most 400 characters (a paragraph the tutor is told is held to that): a new tip adds to the last paragraph, or starts the next. */
function tipParagraphs(): string[] {
  const out: string[] = [];
  for (const sentence of LISTED_HINTS.map((h) => `${h.text}.`)) {
    const last = out.length - 1;
    if (last >= 0 && out[last].length + 1 + sentence.length <= 380) out[last] += ` ${sentence}`;
    else out.push(sentence);
  }
  return out;
}

export const helpPageById = (id: string | null | undefined): HelpPage | undefined => HELP_PAGES.find((p) => p.id === id);

/** The words of a page, as the limit counts them: its name, its line and its paragraphs. */
export const wordsOf = (page: HelpPage): number => [page.title, page.line, ...page.body].join(' ').split(/\s+/).filter(Boolean).length;
