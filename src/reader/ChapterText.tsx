// src/reader/ChapterText.tsx — how a chapter's verses are drawn: a verse to a line, a paragraph, a section heading, a passage
// (moved as is from src/Reader.tsx, module map R1a).
import { useEffect, useRef } from 'react';
import type { SourceLanguage, Verse } from '../data/chapter';
import type { ReaderView } from '../data/repositories';
import type { Passage } from '../data/passage';
import type { WovenVerse } from '../data/weave';
import { blocksOf, type ReadingLayout } from '../layout/layouts';
import { VersePlay } from '../speech/ReadControls';
import type { Lookup } from '../WordSheet';
import { READING_CLASS, textClass } from './textClass';
import { VerseNumber, VerseText, type VerseProps } from './VerseText';
import { isOrdered, rowAttrs } from './sourceText';
import { isPoetryShown } from './poetryText';
import { septuagintNumber } from './septuagint';
import { useShownNumber } from './verseNumbering';
import { NO_SELECT, useLongPress } from '../ui/longPress';
import type { ChosenUnit } from './chosenReading';
import type { ShownUnit } from './variants';

/** The number of a verse of a Septuagint chapter (`septuagint` is the Greek chapter's number): Lampas's verse, and the Greek chapter and verse in small beside it where they differ ('1 (22:1)'). */
export function ShownNumber({ verse, septuagint }: { verse: Verse; septuagint?: number }) {
  // Verse numbers: Jewish (src/reader/verseNumbering.ts): an Old Testament verse of the Reader's chapter is drawn by its Hebrew number
  const hebrew = useShownNumber(verse.n);
  if (septuagint === undefined) return <>{hebrew}</>;
  const { shown, greek } = septuagintNumber(verse, septuagint);
  return (
    <>
      {shown}
      {greek ? (
        <>
          {' '}
          <span data-greek-number className="text-xs font-medium">
            ({greek})
          </span>
        </>
      ) : null}
    </>
  );
}

/** Verse by verse: one verse per line, its number a button before it (a tap opens the Verse view, src/VerseView.tsx). */
export function VerseLine(props: VerseProps) {
  const { verse, view, source = 'grc', woven, selected, reading, onSelect, onCopy, onPlay } = props;
  // an Old Testament chapter's rows run right to left in the Hebrew view and in a weave laid out in the Hebrew order; the number and the play button follow the row's direction
  const row = rowAttrs(view, source, isOrdered([woven]));
  // a verse the table sets as poetry is drawn in its lines (mw-5r3p30.1164): the number stands beside them at the first line's baseline and the lines hang beside it, the play button ends the last line
  const poetic = isPoetryShown(verse, view, woven);
  const play = <VersePlay playing={reading} onPlay={onPlay} className="align-baseline font-sans" />;
  return (
    <p
      data-verse={verse.n}
      data-selected={selected}
      data-reading={reading || undefined}
      data-stanza={poetic && verse.p === 1 && verse.h === undefined ? '' : undefined}
      {...row}
      className={`mb-1 break-words rounded-xl px-2 leading-(--lp-leading) ${poetic ? 'flex items-baseline' : ''} ${reading ? READING_CLASS : selected ? 'bg-accent/15' : ''} ${textClass(view, source)}`}
    >
      {/* a Septuagint row's number box holds a range of two-digit verses ('15-16', englishRows) and a clear space after it, in the number's own em so Large text keeps it; every row of the chapter has it, so the text starts at one x (mw-u2w5klk.329) */}
      <VerseNumber
        n={verse.n}
        to={verse.to}
        selected={selected}
        onSelect={onSelect}
        onCopy={onCopy}
        className={`inline-block min-h-(--lp-tap) ${props.septuagint !== undefined ? 'min-w-[max(var(--lp-tap),4.5em)]' : 'min-w-(--lp-tap)'} pe-1 text-start align-baseline font-sans text-sm font-semibold leading-(--lp-tap) text-muted ${poetic ? 'shrink-0' : ''}`}
      >
        <ShownNumber verse={verse} septuagint={props.septuagint} />
      </VerseNumber>
      <VerseText {...props} poetry onUnlinked={props.septuagint !== undefined ? onSelect : undefined} trail={poetic ? play : undefined} />
      {poetic ? null : play}
    </p>
  );
}

/** Paragraph: the verses of one MSB paragraph run on, each number a small superscript. The button is still 44 px square
 * (its side margins pull the neighbours back in), and a verse is still selected by its number. The play button of a
 * verse shows only while it is selected, so a paragraph reads as running text. */
export function ParagraphView({ verses, view, source = 'grc', septuagint, gaps, woven, selected, reading, onSelect, onCopy, onPlay, onLook, variantsOf, chosenOf, onVariant, onRp }: {
  verses: Verse[];
  /** the chapter is Swete's Septuagint: this is the Greek chapter's number (VerseProps.septuagint) */
  septuagint?: number;
  /** Show manuscript gaps is On (VerseProps.gaps) */
  gaps?: boolean;
  view: ReaderView;
  source?: SourceLanguage;
  woven: (WovenVerse | null)[];
  selected: number | null;
  /** the verse being read aloud */
  reading: number | null;
  onSelect: (n: number) => void;
  onCopy?: (n: number) => void;
  onPlay: (n: number) => void;
  onLook: (lookup: Lookup) => void;
  /** the variant units the Reader shows in verse `n` (src/reader/variants.ts) */
  variantsOf?: (n: number) => readonly ShownUnit[] | undefined;
  /** the units of verse `n` with a reading laid in place (src/reader/chosenReading.ts) */
  chosenOf?: (n: number) => readonly ChosenUnit[] | undefined;
  onVariant?: (shown: ShownUnit) => void;
  /** a tap on the 'RP 2026' mark (src/reader/Rp2026Mark.tsx) */
  onRp?: (key: string) => void;
}) {
  return (
    <p data-paragraph {...rowAttrs(view, source, isOrdered(woven))} className={`mb-2 break-words px-2 leading-(--lp-leading) ${textClass(view, source)}`}>
      {verses.map((verse, i) => {
        // a label with the Greek number beside it ('1 (22:1)') or a range ('15-16', a row englishRows folded: mw-u2w5klk.329) is wider than the 44 px box the -mx-3 pull-in is made for (a bare number leaves slack on each side): pulled in, the verse's words would start under it (mw-u2w5klk.279)
        const wide = septuagint !== undefined && (septuagintNumber(verse, septuagint).greek !== undefined || verse.through !== undefined);
        // a verse the table sets as poetry is drawn in its lines (mw-5r3p30.1164): its number stands at the start of its first line and the play button at the end of its last
        const poetic = isPoetryShown(verse, view, woven[i]);
        const number = (
          <span className={wide ? 'whitespace-nowrap' : undefined}>
          <VerseNumber
            n={verse.n}
            to={verse.to}
            selected={selected === verse.n}
            onSelect={() => onSelect(verse.n)}
            onCopy={onCopy ? () => onCopy(verse.n) : undefined}
            className={`${wide ? `${verse.through !== undefined ? 'me-2 px-2' : 'me-1 px-1'} whitespace-nowrap` : '-mx-3'} inline-block min-h-(--lp-tap) min-w-(--lp-tap) text-center align-baseline font-sans leading-(--lp-tap)`}
          >
            <sup className="text-xs font-semibold text-muted">
              <ShownNumber verse={verse} septuagint={septuagint} />
            </sup>
          </VerseNumber>
          {/* a wide label keeps its verse's first word on its line: the nowrap span holds the label and a word joiner, which forbids a break before the first word (mw-u2w5klk.303) */}
          {wide ? '\u2060' : null}
          </span>
        );
        const play = selected === verse.n || reading === verse.n ? <VersePlay playing={reading === verse.n} onPlay={() => onPlay(verse.n)} className="align-baseline font-sans" /> : null;
        return (
        <span key={verse.n} data-verse={verse.n} data-selected={selected === verse.n} data-reading={reading === verse.n || undefined} className={`rounded-xl ${poetic ? 'block' : ''} ${reading === verse.n ? READING_CLASS : selected === verse.n ? 'bg-accent/15' : ''}`}>
          {/* a label with the Greek number beside it ('1 (22:1)') or a range ('15-16', a row englishRows folded: mw-u2w5klk.329) is wider than the 44 px box the -mx-3 pull-in is made for (a bare number leaves slack on each side): pulled in, the verse's words would start under it (mw-u2w5klk.279) */}
          {poetic ? null : number}
          <VerseText verse={verse} view={view} source={source} gaps={gaps} woven={woven[i]} onLook={onLook} variants={variantsOf?.(verse.n)} chosen={chosenOf?.(verse.n)} onVariant={onVariant} onRp={onRp} onUnlinked={septuagint !== undefined ? () => onSelect(verse.n) : undefined} poetry lead={poetic ? number : undefined} trail={poetic ? play : undefined} />
          {poetic ? null : play}
        </span>
        );
      })}
    </p>
  );
}

/** A section heading: the MSB's own English, whichever view is on. The whole heading is a button that opens the Verse view for its passage (a hold copies it); its
 * padding (the heading's own side padding moved onto it, so it spans the whole width) and the negative margin that takes the vertical padding back keep the text where it was and give a thumb 44 px (`flow-root` keeps the margin inside). */
export function SectionHeading({ text, onOpen, onCopy, mirrored }: { text: string; onOpen: () => void; /** a hold copies the heading's passage (src/copy/useCopyHold.ts) */ onCopy?: () => void; /** the chapter runs right to left (the Hebrew view): the heading sits at the right edge, its English still left to right */ mirrored?: boolean }) {
  const press = useLongPress(onOpen, () => onCopy?.());
  return (
    <h2 data-heading lang="en" className="mb-1 mt-5 flow-root font-sans text-lg font-semibold leading-snug text-accent">
      <button
        type="button"
        {...(onCopy ? press : { onClick: onOpen })}
        className={`${onCopy ? NO_SELECT : ''} -my-2.5 block w-full rounded-lg px-2 py-2.5 active:bg-line ${mirrored ? 'text-right' : 'text-left'}`}
      >
        {text}
      </button>
    </h2>
  );
}

/** The verses of a passage for the Verse view, set in the Reader's own blocks (mw-5r3p30.499): under his Layout a paragraph of the MSB's own to a block, or a verse to a
 * block, each a [data-passage-text] with the Reader's face, size and leading, so src/index.css sets the book look and the weave's roomy lines block by block as it
 * does in the Reader. Each verse has a small number before it and the one being read is highlighted; the reading is followed down the box the view scrolls the
 * passage in (data-passage-box), by moving that box and nothing else. Each verse is the Reader's own VerseText, so the weave and the tappable words follow it. */
export function PassageText({ passage, view, source = 'grc', layout, wovenOf, reading, onLook, onRp, onUnlinked, septuagint, gaps }: {
  passage: Passage;
  view: ReaderView;
  /** the language of the chapter's own words: a Hebrew chapter's blocks are tagged he and run right to left in the source view, not el */
  source?: SourceLanguage;
  layout: ReadingLayout;
  wovenOf: (verse: Verse) => WovenVerse | null;
  reading: number | null;
  onLook: (lookup: Lookup) => void;
  /** a tap on the 'RP 2026' mark (src/reader/Rp2026Mark.tsx) */
  onRp?: (key: string) => void;
  /** what a tap on an English chunk paired to no Greek word does, for a Septuagint passage (VerseProps.onUnlinked) */
  onUnlinked?: () => void;
  /** the chapter is Swete's Septuagint and this is the number of its Greek chapter: each verse's number says Lampas's verse and the Greek one beside it, as the Reader's does (mw-u2w5klk.18) */
  septuagint?: number;
  /** Show manuscript gaps for a Septuagint passage (VerseProps.gaps): false drops Brenton's square brackets from the English, as the chapter does (mw-u2w5klk.348); absent, a text that is not the Septuagint */
  gaps?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = reading === null ? null : box.current?.querySelector<HTMLElement>(`[data-passage-verse="${reading}"]`);
    const scroller = el?.closest<HTMLElement>('[data-passage-box]');
    if (!el || !scroller) return;
    const inner = el.getBoundingClientRect();
    const outer = scroller.getBoundingClientRect();
    if (inner.top < outer.top || inner.bottom > outer.bottom) scroller.scrollTop += inner.top - outer.top - 8;
  }, [reading]);
  return (
    <div ref={box} data-passage={passage.first}>
      {blocksOf(passage.verses, layout).map((block) => (
        <p key={block[0].n} data-passage-text {...rowAttrs(view, source, isOrdered(passage.verses.map(wovenOf)))} className={`break-words leading-(--lp-leading) ${layout === 'paragraph' ? 'mb-2' : 'mb-1'} ${textClass(view, source)}`}>
          {block.map((verse) => {
            // a verse the table sets as poetry is drawn in its lines (mw-5r3p30.1164): its number stands at the start of its first line
            const woven = wovenOf(verse);
            const poetic = isPoetryShown(verse, view, woven);
            const number = (
              <sup data-passage-number className="mr-1 font-sans text-xs font-semibold leading-[0] text-muted"><ShownNumber verse={verse} septuagint={septuagint} /></sup>
            );
            return (
              <span key={verse.n} data-passage-verse={verse.n} data-reading={reading === verse.n || undefined} className={`rounded-xl ${poetic ? 'block' : ''} ${reading === verse.n ? READING_CLASS : ''}`}>
                {poetic ? null : number}
                <VerseText verse={verse} view={view} source={source} gaps={gaps} woven={woven} onLook={onLook} onRp={onRp} onUnlinked={onUnlinked} poetry lead={poetic ? number : undefined} />
              </span>
            );
          })}
        </p>
      ))}
    </div>
  );
}
