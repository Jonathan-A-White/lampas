// src/reader/split/TextDock.tsx — the body of a text in the Reader's dock (mw-5r3p30.1130, docs/design/reader-split.md 'A text pane'): the chosen text's verses of the open chapter, set as the Reader sets the passage
// (mw-fnvjof.17.407): his Layout (a verse to a line, or the verses run on in paragraphs with a small raised number), his Section headings (the passage's own, at the verse each stands at: the Septuagint has none of its
// own) and his Verse numbers (Jewish) apply to it, as do the text size, face and theme, which are the page's. Each verse is in one plain view (no weave, no Variants braces, no reading highlight), drawn by the Reader's
// own VerseText so a tap on a word opens the word sheet it opens, over both panes. The rows are the passage's sequence (splitPairing.ts): a passage verse the text lacks is a muted row at its place ('15 · Not in
// the Septuagint'), so nothing is ever blank. A verse number is a button that brings the passage to that verse.
// Each row carries Lampas's verse number (data-dock-verse), which is what the Link follows; a dock verse with no Lampas number (data-dock-extra) is drawn with its own number alone.
import { Fragment, useMemo, type ReactNode } from 'react';
import type { Chapter } from '../../data/chapter';
import { DEFAULT_LAYOUT } from '../../layout/layouts';
import type { ReadingLayout, SectionHeadings } from '../../data/repositories';
import { ShownNumber } from '../ChapterText';
import { raisedNumberClass, wideNumber } from '../raisedNumber';
import { septuagintGapsSetting } from '../../settings/definitions/septuagintGaps';
import { verseNumbersSetting } from '../../settings/definitions/verseNumbers';
import { useSetting } from '../../settings/store';
import { isSeptuagint } from '../septuagint';
import { VerseNumberingProvider, hasHebrewNumbers } from '../verseNumbering';
import { rowAttrs } from '../sourceText';
import { textClass } from '../textClass';
import { VerseText } from '../VerseText';
import { isPoetryShown } from '../poetryText';
import type { Lookup } from '../../WordSheet';
import { dockBlocks, pairVerses, type DockRow, type PassageMarks } from './splitPairing';
import { notInText, splitTextView, type SplitTextKey } from './splitTexts';

const NUMBER = 'inline-block min-h-(--lp-tap) min-w-(--lp-tap) pe-1 text-start align-baseline font-sans text-sm font-semibold leading-(--lp-tap) text-muted';
/** A Septuagint verse whose English chunk is paired to no Greek word: a tap on it opens nothing (the Reader's Verse view does the same) */
const stay = (): void => undefined;

export function TextDock({ text, book, lampasChapter, chapter, passage, onLook, onNumber, layout = DEFAULT_LAYOUT, headings = 'off', marks }: {
  text: SplitTextKey;
  /** Lampas's book code and the chapter the Reader has open */
  book: string;
  lampasChapter: number;
  /** the dock's text in that chapter */
  chapter: Chapter;
  /** the passage's verses, Lampas's numbers */
  passage: readonly number[];
  onLook(lookup: Lookup, chapter: Chapter): void;
  /** a tap on a dock verse's number: the passage goes to Lampas's verse `n`; absent while the dock is in another chapter than the passage (the Link off), when a verse number goes nowhere */
  onNumber?(n: number): void;
  /** his Layout (Settings > Reading): a verse to a line, or the verses of a paragraph run on with a small raised number; the Reader's own value */
  layout?: ReadingLayout;
  /** his Section headings: drawn above the verse each stands at when On */
  headings?: SectionHeadings;
  /** the passage's own headings and paragraph starts by Lampas's verse (passageMarks): the dock's text is set under them and in them; absent while the dock is in another chapter than the passage, when each verse's own are used */
  marks?: PassageMarks;
}): ReactNode {
  const { view, source } = splitTextView(text, book);
  const septuagint = isSeptuagint(chapter);
  // Show manuscript gaps governs Brenton's brackets in the dock's English as it does in the chapter (mw-u2w5klk.348)
  const gapsOn = useSetting(septuagintGapsSetting) === 'on';
  const gaps = septuagint ? gapsOn : undefined;
  // Verse numbers: Jewish numbers an Old Testament verse of a chapter that is not the Septuagint's by the Hebrew Bible's, in the dock as in the passage (src/reader/verseNumbering.ts)
  const jewish = useSetting(verseNumbersSetting) === 'jewish';
  const hebrewNumbers = useMemo(() => (jewish && !septuagint && hasHebrewNumbers(book, lampasChapter, chapter.verses.map((v) => v.n)) ? { book, chapter: lampasChapter } : null), [jewish, septuagint, book, lampasChapter, chapter]);
  const rows = pairVerses(passage, chapter.verses, book, lampasChapter);
  const blocks = dockBlocks(rows, book, lampasChapter, layout, marks);
  const mirrored = source === 'hbo' && view === 'greek';
  const greekChapter = septuagint ? chapter.chapter : undefined;
  const missing = (row: Extract<DockRow, { kind: 'missing' }>) => (
    <p key={`m${row.lampas}`} data-dock-verse={row.lampas} data-dock-missing="" lang="en" className="mb-1 rounded-xl px-2 py-2 font-sans text-base leading-(--lp-leading) text-muted">
      {row.lampas} · {notInText(text)}
    </p>
  );
  const number = (row: Extract<DockRow, { kind: 'verse' }>, className: string, children: ReactNode) => (
    <button type="button" data-verse-number aria-label={`Verse ${row.lampas ?? row.verse.n}`} disabled={row.lampas === null || !onNumber} onClick={() => row.lampas !== null && onNumber?.(row.lampas)} className={className}>
      {children}
    </button>
  );
  /** a verse to a line: its number a button before it */
  const line = (row: Extract<DockRow, { kind: 'verse' }>) => {
    const poetic = isPoetryShown(row.verse, view, null);
    return (
      <div
        key={`v${row.verse.n}`}
        data-stanza={poetic && row.verse.p === 1 ? '' : undefined}
        data-dock-verse={row.lampas ?? undefined}
        data-dock-extra={row.lampas === null ? '' : undefined}
        {...rowAttrs(view, source)}
        className={`mb-1 break-words rounded-xl px-2 leading-(--lp-leading) ${poetic ? 'flex items-baseline' : ''} ${textClass(view, source)}`}
      >
        {number(row, `${NUMBER} ${poetic ? 'shrink-0' : ''}`, <ShownNumber verse={row.verse} septuagint={greekChapter} />)}
        <VerseText verse={row.verse} view={view} source={source} gaps={gaps} woven={null} onLook={(lookup) => onLook(lookup, chapter)} onUnlinked={septuagint ? stay : undefined} poetry />
      </div>
    );
  };
  /** the verses of a paragraph run on, each number small and raised (ParagraphView's) */
  const paragraph = (block: DockRows) => (
    <p key={`p${block[0].kind === 'verse' ? block[0].verse.n : block[0].lampas}`} data-dock-paragraph {...rowAttrs(view, source)} className={`mb-2 break-words px-2 leading-(--lp-leading) ${textClass(view, source)}`}>
      {block.map((row) => {
        if (row.kind === 'missing') return null;
        const poetic = isPoetryShown(row.verse, view, null);
        const wide = wideNumber(row.verse, greekChapter);
        const raised = (
          <span className={wide ? 'whitespace-nowrap' : undefined}>
            {number(
              row,
              raisedNumberClass(wide, row.verse.through !== undefined),
              <sup className="text-xs font-semibold text-muted">
                <ShownNumber verse={row.verse} septuagint={greekChapter} />
              </sup>,
            )}
            {/* a wide label keeps its verse's first word on its line (mw-u2w5klk.303) */}
            {wide ? '\u2060' : null}
          </span>
        );
        return (
          <span key={`v${row.verse.n}`} data-dock-verse={row.lampas ?? undefined} data-dock-extra={row.lampas === null ? '' : undefined} className={`rounded-xl ${poetic ? 'block' : ''}`}>
            {poetic ? null : raised}
            <VerseText verse={row.verse} view={view} source={source} gaps={gaps} woven={null} onLook={(lookup) => onLook(lookup, chapter)} onUnlinked={septuagint ? stay : undefined} poetry lead={poetic ? raised : undefined} />
          </span>
        );
      })}
    </p>
  );
  return (
    <VerseNumberingProvider value={hebrewNumbers}>
      <div data-dock-text={text} data-dock-place={`${book}/${lampasChapter}`} data-dock-layout={layout} className="px-1 pt-2">
        {blocks.map((block) => {
          const first = block.rows[0];
          return (
            <Fragment key={first.kind === 'missing' ? `m${first.lampas}` : `v${first.verse.n}`}>
              {headings === 'on' && block.heading ? (
                <h2 data-dock-heading lang="en" className={`mb-1 mt-5 px-2 font-sans text-lg font-semibold leading-snug text-accent ${mirrored ? 'text-right' : 'text-left'}`}>
                  {block.heading}
                </h2>
              ) : null}
              {first.kind === 'missing' ? missing(first) : layout === 'paragraph' ? paragraph(block.rows) : line(first)}
            </Fragment>
          );
        })}
      </div>
    </VerseNumberingProvider>
  );
}

type DockRows = DockRow[];
