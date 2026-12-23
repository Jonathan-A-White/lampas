// src/events/kinds/reader.ts — the event kinds of the Reader, reading aloud, links and requests to the Reader. bus.ts composes AppEvent from every kinds file; docs/events.md lists each kind.
import type { TalkFocus } from '../../services/talk';
import type { SpeechLanguage } from '../../speech/languages';

export type ReaderEvent =
  /** `verse` is null when no verse is selected any more (the same verse tapped again, or the reader left) */
  | { kind: 'verse-selected'; chapter: number; verse: number | null }
  /** the Reader shows this chapter (it opens, or he chose another in the picker); `book` is the code public/data/index.json has */
  | { kind: 'chapter-opened'; book: string; chapter: number }
  | { kind: 'verse-reading'; chapter: number; verse: number }
  | { kind: 'reading-stopped' }
  | { kind: 'word-tapped'; strongs: string; verse: number }
  /** a long press on a word of the reader said that word alone, in its own language */
  | { kind: 'word-spoken'; text: string; language: SpeechLanguage; verse: number | null }
  /** another screen asks the Reader, as it opens on `chapter` and `verse`, to show the Ask box holding `question` (action
   * 'ask') or to open the Talk sheet (action 'talk'); `id` counts up, so the Reader can tell a request it has not met */
  | { kind: 'reader-requested'; id: number; action: 'ask'; book: string; chapter: number; verse: number; question: string }
  | { kind: 'reader-requested'; id: number; action: 'talk'; book: string; chapter: number; verse: number }
  /** the Quick test's Ask the tutor: the Talk sheet on `verse`, the first question `question` sent with `focus` (a QuizFocus: the word, the question, his answers) */
  | { kind: 'reader-requested'; id: number; action: 'word'; book: string; chapter: number; verse: number; question: string; focus: TalkFocus }
  /** the tutor took him to `chapter` of `book` (mw-5r3p30.172, the answer's `go`): the Reader shows the one-line notice 'Opened <title>' as it opens */
  | { kind: 'reader-requested'; id: number; action: 'opened'; book: string; chapter: number }
  /** Choose a book's Go to, or a ref= link to a verse or range (mw-5r3p30.1025), took him to `verse` of `chapter` of `book` (mw-5r3p30.678): the Reader opens on the chapter with that verse brought to the top of
   * the reading area, no Verse view. `heading`: a section heading directly above the verse is brought to the top with it (a link; Go to brings the verse alone). `back`: an arrow at the foot
   * took him back to where he left (mw-fi2wq9i.4): the verse stands `offset` px below the top of the box as it did, or with Turn pages the page `page` of `pages` is shown, and the verse `glow` glows (none
   * named: the first that begins in view) */
  | { kind: 'reader-requested'; id: number; action: 'verse'; book: string; chapter: number; verse: number; heading?: true; back?: { offset?: number; page?: number; pages?: number; glow?: number } }
  /** a link in the address was resolved (src/nav/linkRequest.ts): the reader opens on `chapter` of `book` (`verse` is the verse the link named, null: none; it is brought to the top, not selected), the one-line
   * `notice` that says what was asked for when it is not what is shown, and, for a word link, the `word` whose sheet opens over it; `id` counts up, so the
   * Reader can tell a link it has not met */
  | {
      kind: 'link-opened';
      id: number;
      book: string;
      chapter: number;
      verse: number | null;
      notice: string | null;
      word: { lemma: string; strongs: string; gloss: string } | null;
    };
