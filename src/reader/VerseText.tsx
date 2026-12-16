// src/reader/VerseText.tsx — how one verse's words are drawn (moved as is from src/Reader.tsx, module map R1a).
import { Fragment, useState, type MouseEvent, type ReactNode } from 'react';
import { type EnglishChunk, type GreekWord, type SourceLanguage, type Verse, englishRuns, isGuess } from '../data/chapter';
import type { ReaderView } from '../data/repositories';
import { besideOf, chunkText, drawnOrder, goneOf, straysOf, type StrayMarks, type WovenVerse } from '../data/weave';
import { NO_SELECT, useLongPress } from '../ui/longPress';
import type { SpeechLanguage } from '../speech/languages';
import type { Lookup } from '../WordSheet';
import { sourceAttrs, sourceFace, sourceSpeech } from './sourceText';
import { Rp2026Mark } from './Rp2026Mark';
import { VariantBrace } from './VariantBrace';
import { variantEnglishClass } from './englishSource';
import { chosenEnglish, chosenWords, OMISSION_MARK, type ChosenUnit } from './chosenReading';
import { chipOf, type BraceReading, type ShownUnit } from './variants';
import { NO_PLAN, planVariants, type Placement } from './variantPlan';
import { sayWord } from './sayWord';
import { variantLabel, variantLookup } from './variantWords';
import { wordAtPoint } from './tappedWord';
import { Tap, TAP_PAD } from './Tap';
import { linesShown } from './poetryText';
import type { PoetryLineSpan } from '../data/poetry';
import { EnglishText } from './YouMark';
import { chunkShown, englishOnlyOf, gapText, septuagintChunkLinked, septuagintVerseView, withoutMarks } from './septuagint';
import { EnglishOnlySheet, type EnglishOnly } from './EnglishOnlySheet';
import { useShownNumber } from './verseNumbering';
import { XrefLetter } from './XrefLetter';
import { cutChunk, lettersOf, type XrefLetterAt } from '../xrefs/letters';
import type { XrefGroup } from '../xrefs/load';
/** An English chunk with only the words the translators supplied in italics ('was' of 'was king'): [data-supplied]. */
function SuppliedText({ chunk, gaps, still }: { chunk: EnglishChunk; gaps?: boolean; still?: boolean }) {
  return (
    <>
      {englishRuns(chunk).map((run, i) => (
        <Fragment key={i}>
          {i > 0 ? ' ' : ''}
          {run.supplied ? (
            <i data-supplied className="italic">
              <EnglishText text={run.text} gaps={gaps} still={still} />
            </i>
          ) : (
            <EnglishText text={run.text} gaps={gaps} still={still} />
          )}
        </Fragment>
      ))}
    </>
  );
}

/** The button with a verse's number: a tap selects the verse (it opens its Verse view), a hold (half a second) copies the verse at once, licence or not, as a hold on a section heading
 * or the place line copies its passage or the chapter (`onCopy`, src/copy/useCopyHold.ts: useLongPress, the app's one hold). Talking about the verse is one tap away in the Verse view;
 * the Talk sheet's own bar is the hold-to-talk (mw-5r3p30.835). */
export function VerseNumber({ n, to, selected, onSelect, onCopy, className, children }: {
  n: number;
  /** the last verse of a Septuagint row englishRows folded (Verse.to): the button is named for the range, as its label reads '8-9' */
  to?: number;
  selected: boolean;
  onSelect: () => void;
  onCopy?: () => void;
  className: string;
  children: ReactNode;
}) {
  const press = useLongPress(onSelect, () => onCopy?.());
  // in Hebrew numbers the button is named by the number it shows ('Verse 3:19'); the verse it selects is Lampas's
  const shown = useShownNumber(n);
  return (
    <button
      type="button"
      {...press}
      data-verse-number
      aria-label={to !== undefined && to !== n ? `Verses ${n}-${to}` : `Verse ${shown}`}
      aria-pressed={selected}
      className={`${NO_SELECT} ${className}`}
    >
      {children}
    </button>
  );
}

export interface VerseProps {
  verse: Verse;
  view: ReaderView;
  /** the language of the chapter's own words, the source view's: Greek unless the chapter is Hebrew ('hbo') */
  source?: SourceLanguage;
  /** the chapter is Swete's Septuagint (src/reader/septuagint.ts) and this is the number of its Greek chapter: the verse number says Lampas's verse and the Greek one beside it (the Greek view is the Greek alone; Brenton's English is the English view, septuagintView) */
  septuagint?: number;
  /** per English chunk, the Greek words shown in its place or null, and the order the chunks are laid out in; null for the whole verse when the weave is off */
  woven: WovenVerse | null;
  selected: boolean;
  /** this verse is the one being read aloud */
  reading: boolean;
  onSelect: () => void;
  /** a hold on the verse's number copies the verse */
  onCopy?: () => void;
  onPlay: () => void;
  onLook: (lookup: Lookup) => void;
  /** the variant units of this verse the Reader shows (src/reader/variants.ts): their words are marked and a brace after them holds the other readings; absent, none */
  variants?: readonly ShownUnit[];
  /** a tap on a unit's brace */
  onVariant?: (shown: ShownUnit) => void;
  /** the units of this verse with a reading laid in place by the reading set in force (src/reader/chosenReading.ts): their words are the reading's, with a thin solid line under them, whether Variants is on or not */
  chosen?: readonly ChosenUnit[];
  /** a tap on the 'RP 2026' mark after English Lampas wrote for a place the 2026 Greek changes (src/data/rp2026English.ts, mw-9ji6ek0.33): the key of its entry; absent, the mark is not drawn */
  onRp?: (key: string) => void;
  /** Settings > Show manuscript gaps is On: the Greek view draws a Septuagint word as Swete printed it, with his lacuna brackets (`d`, src/reader/septuagint.ts gapText); absent or false, the bare `t` (mw-u2w5klk.280). Set for a Septuagint chapter only (false when Off): the English view then drops Brenton's square brackets too, keeping their words (chunkShown, mw-u2w5klk.331); absent, a text that is not the Septuagint, nothing is dropped */
  gaps?: boolean;
  /** given for a verse of the Septuagint only (mw-u2w5klk.278): its being given marks the verse as one: a tap on an English chunk paired to no Greek word (septuagintChunkLinked) opens VerseText's own small sheet (EnglishOnlySheet, mw-u2w5klk.349.67) in place of a word sheet, and the function is not called (it was what the Reader did with the verse until then: open the Verse view) */
  onUnlinked?: () => void;
  /** the cross-references of this verse while the letters are shown (mw-fnvjof.17.429): a letter before each phrase (src/reader/XrefLetter.tsx, placed by src/xrefs/letters.ts); absent, none. Given by the
   * Reader's passage alone: the split's dock, a card, the Verse view and Memorize draw no letter */
  xrefs?: VerseXrefs;
}

/** What VerseText needs to draw a verse's letters of cross-references. */
export interface VerseXrefs {
  /** the verse's groups, in the book file's order (src/xrefs/letters.ts groupsOf, septuagintGroups) */
  groups: readonly XrefGroup[];
  /** a verse of the Septuagint: all its groups under the one letter after the number */
  septuagint?: boolean;
  /** the group of these that is open, whose letter is filled and whose phrase is washed; null when none of this verse's is */
  open: number | null;
  /** a tap on a letter: the first group it opens, and the verse's letters as drawn (the list's sheet names each group by its letter, src/xrefs/letters.ts letterNames) */
  onOpen: (group: number, letters: readonly XrefLetterAt[]) => void;
  /** the verse's number is a paragraph's raised one, whose box reaches over the verse's first words (-mx-3): a letter that stands first starts past it */
  pulled?: boolean;
}

/** How a variant unit's words are drawn (mw-9ji6ek0.5): a dotted line under them in the accent, which reads in the light and the dark themes and leaves the word's own colour.
 * The line is the background of one span around the whole run of marked words (mw-9ji6ek0.13), a 2 px dot every 4 px: a dotted text-decoration starts its own pattern in each
 * word's span, and where two meet (the space after 'for ') the dots crowd into a dash. Each word stays its own tap target inside the run. The span's padding is under the line only
 * (an inline box's vertical padding costs the line nothing). */
const VARIANT_RUN =
  'pb-[0.1em] [background-image:linear-gradient(to_right,var(--color-accent)_50%,transparent_50%)] [background-size:4px_2px] [background-position:left_bottom] bg-repeat-x [box-decoration-break:clone]';

/** How a reading laid in place is marked (mw-9ji6ek0.24): a thin solid line in the accent under its words, the background of one span around the run like the dotted line (VARIANT_RUN) so it
 * stops at the last letter and does not cross the space the line stretches. */
const CHOSEN_RUN =
  'pb-[0.1em] [background-image:linear-gradient(var(--color-accent),var(--color-accent))] [background-size:100%_1px] [background-position:left_bottom] bg-no-repeat [box-decoration-break:clone]';

/** One thing drawn in a verse's row; a `run` one is under the variant line (VARIANT_RUN: 'variant') or the line of a reading in place (CHOSEN_RUN: 'chosen') with its marked neighbours of the
 * same kind, a brace or any other word ends the run.
 * A `run` one is a function of `bare`: the run's last word is drawn without its trailing space, which underRuns puts after the run's span (mw-9ji6ek0.28). */
interface Drawn {
  node: ReactNode | ((bare: boolean) => ReactNode) | null;
  run?: 'variant' | 'chosen' | 'rp';
  /** not a thing drawn but where a poetry line starts (PoetryLineSpan): the items after it, up to the next, are that line's */
  line?: PoetryLineSpan;
  /** a letter of cross-references, drawn once every item is placed (it is told whether it stands first in the verse) */
  xref?: XrefLetterAt;
}

/**
 * A verse of poetry in its lines (mw-5r3p30.1164): each line a block that starts at its own chunk, a line one level in (`data-indent` 1) and the deeper one two, a wrapped line hung under the first word of its line,
 * set ragged right whatever Immersive does (src/index.css [data-line]). A line that opens a block after others has `data-stanza`: the space of a stanza break.
 * The items before the first line mark (the braces at the start) belong to the first line.
 */
function PoetryLines({ lines, items, lead, trail }: { lines: readonly PoetryLineSpan[]; items: readonly Drawn[]; lead?: ReactNode; trail?: ReactNode }) {
  const drawn = lines.map(() => [] as Drawn[]);
  const before: Drawn[] = [];
  let at = -1;
  for (const item of items) {
    if (item.line) at = lines.indexOf(item.line);
    else (at < 0 ? before : drawn[at]).push(item);
  }
  drawn[0].unshift(...before);
  const intro = lines[0].indent === 0;
  return (
    <span data-text data-poetry className="block">
      {lines.map((line, k) => (
        <span key={line.from} data-line data-indent={line.indent} data-stanza={line.stanza && k > 0 && !(k === 1 && intro) ? '' : undefined} className="block">
          {k === 0 ? lead : null}
          {underRuns(drawn[k])}
          {k === lines.length - 1 ? trail : null}
        </span>
      ))}
    </span>
  );
}

/** The nodes of a row, the consecutive `run` ones of a kind wrapped in one span that draws the unit's one line. The space after the run's last word stands outside the span:
 * Immersive justifies, a line with a brace stretches its spaces, and a background under that space would be a line under nothing (mw-9ji6ek0.28). */
function underRuns(items: readonly Drawn[]): ReactNode[] {
  const out: ReactNode[] = [];
  let run: Drawn[] = [];
  const draw = (item: Drawn, bare: boolean): ReactNode => (typeof item.node === 'function' ? item.node(bare) : item.node);
  const close = () => {
    if (run.length) {
      const kind = run[0].run;
      const solid = kind === 'chosen' || kind === 'rp';
      out.push(
        <span key={`run${out.length}`} {...(kind === 'chosen' ? { 'data-chosen-run': '' } : kind === 'rp' ? { 'data-rp2026-run': '' } : { 'data-variant-run': '' })} className={solid ? CHOSEN_RUN : VARIANT_RUN}>
          {run.map((item, k) => draw(item, k === run.length - 1))}
        </span>,
        ' ',
      );
    }
    run = [];
  };
  for (const item of items) {
    if (item.run) {
      if (run.length && run[0].run !== item.run) close();
      run.push(item);
    } else {
      close();
      out.push(draw(item, false));
    }
  }
  close();
  return out;
}


/** An English run cut where the phrase of each letter in `here` begins inside it (src/xrefs/letters.ts cutChunk), each part with the letters that stand before it and where it starts in the run; a letter
 * whose place is not the start of a word of the run stands before the part it falls in. */
function partsOf(chunk: EnglishChunk, here: readonly XrefLetterAt[]): Array<{ chunk: EnglishChunk; from: number; lead: XrefLetterAt[] }> {
  const parts = [{ chunk, from: 0, lead: [] as XrefLetterAt[] }];
  const offsetOf = (l: XrefLetterAt): number => (l.at.kind === 'chunk' ? l.at.offset : 0);
  for (const letter of [...here].sort((a, b) => offsetOf(a) - offsetOf(b))) {
    const at = offsetOf(letter);
    const last = parts[parts.length - 1];
    const cut = at > last.from ? cutChunk(last.chunk, at - last.from) : null;
    if (!cut) {
      last.lead.push(letter);
      continue;
    }
    last.chunk = cut[0];
    parts.push({ chunk: cut[1], from: at, lead: [letter] });
  }
  return parts;
}

/** How a marked word is drawn: the verse card of a Review question shows the form asked (mw-5r3p30.652). */
const MARKED = 'font-bold underline decoration-2 underline-offset-4';

/** How a Septuagint word the derivation only guessed is drawn (mw-u2w5klk.12): a dotted line under it, and a mark a screen reader reads as 'a guess'. */
const GUESS = 'underline decoration-dotted decoration-1 underline-offset-4';

/** The words of one verse, every one tappable: the Greek in Greek order, or the English chunks (woven or not) in the order the weave lays them out
 * (the English order, or with the Weave's Order Greek the Greek one, mw-5r3p30.250). `marked` are indices into `verse.g` drawn marked (data-marked; in the English view
 * the chunk that stands for one); `still` draws the words as plain text for a verse shown on a card, where a tap has nothing to open. */
export function VerseText({ verse, view: chapterView, source = 'grc', woven, onLook, marked, still, variants, onVariant, chosen, onRp, gaps, onUnlinked, poetry, lead, trail, xrefs }: Pick<VerseProps, 'verse' | 'view' | 'source' | 'woven' | 'onLook' | 'variants' | 'onVariant' | 'chosen' | 'onRp' | 'gaps' | 'onUnlinked' | 'xrefs'> & {
  marked?: ReadonlySet<number>;
  still?: boolean;
  /** draw a verse the table sets as poetry in its lines (`Verse.l`, src/data/poetry.ts) when the English view shows it (a weave in the English order too), and in the Hebrew lines (`Verse.hl`) when the Hebrew view does; absent, as running text. Set by the places that draw a chapter's text (the Reader's two layouts, the passage, the dock), never on a card */
  poetry?: boolean;
  /** with `poetry`, drawn at the start of the first line when the verse is drawn in lines (the Paragraph layout's verse number, which stands in the text); a verse drawn as running text leaves it to the caller */
  lead?: ReactNode;
  /** with `poetry`, drawn at the end of the last line when the verse is drawn in lines (the play button) */
  trail?: ReactNode;
}) {
  // a verse with Greek words and no English chunk is drawn in Greek alone, where the English view would draw nothing (mw-u2w5klk.274.7)
  const view = septuagintVerseView(chapterView, verse);
  const hebrew = source === 'hbo';
  const own = sourceAttrs(source);
  const face = sourceFace(source);
  const ownSpeech = sourceSpeech(source);
  // an Old Testament weave has Hebrew and English side by side: each chunk is isolated in its own direction, whichever way the row runs
  const chunkDir = hebrew ? ('ltr' as const) : undefined;
  const ownDir = hebrew ? ('rtl' as const) : undefined;
  const isMarked = (c: EnglishChunk): boolean => marked !== undefined && c.g.some((i) => marked.has(i));
  const lookGreek = (w: GreekWord) =>
    onLook({ words: [w], english: w.e === undefined ? undefined : verse.e[w.e]?.t, fromEnglish: false });
  const lookWord = (w: GreekWord, c: EnglishChunk) => onLook({ words: [w], english: c.t, fromEnglish: false, inChunk: true });
  // `tapped` is the one English word of the chunk his finger was on, when the chunk is drawn in English and holds more than one (the sheet then looks up that word alone, mw-5r3p30.782)
  // A Septuagint chunk paired to no Greek word (septuagintChunkLinked) names no word to open, and a tap never opens a wrong one (mw-u2w5klk.278): it opens a small sheet of its own instead, EnglishOnlySheet, which says
  // the English adds the word or that it is not matched yet and, for an added word, offers the nearest Greek word's sheet (mw-u2w5klk.349.67). `onUnlinked`, given for a Septuagint verse only, is what marks the verse as one.
  const [englishOnly, setEnglishOnly] = useState<EnglishOnly | null>(null);
  const lookEnglish = (c: EnglishChunk, i: number, e?: MouseEvent<HTMLElement>) => {
    const tapped = e ? wordAtPoint(e.currentTarget, e.clientX, e.clientY) : undefined;
    if (onUnlinked && !septuagintChunkLinked(c)) {
      const { kind, near } = englishOnlyOf(verse, i);
      return setEnglishOnly({ word: tapped ?? c.t.trim(), kind, near });
    }
    onLook({ words: c.g.map((i) => verse.g[i]), english: c.t, fromEnglish: true, verse: verse.n, tapped });
  };
  const englishOnlySheet = englishOnly ? (
    <EnglishOnlySheet
      tap={englishOnly}
      onClose={() => setEnglishOnly(null)}
      onGreek={(w) => {
        setEnglishOnly(null);
        lookGreek(w);
      }}
    />
  ) : null;
  // A long press says the word alone, in its own language, straight from the press (docs/pwa-best-practices.md section 12).
  // A reading under way is paused by the word (speech/greek.ts speakBeside): a Listen goes on by itself when the word is over.
  const say = (text: string, language: SpeechLanguage) => sayWord(text, language, verse.n);
  // a Septuagint word is said without Swete's punctuation ('γῆν.' is γῆν); `onUnlinked` is given for a verse of the Septuagint only. The text keeps the mark.
  const sayGreek = (w: GreekWord, language: SpeechLanguage) => say(onUnlinked !== undefined && language === 'greek' ? withoutMarks(w.t) : w.t, language);
  // a word inside a variant's brace opens the word popup as a word of the text does (src/reader/variantWords.ts), saying which reading it is from
  const lookVariant = (word: string, reading: BraceReading, language: 'greek' | 'english') => {
    const lookup = variantLookup(verse, word, reading, language, variantLabel(reading.chips));
    if (lookup) onLook(lookup);
  };
  // a Greek word no English chunk holds is drawn in its own place in the English and the weave (weave.ts strayMarks): a marked one, marked (mw-5r3p30.817), and in the Septuagint Weave each one he knows (WovenVerse.unheld, mw-u2w5klk.349.124)
  const strays: StrayMarks = view === 'greek' ? { before: new Map(), end: [] } : straysOf(verse, woven, marked);
  const strayWord = (i: number) => {
    const isMark = marked?.has(i) === true;
    return (
      <Tap key={`w${i}`} still={still} data-word={String(i)} data-marked={isMark ? '' : undefined} {...own} dir={ownDir} className={`${face} text-accent ${TAP_PAD} ${isMark ? MARKED : ''}`} onTap={() => lookGreek(verse.g[i])} onLongPress={() => sayGreek(verse.g[i], ownSpeech)}>
        {verse.g[i].t}
      </Tap>
    );
  };
  // the variant units (mw-9ji6ek0.5): their words or chunks marked, a brace after them; a verse on a card (still) has none
  const plan = still ? NO_PLAN : planVariants(verse, view, woven, variants, chosen);
  // the letters of cross-references (mw-fnvjof.17.429): placed in the English, or the Weave as the English, or before the Greek or Hebrew words, by src/xrefs/letters.ts; a verse on a card has none
  const letters = xrefs && !still ? lettersOf(verse, xrefs.groups, view === 'greek' ? 'greek' : woven ? 'weave' : 'english', { septuagint: xrefs.septuagint }) : [];
  const open = xrefs?.open ?? null;
  const openLetter = open === null ? undefined : letters.find((l) => l.groups.includes(open));
  const letterItems = (pick: (l: XrefLetterAt) => boolean): Drawn[] => letters.filter(pick).map((xref) => ({ node: null, xref }));
  const atNumber = letterItems((l) => l.at.kind === 'number');
  const atWord = (i: number) => letterItems((l) => l.at.kind === 'word' && l.at.word === i);
  // what the open letter's phrase covers: [data-xref-wash] on the words or the runs (the Reader's highlight paints it), `data-xref-to` where it ends inside a run
  const washWords = openLetter?.wash && 'words' in openLetter.wash ? new Set(openLetter.wash.words) : null;
  const washOf = (i: number) => (openLetter?.wash && 'chunks' in openLetter.wash ? openLetter.wash.chunks.find((c) => c.chunk === i) : undefined);
  const bracesAt = (items: readonly { shown: ShownUnit; language: 'greek' | 'english' }[] | undefined): Drawn[] =>
    (items ?? []).map(({ shown, language }) => ({ node: <VariantBrace key={`v${variants?.indexOf(shown) ?? 0}`} shown={shown} language={language} weaveWord={language === 'english' ? woven?.word : undefined} onOpen={onVariant} onWord={(word, reading, _shown, drawnIn) => lookVariant(word, reading, drawnIn)} onSay={say} /> }));
  const plain = (nodes: ReactNode[]): Drawn[] => nodes.map((node) => ({ node }));
  // the English Lampas wrote for a place the 2026 Greek changes (mw-9ji6ek0.33): its chunk carries the entry's key, and the mark after it opens the entry's sheet
  const rpMark = (i: number): Drawn[] => {
    const key = verse.e[i].rp;
    return key && onRp && !still ? [{ node: <Rp2026Mark key={`rp${i}`} onOpen={() => onRp(key)} /> }] : [];
  };
  // a reading laid in place (mw-9ji6ek0.24): its Greek words, each a Tap that opens its card; its English words, each a Tap that opens the Greek of the reading; or the ⸆ of a reading that leaves them out
  const inPlaceOf = (p: Placement, key: string): Drawn => {
    const c = p.chosen;
    const label = variantLabel([chipOf(c.code)]);
    const reading = { greek: c.alt.text, english: c.english, g: c.alt.g };
    const omission = (bare: boolean) => (
      <Fragment key={key}>
        <span role="img" aria-label="left out" data-chosen="" data-chosen-omitted="" className="font-sans text-[0.8em] text-accent">
          {OMISSION_MARK}
        </span>
        {bare ? null : ' '}
      </Fragment>
    );
    if (c.omitted) return { run: 'chosen', node: omission };
    if (p.kind === 'greek') {
      const words = chosenWords(verse, c);
      const greekFace = view === 'greek' ? '' : `${face} text-accent`;
      return {
        run: 'chosen',
        node: (bare: boolean) => (
          <Fragment key={key}>
            {words.map((w, k) => (
              <Tap key={k} bare={bare && k === words.length - 1} still={still} data-chosen="" {...own} dir={ownDir} className={`${greekFace} ${TAP_PAD}`} onTap={() => { const lookup = variantLookup(verse, w.t, reading, 'greek', label); if (lookup) onLook(lookup); }} onLongPress={() => say(w.t, ownSpeech)}>
                {w.t}
              </Tap>
            ))}
          </Fragment>
        ),
      };
    }
    const tokens = chosenEnglish(c, p.first, p.last).split(/\s+/).filter(Boolean);
    return {
      run: 'chosen',
      node: (bare: boolean) => (
        <Fragment key={key}>
          <span className={variantEnglishClass(c.unit)}>
            {tokens.map((token, k) => (
              <Tap
                key={k}
                bare={bare && k === tokens.length - 1}
                still={still}
                dir={chunkDir}
                data-chosen=""
                className={TAP_PAD}
                onTap={() => { const lookup = variantLookup(verse, token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), reading, 'english', label); if (lookup) onLook(lookup); }}
                onLongPress={() => say(token, 'english')}
              >
                {token}
              </Tap>
            ))}
          </span>
        </Fragment>
      ),
    };
  };
  const placements = (list: readonly Placement[] | undefined, key: string): Drawn[] => (list ?? []).map((p, k) => inPlaceOf(p, `${key}-${k}`));
  // Poetry (docs/data.md 'Poetry lines'): a verse the table sets in lines is drawn as them in the English view and in the Weave (a line starts at the chunk its `l` mark names), and in the Hebrew view in the lines
  // its accents make (`hl`, a line starts at the Hebrew word that index names)
  const lines = linesShown(verse, view, woven, poetry, still);
  const lineAt = new Map((lines ?? []).map((line) => [line.from, line]));
  const withLineStart = (i: number, make: () => Drawn[]): Drawn[] => {
    const out = make();
    const line = lineAt.get(i);
    return line ? [{ node: null, line }, ...out] : out;
  };
  const items: Drawn[] = view === 'greek'
        ? [...atNumber, ...verse.g.flatMap((w, i): Drawn[] => withLineStart(i, () => {
            // a letter of cross-references stands before the first word under its phrase, outside a variant's line (mw-fnvjof.17.429)
            const lead = atWord(i);
            // a reading laid in place stands for the unit's words: the last of them is where it is drawn, the others are not (mw-9ji6ek0.24)
            if (plan.dropped.has(i)) return [...lead, ...bracesAt(plan.after.get(i))];
            const placed = plan.replace.get(i);
            if (placed) return [...lead, inPlaceOf(placed, `c${i}`), ...bracesAt(plan.after.get(i))];
            return [
              ...lead,
              {
                run: plan.marked.has(i) ? 'variant' : undefined,
                node: (bare: boolean) => (
                  <Tap key={i} bare={bare} still={still} data-word={String(i)} data-marked={marked?.has(i) ? '' : undefined} data-variant={plan.marked.has(i) ? '' : undefined} data-guess={isGuess(w) ? '' : undefined} data-xref-wash={washWords?.has(i) ? '' : undefined} className={`${TAP_PAD} ${marked?.has(i) ? MARKED : ''} ${isGuess(w) ? GUESS : ''}`} onTap={() => lookGreek(w)} onLongPress={() => sayGreek(w, ownSpeech)}>
                    {gapText(w, gaps)}
                    {isGuess(w) ? <span role="img" aria-label="a guess" /> : null}
                  </Tap>
                ),
              },
              ...bracesAt(plan.after.get(i)),
            ];
          }))]
        : [-2, ...drawnOrder(verse, woven), -1].flatMap((i): Drawn[] => withLineStart(i, () => {
            // the verse's one letter of cross-references stands first, straight after the number (mw-fnvjof.17.429)
            if (i === -2) return [...atNumber, ...placements(plan.startPut, 'start'), ...bracesAt(plan.start)];
            if (i < 0) return plain(strays.end.map(strayWord));
            const braces = [...placements(plan.tail.get(i), `t${i}`), ...bracesAt(plan.after.get(i)), ...rpMark(i)];
            const before = plain((strays.before.get(i) ?? []).map(strayWord));
            // the letters of cross-references whose phrase begins in this run (mw-fnvjof.17.429): before it, or between its two parts where the phrase begins inside an English run (partsOf);
            // before whatever stands in its place where the run is not drawn as itself
            const here = letters.filter((l) => l.at.kind === 'chunk' && l.at.chunk === i);
            const front = [...before, ...here.map((xref): Drawn => ({ node: null, xref }))];
            const wash = washOf(i);
            // a chunk a reading laid in place replaces is not drawn; the last of them is where the reading stands
            if (plan.dropped.has(i)) return [...front, ...braces];
            const placed = plan.replace.get(i);
            if (placed) return [...front, inPlaceOf(placed, `c${i}`), ...braces];
            // an English word added by design ('the' of 'In the beginning' in the Septuagint) falls away once the chunks on both sides of it are in Greek (weave.ts goneVerse, mw-u2w5klk.349.69); a word a variant or a reading marks stays
            if (goneOf(woven, i) && !plan.marked.has(i) && !plan.inPlace.has(i)) return [...front, ...braces];
            const run = plan.marked.has(i) ? ('variant' as const) : plan.inPlace.has(i) ? ('chosen' as const) : verse.e[i].rp ? ('rp' as const) : undefined;
            const kept = plan.inPlace.has(i) ? '' : undefined;
            const rp = verse.e[i].rp ? '' : undefined;
            // a Greek-order weave may have moved a sentence's closing mark to the end of its last piece (weave.ts chunkText)
            const text = chunkText(verse, woven, i);
            const c = text === verse.e[i].t ? verse.e[i] : { ...verse.e[i], t: text };
            const weft = woven?.[i];
            // a chunk that is only Brenton's bracket ('[' of Psalm 146:8) has nothing left to draw once the brackets are off: no empty button (mw-u2w5klk.331)
            if (!weft && chunkShown(c.t, gaps).trim() === '') return [...front, ...braces];
            if (weft && weft.words.length > 1) {
              // Two Greek words behind one English chunk ("to you." is ὑμῖν γράφω): the wrapper only holds the chunk's marks, each word is its own target (mw-5r3p30.614).
              const words = (bare: boolean) => weft.words.map((w, k) => (
                <Tap key={k} bare={bare && k === weft.words.length - 1} still={still} dir={ownDir} className={TAP_PAD} onTap={() => lookWord(w, c)} onLongPress={() => sayGreek(w, ownSpeech)}>
                  {w.t}
                </Tap>
              ));
              return [...front, { run, node: (bare: boolean) => (
                <span key={i} data-chunk={String(i)} data-woven="" data-xref-wash={wash ? '' : undefined} data-marked={isMarked(c) ? '' : undefined} data-variant={plan.marked.has(i) ? '' : undefined} data-chosen={kept} data-rp2026={rp} data-learning={weft.learning ? '' : undefined} {...own} dir={ownDir} className={`${face} text-accent ${isMarked(c) ? MARKED : ''}`}>
                  {weft.learning ? (
                    <>
                      <span className="inline-flex flex-col items-center align-top leading-tight">
                        <span data-greek>{words(true)}</span>
                        <Tap still={still} data-hint="" lang="en" dir={chunkDir} className="whitespace-nowrap font-sans text-sm font-normal text-muted" onTap={(e) => lookEnglish(c, i, e)} onLongPress={() => say(c.t, 'english')}>
                          <EnglishText text={c.t} gaps={gaps} still={still} />
                        </Tap>
                      </span>
                      {/* the space after the chunk stands outside the stack: inside it, at the end of the Greek line, it collapses (mw-5r3p30.991) */}
                      {bare ? null : ' '}
                    </>
                  ) : (
                    words(bare)
                  )}
                </span>
              ) }, ...braces];
            }
            // a chunk that stays English while a Greek word it stands for is known: that word in gold before it (weave.ts besideVerse, mw-5r3p30.878)
            const beside = weft ? [] : besideOf(woven, i);
            const known = () =>
              beside.map((w, k) => (
                <Tap key={`b${i}-${k}`} still={still} data-beside={String(verse.g.indexOf(w))} {...own} dir={ownDir} className={`${face} text-accent ${TAP_PAD}`} onTap={() => lookWord(w, c)} onLongPress={() => sayGreek(w, ownSpeech)}>
                  {w.t}
                </Tap>
              ));
            if (weft) return [...front, { run, node: (bare: boolean) => (
              <Tap
                key={i}
                bare={bare}
                still={still}
                data-chunk={String(i)}
                data-woven=""
                data-xref-wash={wash ? '' : undefined}
                data-marked={isMarked(c) ? '' : undefined}
                data-variant={plan.marked.has(i) ? '' : undefined}
                data-chosen={kept}
                data-rp2026={rp}
                data-learning={weft.learning ? '' : undefined}
                {...own}
                dir={ownDir}
                className={`${face} text-accent ${TAP_PAD} ${isMarked(c) ? MARKED : ''}`}
                onTap={() => lookEnglish(c, i)}
                onLongPress={() => say(weft.words.map((w) => w.t).join(' '), ownSpeech)}
              >
                {weft.learning ? (
                  <span className="inline-flex flex-col items-center align-top leading-tight">
                    <span data-greek>{weft.words.map((w) => w.t).join(' ')}</span>
                    <span data-hint lang="en" dir={chunkDir} className="whitespace-nowrap font-sans text-sm font-normal text-muted">
                      <EnglishText text={c.t} gaps={gaps} still={still} />
                    </span>
                  </span>
                ) : (
                  weft.words.map((w) => w.t).join(' ')
                )}
              </Tap>
            ) }, ...braces];
            // an English run a letter's phrase begins inside is drawn in two parts with the letter between them, each part the run's own Tap: either opens the run's sheet (mw-fnvjof.17.429)
            return [...before, ...partsOf(c, here).flatMap((part, k): Drawn[] => {
              const end = part.from + part.chunk.t.length;
              const from = wash ? Math.max(part.from, wash.from) : 0;
              const to = wash ? Math.min(end, wash.to) : 0;
              const washed = to > from;
              return [...part.lead.map((xref): Drawn => ({ node: null, xref })), { run, node: (bare: boolean) => (
                <Fragment key={k === 0 ? i : `${i}.${k}`}>
                  {k === 0 ? known() : null}
                  <Tap bare={bare} still={still} dir={chunkDir} data-chunk={String(i)} data-marked={isMarked(c) ? '' : undefined} data-variant={plan.marked.has(i) ? '' : undefined} data-chosen={kept} data-rp2026={rp} data-xref-wash={washed ? '' : undefined} data-xref-to={washed && to < end ? String(to - part.from) : undefined} className={`${TAP_PAD} ${isMarked(c) ? `${MARKED} text-accent` : ''}`} onTap={(e) => lookEnglish(c, i, e)} onLongPress={() => say(c.t, 'english')}>
                    {part.chunk.s ? <SuppliedText chunk={part.chunk} gaps={gaps} still={still} /> : <EnglishText text={part.chunk.t} gaps={gaps} still={still} />}
                  </Tap>
                </Fragment>
              ) }];
            }), ...braces];
          }));
  // each letter is drawn now that its place among the items is known: the one that stands first in the verse starts past the verse number's box (XrefLetter `first`)
  const firstShown = items.findIndex((item) => !item.line && (item.node !== null || item.xref !== undefined));
  const laid = xrefs && letters.length
    ? items.map((item, k): Drawn => {
        const xref = item.xref;
        if (!xref) return item;
        return { node: <XrefLetter key={`x${xref.letter}`} letter={xref.letter} label={xref.label} open={xref === openLetter} onOpen={() => xrefs.onOpen(xref.groups[0], letters)} first={k === firstShown ? (xrefs.pulled ? 'pulled' : 'plain') : undefined} /> };
      })
    : items;
  const drawn = lines ? <PoetryLines lines={lines} items={laid} lead={lead} trail={trail} /> : <span data-text>{underRuns(laid)}</span>;
  return englishOnlySheet ? (
    <>
      {drawn}
      {englishOnlySheet}
    </>
  ) : (
    drawn
  );
}
