// src/ParadigmsScreen.tsx — Paradigms (mw-5r3p30.82, #/paradigms, reached from Menu > Tools beside Review; docs/paradigms.md): the list of
// tables (twenty Greek and four Hebrew, listed in data/paradigms/index.ts; the language in hand chooses, with the Greek | Hebrew segment where both are chosen, mw-gdcyf98.13) with 'Available forms: N of M' and a bar, and a table (#/paradigms?t=article&mode=drill).
// The list groups the tables by the ladder's tier, under the tier's title. A form is his once every grammar idea it needs is at the frontier or solid
// (grammarLevels); How much of a table (the setting 'paradigmExtent', src/settings/definitions/grammarExtent.ts, mw-irpgqi.2, with a switch in this
// screen's header) says which cells are shown: Any (every cell, the ones not his marked not yet), Solid and frontier (his cells; a locked form shows as
// locked, not hidden, so the table keeps its shape) or Solid only (the frontier cells hidden, the locked ones locked). Two modes, Learn | Drill (mw-irpgqi.2):
// Learn shows every shown cell's form; Drill leaves them blank, a tap shows one with Had it / Missed under its row, after the last 'N of M' and Drill the
// missed again (data/paradigms/drill.ts keeps the run while the page lives); a miss puts the table in Review due now (recordDrillMiss). Fill the table (mw-fnvjof.17.316, data/paradigms/fill.ts) is the Drill the other way round: the cells
// the filter shows are emptied and their forms laid as shuffled tiles under the table (the NextBar, pinned to the foot); a tap on a tile then a cell, or a drag, places it; a right tile stays,
// a wrong one goes back and the cell shakes; Show fills the rest; the run's first slip puts the table in Review, due now, as a Drill's first Missed does. Every table gets it from ParadigmTable. Ask the tutor (the list's and
// each table's, mw-irpgqi.3) opens the round control's sheet over the screen (src/tutor/askNow.ts): the screen reports the table, the mode, the cell in focus and the word he came
// from (paradigmTalk), and the talk is kept per table. From a word's sheet a table can show that word's own forms, This word | The pattern (mw-irpgqi.4, ownForms.ts: the
// forms the text has laid in the cells, the cells it lacks marked 'not in the NT'). The parts this screen shares are listed in docs/paradigm-components.md.
import { useLiveQuery } from 'dexie-react-hooks';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { TIER_TITLES } from './approaches/ladder';
import type { Chapter, GreekWord } from './data/chapter';
import type { GrammarExtent } from './data/grammar/extent';
import { TIERS } from './data/grammar/ladder';
import { ideaOfAny as ideaOf } from './data/grammar/ladders';
import {
  availableCount,
  availableText,
  cellName,
  languageOf,
  paradigmById,
  paradigmsIn,
  standingOf,
  type Levels,
  type Paradigm,
  type ParadigmCell,
  type ParadigmColumn,
} from './data/paradigms';
import { needsOf, needsText } from './data/paradigms/needs';
import type { OwnText, OwnUse } from './data/paradigms/types';
import { blocksOf, columnsThatFit, greekRemOf, tableDirection } from './data/paradigms/layout';
import { absentText, foundIn, foundShort, loadLemmaForms, ownTable, referenceText, septuagintFormOf, ownFormOf, type OwnForm } from './data/paradigms/ownForms';
import { useSetting } from './settings/store';
import { septuagintSetting } from './settings/definitions/septuagint';
import { drillMissed, drillOf, forgetDrill, gradeCell, markMissWritten, revealCell, scoreOf, startRun, type Drill } from './data/paradigms/drill';
import { cellPrompt, PARADIGM_KIND } from './data/paradigms/cells';
import { fillOf, fillScore, placeTile, shownCells, showTheRest, slipWritten, startFill, type Fill } from './data/paradigms/fill';
import { ensureScheduled, listLevels, markParadigmOpened, recordDrillMiss, reviewsOf, screenRef } from './data/repositories';
import { useAiAllowed } from './gate/licenceContext';
import { backTo, openParadigm, paradigmHash, paradigmOf, replaceHash, useAddress, type ParadigmAddress, type ParadigmMode } from './nav/route';
import { openAtVerse } from './nav/readerRequest';
import { decodeParse } from './data/parseCode';
import { ExtentChips } from './settings/controls/grammarExtent';
import { useParadigmExtent } from './settings/useExtent';
import { bringIntoScrollBox } from './ui/reveal';
import { heldWord, leaveToWord } from './wordReturn';
import { leaveToTalk, tableIsFromTalk } from './talkReturn';
import { oneTap } from './ui/settle';
import { Chips } from './ui/Chips';
import { Grades } from './ui/SelfGrade';
import { MAX_REVEALED, paradigmQuestion, type ParadigmFocus, type ParadigmPlace } from './services/talk';
import { askTheTutor } from './tutor/askNow';
import { useReportScreen } from './tutor/screenContext';
import { languageFact, type ScreenFact } from './tutor/screen';
import { HeaderButton, ScreenHeader } from './ScreenHeader';
import { ToolBack } from './ToolBack';
import { NextBar } from './ui/NextBar';
import { ScrollMore } from './ScrollMore';
import { HintCard } from './tips/HintCard';
import { PARADIGMS_OPENED } from './tips/hints';
import { GREEK_LANG, greekLang } from './script/greekLang';
import { HEBREW_LANG_ATTRS } from './reader/sourceText';
import { SourceSegment } from './ui/SourceSegment';
import { useLanguageInHand } from './useLanguageInHand';
import { IdeaSheet } from './IdeaSheet';
import { WordSheet, type Lookup } from './WordSheet';

/** The word's own cell: a ring inside its box, so the cell next to it is not touched and the table keeps its shape. */
const LIT = 'ring-2 ring-inset ring-accent';

const BUTTON = 'min-h-12 w-full rounded-xl border border-line px-4 text-lg font-medium';

/** The lock of a locked cell; `small` is the mark of a not-yet cell shown under Any (beside its form, or in its blank). */
function LockIcon({ small }: { small?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`${small ? 'size-3.5' : 'size-5'} shrink-0 text-muted`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** The bar of the list: filled to the share of available forms, and the count is written beside it, so colour alone says nothing. */
function Bar({ available, total }: { available: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Available forms"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={available}
      className="mt-2 h-3 overflow-hidden rounded-full border border-line bg-surface"
    >
      <div className="h-full bg-accent" style={{ width: `${(available / total) * 100}%` }} />
    </div>
  );
}

/** The two words of the switch that chooses the mode (mw-irpgqi.2). */
const MODES: readonly (readonly [ParadigmMode, string])[] = [
  ['learn', 'Learn'],
  ['drill', 'Drill'],
];

/** How much of a table, in the header of a table: the one setting's chips (src/settings/controls/grammarExtent.tsx), smaller, as the header's own. */
const EXTENT_SWITCH_NAME = 'How much of a table';

/** What the tutor is told on the list (the screen's name is Paradigms, as on the round control). */
const LIST_FACTS: ScreenFact[] = [{ label: 'Showing', value: 'The list of the paradigm tables' }];

function ParadigmList({ levels, extent }: { levels: Levels | undefined; extent: GrammarExtent | undefined }) {
  const ai = useAiAllowed();
  // the tables of the language in hand: Hebrew only when Hebrew is chosen (the segment says which where both are); none until the choice is read, so the other language's never flash; Greek at English only
  const { lang, both } = useLanguageInHand();
  useReportScreen({ name: 'Paradigms', facts: [...languageFact(lang, both), ...LIST_FACTS] });
  const tablesOfLang = lang === undefined ? [] : paradigmsIn(lang ?? 'grc');
  return (
    <>
      <ScreenHeader title="Paradigms" back={<ToolBack fallback="home" label="‹ Reader" />} />
      {both ? <SourceSegment label="Language of the tables" /> : null}
      <HintCard event={PARADIGMS_OPENED} className="mx-4 mt-2 shrink-0" />
      <main className="screen min-h-0 flex-1 px-4 pt-4">
        <p className="text-base text-muted">Tables to learn by heart. A form unlocks when you have the grammar it needs.</p>
        {ai ? (
          <button type="button" onClick={() => askTheTutor()} className={`${BUTTON} mt-3 text-accent`}>
            Ask the tutor
          </button>
        ) : null}
        {TIERS.map((tier) => {
          const tables = tablesOfLang.filter((table) => table.tier === tier);
          if (tables.length === 0) return null;
          return (
            <section key={tier} data-tier={tier} aria-labelledby={`tier-${tier}`} className="mt-5">
              <h2 id={`tier-${tier}`} className="text-lg font-semibold text-muted">
                {TIER_TITLES[tier]}
              </h2>
              <ul className="mt-2 grid gap-3">
                {tables.map((table) => {
                  const count = levels && extent ? availableCount(table, levels, extent) : undefined;
                  return (
                    <li key={table.id}>
                      <button
                        type="button"
                        data-paradigm={table.id}
                        onClick={() => openParadigm({ table: table.id })}
                        className="block min-h-16 w-full rounded-xl border border-line px-4 py-3 text-left active:bg-line"
                      >
                        <span data-testid="paradigm-name" {...greekLang(table.id === 'eimi' || table.id === 'oida')} className="block text-xl font-semibold">
                          {table.name}
                        </span>
                        <span className="block text-base text-muted">{table.about}</span>
                        <span data-testid="paradigm-available" className="mt-1 block text-base">
                          {count ? availableText(count, extent) : '…'}
                        </span>
                        {count ? <Bar {...count} /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </main>
    </>
  );
}

/** The first header row of a block, when some columns share a heading: [{label, span}]; null when none do. */
function groupsOf(columns: ParadigmColumn[]): { label: string; span: number }[] | null {
  if (!columns.some((c) => c.group)) return null;
  const groups: { label: string; span: number }[] = [];
  for (const column of columns) {
    const last = groups[groups.length - 1];
    if (last && last.label === (column.group ?? '')) last.span += 1;
    else groups.push({ label: column.group ?? '', span: 1 });
  }
  return groups;
}

/** How many columns of the table fit the box, in a layout effect so the first paint is already right (all of them where the box has no width: jsdom). */
function useColumnsThatFit(table: Paradigm, box: RefObject<HTMLDivElement | null>): number {
  const [fit, setFit] = useState(table.columns.length);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      setFit(el.clientWidth > 0 && rem > 0 ? columnsThatFit(table, el.clientWidth / rem) : table.columns.length);
    };
    measure();
    window.addEventListener('resize', measure);
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    watch?.observe(el);
    return () => {
      window.removeEventListener('resize', measure);
      watch?.disconnect();
    };
  }, [table, box]);
  return fit;
}

// The one cell and label layout of every table (mw-svw421.40): the Greek is text-xl (text-2xl where the table has one or two columns), the
// labels around the cells text-xs in a 5.5rem column, and a word is never broken inside (no break-words: a label wraps at its spaces). A
// table whose forms do not all fit the box in one row of cells is drawn as blocks, each with the columns that fit (src/data/paradigms/layout.ts).
// Each cell is drawn by its standing under How much of a table (data/paradigms standingOf) and the mode: locked (a lock; a tap says what it needs),
// outside (an empty cell: Solid only hides a frontier form), open or notYet (Learn: the form; Drill: blank until tapped, then the form with Had it / Missed
// under its row; a notYet cell carries a small lock and, once tapped, what it needs).
function Table({ table, levels, extent, mode, drill, fill, lit, onReveal, onGrade, onFocus }: {
  table: Paradigm;
  /** the name of the cell that is a tapped word's own: outlined and brought into view, and for a locked one its Needs line is open (mw-irpgqi.1) */
  lit?: string;
  levels: Levels;
  extent: GrammarExtent;
  mode: ParadigmMode;
  /** the Drill's run, when one has started */
  drill: Drill | undefined;
  /** Fill the table, while it is on (mw-fnvjof.17.316): the cells it emptied are drawn blank, each a place for a tile; the others as they stand */
  fill?: FillView;
  onReveal: (place: string) => void;
  onGrade: (place: string, right: boolean) => void;
  /** he tapped the cell `place` (a locked or not-yet one in Learn): the cell the tutor is told he is on */
  onFocus: (place: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const fit = useColumnsThatFit(table, box);
  // the locked or not-yet form he tapped in Learn: the line saying what it needs is drawn under its row (mw-svw421.18)
  const [asked, setAsked] = useState<string | null>(() => lit ?? null);
  // the idea he opened from that line, and the word he tapped in its examples: both sheets open over the table, which stays (mw-svw421.25)
  const [ideaId, setIdeaId] = useState<string | null>(null);
  const [word, setWord] = useState<{ chapter: Chapter; lookup: Lookup } | null>(null);
  // the word's own cell is brought into view in the screen's scroll box once the table is drawn in the blocks that fit (a change of blocks moves it), never so far that
  // the This word | The pattern choice he just used leaves the top of the screen (mw-u2w5klk.326)
  useLayoutEffect(() => {
    if (lit) bringIntoScrollBox(box.current?.querySelector<HTMLElement>('[data-lit]') ?? null, box.current?.closest('main')?.querySelector<HTMLElement>('[role=group][aria-label=Forms]'));
  }, [lit, fit, table]);
  const size = greekRemOf(table) > 1.25 ? 'text-2xl' : 'text-xl';
  // a Hebrew table is drawn right to left: its row labels at the right, its first column beside them (layout.ts tableDirection); its Hebrew is script-he, 1.25em of the table's text-xl
  const rtl = tableDirection(table) === 'rtl';
  const label = 'text-xs';
  // read from a Septuagint word (mw-u2w5klk.289) each form of the word's own says which text it was found in, under the form and in the cell's name
  const ownText = table.ownText ?? 'nt';
  const septuagintRead = ownText === 'septuagint';
  const foundOf = (cell: ParadigmCell): string => (septuagintRead && cell.own ? `, ${foundText(cell.own)}` : '');
  const foundMark = (cell: ParadigmCell) =>
    septuagintRead && cell.own ? (
      <span lang="en" data-found={cell.own.also ? 'both' : cell.own.source} title={foundText(cell.own)} className="font-sans text-xs leading-tight text-muted">
        {foundCaption(cell.own)}
      </span>
    ) : null;
  /** The caption and the not-yet lock side by side under the form, wrapping so neither leaves the cell (the form is never beside them: a table of four columns is 67 px a cell). */
  const underForm = (cell: ParadigmCell) => (
    <span className="flex flex-wrap items-center justify-center gap-x-1">
      {foundMark(cell)}
      <LockIcon small />
    </span>
  );
  const toggleAsked = (place: string) =>
    oneTap(`paradigms:${place}`, () => {
      setAsked(asked === place ? null : place);
      onFocus(place);
    });
  /** What a shown Drill cell has been graded, if it has: had (this run or an earlier one) or missed. */
  const gradeOf = (place: string): 'had' | 'missed' | undefined => {
    if (!drill) return undefined;
    const graded = drill.graded.get(place);
    return graded === true || drill.kept.has(place) ? 'had' : graded === false ? 'missed' : undefined;
  };
  return (
    <div ref={box} className="mt-3 grid gap-3">
      {ideaId ? (
        <IdeaSheet
          idea={ideaOf(ideaId)}
          onClose={() => setIdeaId(null)}
          covered={word !== null}
          onWord={(chapter: Chapter, tapped: GreekWord) => setWord({ chapter, lookup: { words: [tapped], fromEnglish: false } })}
        />
      ) : null}
      {word ? <WordSheet chapter={word.chapter} lookup={word.lookup} onClose={() => setWord(null)} /> : null}
      {blocksOf(table.columns, fit).map((cols, block) => {
        const columns = cols.map((c) => table.columns[c]);
        const groups = groupsOf(columns);
        return (
          <ScrollMore key={block} peek={false} wrapperClassName="overflow-hidden rounded-xl border border-line" className="overflow-x-auto">
            <table data-testid="paradigm-table" dir={rtl ? 'rtl' : undefined} className={`w-full table-fixed border-collapse text-center${rtl ? ' text-xl' : ''}`}>
              <caption className="sr-only">{table.name}</caption>
              <thead>
                {groups ? (
                  <tr>
                    <td className="w-[5.5rem]" />
                    {groups.map((g, i) => (
                      <th key={i} colSpan={g.span} scope="colgroup" className="border-b border-l border-line px-1 py-1 text-sm font-semibold text-muted">
                        {g.label}
                      </th>
                    ))}
                  </tr>
                ) : null}
                <tr>
                  <td className="w-[5.5rem]" />
                  {columns.map((c, i) => (
                    <th key={i} scope="col" className={`border-b border-l border-line px-0.5 py-1 font-semibold text-muted ${label}`} aria-label={c.group ? `${c.group} ${c.label}` : c.label}>
                      {c.short ?? c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, r) => {
                  const standings = cols.map((c) => standingOf(row.cells[c], levels, extent));
                  // the Needs line of a locked cell, or of a not-yet cell in Learn, that he tapped
                  const askedCol = asked === null ? undefined : cols.find((c, i) => cellName(table, row, c) === asked && (standings[i] === 'locked' || (standings[i] === 'notYet' && mode === 'learn')));
                  // the word's own form he tapped in Learn: where the text uses it is drawn under its row (This word)
                  const ownCol = mode === 'learn' && asked !== null ? cols.find((c, i) => cellName(table, row, c) === asked && row.cells[c].own !== undefined && (standings[i] === 'open' || standings[i] === 'notYet')) : undefined;
                  // the open cell of the Drill, when it is in this row: Had it / Missed go under the row
                  const openCol = mode === 'drill' && drill?.open !== null && drill !== undefined ? cols.find((c) => cellName(table, row, c) === drill.open) : undefined;
                  return (
                    <Fragment key={r}>
                      {row.group && row.group !== table.rows[r - 1]?.group ? (
                        <tr>
                          <th colSpan={cols.length + 1} scope="rowgroup" className={`border-b border-line bg-surface px-2 py-1 ${rtl ? 'text-right' : 'text-left'} text-base font-semibold`}>
                            {row.group}
                          </th>
                        </tr>
                      ) : null}
                      <tr>
                        <th scope="row" className={`w-[5.5rem] border-b border-line px-1 py-1 ${rtl ? 'text-right' : 'text-left'} font-medium text-muted ${label}`}>
                          {row.label}
                        </th>
                        {cols.map((c, i) => {
                          const cell = row.cells[c];
                          const place = cellName(table, row, c);
                          const standing = standings[i];
                          const lang = cell.lang === 'he' ? HEBREW_LANG_ATTRS : greekLang(cell.lang === 'el');
                          const font = cell.lang === 'el' ? `font-greek ${size}` : cell.lang === 'he' ? 'script-he' : 'text-sm';
                          const frame = 'flex min-h-14 w-full min-w-0 items-center justify-center px-0.5';
                          const cellBox = `${frame} ${font}`;
                          const ring = place === lit ? LIT : '';
                          if (cell.absent) {
                            // the text has no form of the word for this cell (This word): said plainly, never filled with the pattern's form
                            return (
                              <td key={c} className="border-b border-l border-line p-0.5">
                                <div data-cell={place} data-state="absent" aria-label={`${place}: ${absentText(ownText)}`} className={`${frame} text-center text-xs leading-tight text-muted`}>
                                  {absentText(ownText)}
                                </div>
                              </td>
                            );
                          }
                          if (standing === 'locked') {
                            return (
                              <td key={c} className="border-b border-l border-line p-0.5">
                                <button
                                  type="button"
                                  data-cell={place}
                                  data-lit={place === lit || undefined}
                                  data-state="locked"
                                  aria-expanded={asked === place}
                                  aria-label={`${place}: locked. ${needsText(cell, levels)}`}
                                  onClick={() => toggleAsked(place)}
                                  className={`${cellBox} rounded-lg border border-dashed border-line active:bg-line ${ring}`}
                                >
                                  <LockIcon />
                                </button>
                              </td>
                            );
                          }
                          if (standing === 'outside') {
                            // Solid only hides a frontier form: the cell stays, empty, so the table keeps its shape
                            return (
                              <td key={c} className="border-b border-l border-line p-0.5">
                                <div data-cell={place} data-lit={place === lit || undefined} data-state="outside" className={`${frame} ${ring ? `rounded-lg ${ring}` : ''}`}>
                                  <span className="sr-only">{place}: at the frontier, hidden by Solid only</span>
                                </div>
                              </td>
                            );
                          }
                          const notYet = standing === 'notYet';
                          const mark = notYet ? { 'data-standing': 'notYet' as const } : {};
                          const tone = notYet ? 'text-muted' : '';
                          const filling = fill ? fillOf(fill.run, place) : undefined;
                          if (fill && filling === 'empty') {
                            // Fill the table: a blank that takes the tile he has picked (a tap) or is dragging (a drop); a wrong tile shakes it (animationend clears the shake)
                            const shaking = fill.shaking === place;
                            return (
                              <td key={c} className="border-b border-l border-line p-0.5">
                                <button
                                  type="button"
                                  data-cell={place}
                                  data-state="empty"
                                  data-shake={shaking || undefined}
                                  {...mark}
                                  aria-label={`Place a form in ${place}${notYet ? ' (not yet)' : ''}`}
                                  onClick={() => fill.onPlace(place)}
                                  onDragOver={(event) => event.preventDefault()}
                                  onDrop={(event) => {
                                    event.preventDefault();
                                    const id = Number(event.dataTransfer.getData('text/plain'));
                                    if (Number.isInteger(id)) fill.onPlace(place, id);
                                  }}
                                  onAnimationEnd={() => fill.onShaken(place)}
                                  className={`${frame} rounded-lg bg-accent/15 active:bg-accent/30 ${fill.picked ? 'ring-1 ring-accent' : ''} ${shaking ? 'paradigm-shake' : ''}`}
                                >
                                  {notYet ? <LockIcon small /> : null}
                                </button>
                              </td>
                            );
                          }
                          if (fill && filling === 'filled') {
                            return (
                              <td key={c} className="border-b border-l border-line p-0.5">
                                <div
                                  data-cell={place}
                                  data-state="shown"
                                  data-fill={fill.run.placed.has(place) ? 'placed' : 'shown'}
                                  {...mark}
                                  {...(notYet ? {} : lang)}
                                  aria-label={`${place}: ${cell.form}${notYet ? ', not yet' : ''}`}
                                  className={`${cellBox} ${tone} gap-1 rounded-lg ${fill.run.placed.has(place) ? 'bg-good/15' : ''}`}
                                >
                                  {notYet ? <span {...lang}>{cell.form}</span> : cell.form}
                                  {notYet ? <LockIcon small /> : null}
                                </div>
                              </td>
                            );
                          }
                          if (mode === 'learn') {
                            if (notYet) {
                              // under Any: the form is shown, marked not yet; a tap says what it needs (as a lock's does)
                              return (
                                <td key={c} className="border-b border-l border-line p-0.5">
                                  <button
                                    type="button"
                                    data-cell={place}
                                    data-lit={place === lit || undefined}
                                    data-state="shown"
                                    {...mark}
                                    aria-expanded={asked === place}
                                    aria-label={`${place}: ${cell.form}${foundOf(cell)}, not yet. ${needsText(cell, levels)}`}
                                    onClick={() => toggleAsked(place)}
                                    className={`${cellBox} ${tone} gap-1 rounded-lg active:bg-line ${ring} ${septuagintRead ? 'flex-col' : ''}`}
                                  >
                                    <span {...lang}>{cell.form}</span>
                                    {septuagintRead && cell.own ? underForm(cell) : <LockIcon small />}
                                  </button>
                                </td>
                              );
                            }
                            if (cell.own) {
                              // the word's own form: a tap says where the text uses it and opens it there (OwnNote)
                              return (
                                <td key={c} className="border-b border-l border-line p-0.5">
                                  <button
                                    type="button"
                                    data-cell={place}
                                    data-lit={place === lit || undefined}
                                    data-state="shown"
                                    {...lang}
                                    aria-expanded={asked === place}
                                    aria-label={`${place}: ${cell.form}${foundOf(cell)}`}
                                    onClick={() => toggleAsked(place)}
                                    className={`${cellBox} rounded-lg active:bg-line ${ring} ${septuagintRead ? 'flex-col' : ''}`}
                                  >
                                    {cell.form}
                                    {foundMark(cell)}
                                  </button>
                                </td>
                              );
                            }
                            return (
                              <td key={c} className="border-b border-l border-line p-0.5">
                                <div data-cell={place} data-lit={place === lit || undefined} data-state="shown" {...lang} aria-label={`${place}: ${cell.form}`} className={`${cellBox} ${ring ? `rounded-lg ${ring}` : ''}`}>
                                  {cell.form}
                                </div>
                              </td>
                            );
                          }
                          // Drill
                          const grade = gradeOf(place);
                          const open = drill?.open === place;
                          if (!open && grade === undefined) {
                            return (
                              <td key={c} className="border-b border-l border-line p-0.5">
                                <button
                                  type="button"
                                  data-cell={place}
                                  data-lit={place === lit || undefined}
                                  data-state="hidden"
                                  {...mark}
                                  aria-label={`Reveal ${place}${notYet ? ' (not yet)' : ''}`}
                                  onClick={() => oneTap(`paradigms:${place}`, () => onReveal(place))}
                                  className={`${frame} rounded-lg bg-accent/15 active:bg-accent/30 ${ring}`}
                                >
                                  {notYet ? <LockIcon small /> : null}
                                </button>
                              </td>
                            );
                          }
                          const graded = grade === 'had' ? 'bg-good/15' : grade === 'missed' ? 'bg-bad/15' : '';
                          const said = grade === 'had' ? ', had it' : grade === 'missed' ? ', missed' : '';
                          return (
                            <td key={c} className="border-b border-l border-line p-0.5">
                              <div
                                data-cell={place}
                                data-lit={place === lit || undefined}
                                data-state="shown"
                                data-open={open || undefined}
                                data-grade={grade}
                                {...mark}
                                {...(notYet ? {} : lang)}
                                aria-label={`${place}: ${cell.form}${foundOf(cell)}${notYet ? ', not yet' : ''}${said}`}
                                className={`${cellBox} ${tone} gap-1 rounded-lg ${graded} ${ring} ${septuagintRead && cell.own ? 'flex-col' : ''}`}
                              >
                                {notYet ? <span {...lang}>{cell.form}</span> : cell.form}
                                {notYet && septuagintRead && cell.own ? underForm(cell) : foundMark(cell)}
                                {notYet && !(septuagintRead && cell.own) ? <LockIcon small /> : null}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                      {askedCol !== undefined || ownCol !== undefined ? (
                        <tr>
                          <td colSpan={cols.length + 1} className="border-b border-line bg-surface px-2 py-2">
                            {askedCol !== undefined ? <NeedsNote cell={row.cells[askedCol]} levels={levels} onIdea={setIdeaId} /> : null}
                            {ownCol !== undefined ? <OwnNote cell={row.cells[ownCol]} /> : null}
                          </td>
                        </tr>
                      ) : null}
                      {openCol !== undefined ? (
                        <tr>
                          <td colSpan={cols.length + 1} data-testid="grade-row" className="border-b border-line bg-surface px-2 py-2 text-left">
                            <p className="text-base text-muted">{cellPrompt(table, row, openCol)}</p>
                            {standings[cols.indexOf(openCol)] === 'notYet' ? <NeedsNote cell={row.cells[openCol]} levels={levels} onIdea={setIdeaId} /> : null}
                            {row.cells[openCol].own ? <OwnNote cell={row.cells[openCol]} /> : null}
                            <Grades right={HAD_IT} wrong={MISSED} picked={null} onPick={(grade) => onGrade(cellName(table, row, openCol), grade === HAD_IT)} settleKey={drill?.open} className="mt-2" />
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </ScrollMore>
        );
      })}
    </div>
  );
}

/** What the table needs to draw Fill the table: the run, the tile picked (a tap on a blank then places it), the cell that is shaking and what to do with a tap or a drop on a blank. */
interface FillView {
  run: Fill;
  /** a tile is picked: every blank says it takes one */
  picked: boolean;
  shaking: string | null;
  onPlace: (place: string, tileId?: number) => void;
  onShaken: (place: string) => void;
}

/** The two words of the Drill's grade (mw-irpgqi.2). */
const HAD_IT = 'Had it';
const MISSED = 'Missed';

/** 'Used once in the Septuagint', 'Used 3 times in the New Testament': one text's use of a form (mw-u2w5klk.289 names the Septuagint). */
const usedText = (use: OwnUse): string => {
  const text = use.source === 'septuagint' ? 'the Septuagint' : 'the New Testament';
  return use.count === 1 ? `Used once in ${text}` : `Used ${use.count} times in ${text}`;
};

/** What a cell says of where its form was found: 'in the Septuagint', 'in the NT', or both when both texts have it. */
const foundText = (own: OwnUse & { also?: OwnUse }): string => (own.also ? 'in the Septuagint and NT' : foundIn(own.source));
/** The caption under a form: short, so it fits a cell of a phone's table (mw-u2w5klk.313); the cell's name (aria-label) says it in full. */
const foundCaption = (own: OwnUse & { also?: OwnUse }): string => foundShort(own.source, own.also !== undefined);

/** Where the text uses the word's own form (This word): its parsing, how often, the place it is first used with a button that opens the Reader there, and the pattern's form it stands in for. */
function OwnNote({ cell }: { cell: ParadigmCell }) {
  const own = cell.own;
  if (!own) return null;
  const place = referenceText(own);
  return (
    <div data-testid="own-note" className="mt-1 text-left text-base first:mt-0">
      <p>
        <span {...GREEK_LANG} className="font-greek text-xl font-bold">
          {cell.form}
        </span>
        : {plainParse(own.code)}
      </p>
      <p className="text-muted">
        {usedText(own)}, first at {place}.
      </p>
      {own.also ? (
        <p data-testid="own-also" className="text-muted">
          {usedText(own.also)}, first at {referenceText(own.also)}.
        </p>
      ) : null}
      <p className="text-muted">
        In the pattern: <span {...GREEK_LANG}>{own.pattern}</span>
        {own.others.length > 0 ? (
          <>
            {'. Also in the text: '}
            <span {...GREEK_LANG}>{own.others.join(', ')}</span>
          </>
        ) : null}
        .
      </p>
      <button type="button" data-testid="own-open" onClick={() => openAtVerse(own.book, own.chapter, own.verse, false, { means: 'reference' })} className="mt-2 min-h-11 rounded-lg border border-line px-3 text-base font-medium text-accent active:bg-line">
        Open {place}
      </button>
    </div>
  );
}

/** What a locked or not-yet form needs, in words, and a Go to button for each idea (mw-svw421.25): under a lock he tapped, or in the grade line of a not-yet cell. */
function NeedsNote({ cell, levels, onIdea }: { cell: ParadigmCell; levels: Levels; onIdea: (id: string) => void }) {
  return (
    <div data-testid="lock-needs" role="status" className="text-left text-base">
      {needsText(cell, levels)}
      <ul aria-label="Ideas it needs" className="mt-2 flex flex-wrap gap-2">
        {needsOf(cell, levels).map((idea) => (
          <li key={idea.id}>
            <button type="button" data-idea={idea.id} onClick={() => onIdea(idea.id)} className="min-h-11 rounded-lg border border-line px-3 text-base font-medium text-accent active:bg-line">
              Go to {idea.title}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Whether a Drill cell shows its form: it is the open one, graded, or kept from an earlier run. */
const revealedIn = (drill: Drill | undefined, place: string): boolean => drill !== undefined && (drill.open === place || drill.graded.has(place) || drill.kept.has(place));

/** The forms showing now, each with its place ('Genitive Singular Masculine: τοῦ'), in the table's order: in Learn every shown cell, in Drill the ones he has tapped. */
function shownForms(table: Paradigm, levels: Levels, extent: GrammarExtent, mode: ParadigmMode, drill: Drill | undefined): string[] {
  return shownCells(table, levels, extent)
    .filter(({ place }) => mode === 'learn' || revealedIn(drill, place))
    .map(({ place, cell }) => `${place}: ${cell.form}`)
    .slice(0, MAX_REVEALED);
}

/**
 * The line under the title. Learn says every form is shown (under Any, that the ones not his are marked). Drill says to tap a blank cell only while there is one;
 * with none it says what would open one: every form locked (mw-svw421.23), or, under Solid only with his forms all at the frontier, that Solid only hides them.
 */
function modeHelp(mode: ParadigmMode, extent: GrammarExtent, shown: number, his: number): string {
  if (mode === 'learn') return extent === 'any' ? 'Learn: every form is shown, the ones you do not have yet marked not yet.' : 'Learn: every available form is shown.';
  if (shown > 0) return 'Drill: tap a blank cell to see its form, then say whether you had it.';
  if (extent === 'solid' && his > 0) return 'No form is solid yet. Solid only hides the forms at the frontier.';
  return 'Every form is locked. Mark the grammar ideas a form needs to open it.';
}

/** A parsing code in plain words; the code itself when it is not one (an address is typed or kept). */
function plainParse(code: string): string {
  try {
    return decodeParse(code);
  } catch {
    return code;
  }
}

/** The word a tap on it sent him here from, with its parsing in plain words ('ἀγαπῶ: present active indicative, 1st person singular'), and what is lit in the table. */
function WordLine({ word, parse, lit, hebrew }: { word: string; parse: string; lit: boolean; hebrew: boolean }) {
  return (
    <div data-testid="word-line" className="mb-2 rounded-xl border border-line px-3 py-2">
      <p className="text-lg">
        {hebrew ? (
          <span {...HEBREW_LANG_ATTRS} dir="rtl" className="script-he font-bold">
            {word}
          </span>
        ) : (
          <span {...GREEK_LANG} className="font-greek text-xl font-bold">
            {word}
          </span>
        )}
        : {hebrew ? parse : plainParse(parse)}
      </p>
      <p data-testid="word-lit" className="text-base text-muted">
        {lit ? 'Its form is outlined in the table.' : 'The table has no cell for this form yet.'}
      </p>
    </div>
  );
}

/** The forms of Fill the table laid as tiles under the table: a tap picks one (a second tap puts it down), and it can be dragged to a blank. `lang` is each form's language, from its cell. */
function FillTray({ tiles, picked, langOf, onPick }: { tiles: Fill['tiles']; picked: number | null; langOf: (form: string) => ParadigmCell['lang']; onPick: (id: number) => void }) {
  return (
    <ul data-testid="fill-tray" aria-label="Forms to place" className="mt-3 flex flex-wrap gap-2">
      {tiles.map((tile) => {
        const lang = langOf(tile.form);
        const font = lang === 'el' ? 'font-greek text-xl' : lang === 'he' ? 'script-he' : 'text-base';
        return (
          <li key={tile.id}>
            <button
              type="button"
              data-tile={tile.id}
              aria-pressed={picked === tile.id}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', String(tile.id));
                event.dataTransfer.effectAllowed = 'move';
              }}
              onClick={() => onPick(tile.id)}
              {...(lang === 'he' ? HEBREW_LANG_ATTRS : greekLang(lang === 'el'))}
              className={`min-h-12 min-w-12 rounded-xl border px-3 ${font} ${picked === tile.id ? 'border-accent bg-accent/20 ring-2 ring-accent' : 'border-line bg-surface'} active:bg-line`}
            >
              {tile.form}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The end of Fill the table: how many he placed himself, and Fill it again. */
function FillEnd({ fill, onAgain }: { fill: Fill; onAgain: () => void }) {
  const { placed, of, shown } = fillScore(fill);
  return (
    <div data-testid="fill-end" className="mt-3 flex flex-wrap items-center gap-3">
      <p data-testid="fill-score" role="status" className="text-lg font-semibold">
        {placed} of {of} placed{shown > 0 ? `, ${shown} shown` : ''}
      </p>
      <button type="button" onClick={onAgain} className={`${BUTTON} flex-1 text-accent`}>
        Fill it again
      </button>
    </div>
  );
}

/** The line under the title while the table is being filled: what to do next. */
function fillHelp(picked: boolean, slipped: boolean, done: boolean): string {
  if (done) return 'Fill the table: every cell is filled.';
  if (slipped) return 'Not there: the form is back with the others. Try another cell.';
  return picked ? 'Fill the table: now tap the cell it belongs to.' : 'Fill the table: tap a form below, then the cell it belongs to. Dragging works too.';
}

/** The end of a Drill run: 'N of M', and Drill the missed again while any was missed. */
function DrillEnd({ drill, onMissedAgain }: { drill: Drill; onMissedAgain: () => void }) {
  const { had, of, missed } = scoreOf(drill);
  return (
    <div data-testid="drill-end" className="mt-3 flex flex-wrap items-center gap-3">
      <p data-testid="drill-score" role="status" className="text-lg font-semibold">
        {had} of {of}
      </p>
      {missed.length > 0 ? (
        <button type="button" onClick={onMissedAgain} className={`${BUTTON} flex-1 text-accent`}>
          Drill the missed again
        </button>
      ) : null}
    </div>
  );
}

/** The Drill's run as the table stands now: a cell the run asks that his levels no longer show is left out of the count. */
function runOf(drill: Drill | undefined, shown: ReadonlySet<string>): Drill | undefined {
  if (!drill) return undefined;
  const asking = drill.asking.filter((place) => shown.has(place));
  return asking.length === drill.asking.length ? drill : { ...drill, asking };
}

/** The cell `place` of the table as the tutor is told it: its place in plain words, and its form when the table shows it (Drill shows only the ones he has tapped; a locked or hidden one is never told). */
function placeOf(table: Paradigm, place: string, levels: Levels, extent: GrammarExtent, mode: ParadigmMode, drill: Drill | undefined): ParadigmPlace | undefined {
  for (const row of table.rows) {
    for (let c = 0; c < row.cells.length; c++) {
      if (cellName(table, row, c) !== place) continue;
      if (row.cells[c].absent) return { parse: place, form: absentText(table.ownText ?? 'nt') };
      const standing = standingOf(row.cells[c], levels, extent);
      const shown = (standing === 'open' || standing === 'notYet') && (mode === 'learn' || revealedIn(drill, place));
      return { parse: place, ...(shown ? { form: row.cells[c].form } : {}) };
    }
  }
  return undefined;
}

/**
 * What the tutor is told on a table (mw-irpgqi.3): the focus the first question carries (the table, the mode, the forms showing, the cell in focus and the word he came from) and the facts
 * every question of the table's talk carries, so a question asked after he moved to another cell is about that one. `cell` is the last cell he tapped, or the word's own.
 */
function paradigmTalk(table: Paradigm, mode: ParadigmMode, lemma: string | undefined, state: { levels: Levels; extent: GrammarExtent; drill: Drill | undefined; cell: string | undefined; word: string | undefined; parse: string | undefined; filling?: boolean } | undefined): { focus: ParadigmFocus; facts: ScreenFact[] } {
  const here = state?.cell !== undefined ? placeOf(table, state.cell, state.levels, state.extent, mode, state.drill) : undefined;
  const word = state?.word && state.parse ? { form: state.word, parse: plainParse(state.parse) } : undefined;
  const facts: ScreenFact[] = [
    { label: 'Table', value: table.name },
    { label: 'Mode', value: state?.filling ? 'Fill the table (the forms are tiles he places in the emptied cells; only the cells he has filled show their form)' : mode === 'learn' ? 'Learn' : 'Drill' },
    ...(lemma
      ? [
          {
            label: 'Forms',
            value:
              table.ownText === 'septuagint'
                ? `${lemma}'s own forms in the Septuagint and the New Testament (This word), each cell saying which; a cell neither text has says ${absentText('septuagint')}`
                : `${lemma}'s own forms in the New Testament (This word); a cell the text lacks says ${absentText('nt')}`,
          },
        ]
      : []),
    ...(here ? [{ label: 'Cell in focus', value: here.form ? `${here.parse}: ${here.form}` : `${here.parse} (its form is not shown)` }] : []),
    ...(word ? [{ label: 'Word he came from', value: `${word.form} (${word.parse})` }] : []),
  ];
  const revealed = state ? shownForms(table, state.levels, state.extent, mode, state.drill) : [];
  return { focus: { table: table.name, revealed, kind: 'paradigm', mode, ...(here ? { cell: here } : {}), ...(word ? { word } : {}) }, facts };
}

/** The Drill's key: the table's id, or for a word's own forms the table's id and the lemma, so the two runs never mix. */
const drillKeyOf = (table: Paradigm, lemma: string | undefined): string => (lemma ? `${table.id}|${lemma}` : table.id);

/** The lemma's forms once fetched; undefined while they load (or when there is no lemma). A lemma whose file cannot be had has none. */
function useLemmaForms(lemma: string | undefined, reading: OwnText): OwnForm[] | undefined {
  const [loaded, setLoaded] = useState<{ lemma: string; reading: OwnText; forms: OwnForm[] } | undefined>();
  useEffect(() => {
    if (!lemma) return;
    let current = true;
    loadLemmaForms(lemma, reading)
      .then((forms) => current && setLoaded({ lemma, reading, forms }))
      .catch((error: unknown) => {
        console.error('could not load the forms of the word', error);
        if (current) setLoaded({ lemma, reading, forms: [] });
      });
    return () => {
      current = false;
    };
  }, [lemma, reading]);
  return lemma && loaded?.lemma === lemma && loaded.reading === reading ? loaded.forms : undefined;
}

/** The two views of a table opened from a word (mw-irpgqi.4). */
const FORM_VIEWS: readonly (readonly [string, string])[] = [
  ['word', 'This word'],
  ['pattern', 'The pattern'],
];

/**
 * The table, opened from a word or not. With the word's lemma in the address its forms are fetched; where the text has any in this table the switch This word | The pattern
 * appears, and This word lays the table with the lemma's own forms (ownTable); the view is remounted on a change, so its Drill and its tapped cell are its own.
 */
function ParadigmWord({ table, address, levels, extent }: { table: Paradigm; address: ParadigmAddress; levels: Levels | undefined; extent: GrammarExtent | undefined }) {
  const { lemma, word, parse, own: wantsOwn } = address;
  // a word of the Septuagint (the address says so) has the Septuagint's forms laid with the New Testament's; a word of the New Testament has the New Testament's alone, unless the Septuagint
  // is On (mw-u2w5klk.314): then its lemma's file is read as the Septuagint's reading too, and the table is that reading's only when the file holds a Septuagint form (else it is the NT's, as it was)
  const septuagintOn = useSetting(septuagintSetting) === 'on' && languageOf(table) !== 'hbo';
  const asked: OwnText = address.septuagint || septuagintOn ? 'septuagint' : 'nt';
  const forms = useLemmaForms(lemma, asked);
  const reading: OwnText = address.septuagint || forms?.some((f) => f.source === 'septuagint') ? 'septuagint' : 'nt';
  const mine = useMemo(() => (lemma && forms ? ownTable(table, lemma, forms, reading) : undefined), [table, lemma, forms, reading]);
  if (wantsOwn && lemma && forms === undefined) {
    return (
      <>
        <ScreenHeader title={table.name} back={<HeaderButton onClick={() => backTo('paradigms')}>‹ Paradigms</HeaderButton>} />
        <main className="screen min-h-0 flex-1 px-4 pt-3">
          <p className="text-base text-muted">…</p>
        </main>
      </>
    );
  }
  const showing = wantsOwn && mine ? mine : undefined;
  // the Septuagint's token is as Swete prints it (a comma after it, brackets in it, wholly in capitals): the form it is laid under is septuagintFormOf's, a word in capitals matched to the form of its parsing the forms have
  const accented = (forms ?? []).filter((f) => f.code === parse).map((f) => f.form);
  const litForm = word && lemma ? (reading === 'septuagint' ? septuagintFormOf(word, lemma, accented) : ownFormOf(word, lemma)) : undefined;
  const lit = showing ? (litForm && parse ? showing.placeOf(litForm, parse) : undefined) : address.cell;
  return (
    <ParadigmTable
      key={showing ? 'word' : 'pattern'}
      table={showing ? showing.table : table}
      pattern={table}
      address={address}
      mode={address.mode ?? 'drill'}
      levels={levels}
      extent={extent}
      cell={lit}
      word={word}
      parse={parse}
      lemma={showing ? lemma : undefined}
      canChoose={mine !== undefined}
    />
  );
}

function ParadigmTable({ table, pattern, address, mode, levels, extent, cell, word, parse, lemma, canChoose }: { table: Paradigm; pattern: Paradigm; address: ParadigmAddress; mode: ParadigmMode; levels: Levels | undefined; extent: GrammarExtent | undefined; cell?: string; word?: string; parse?: string; lemma?: string; canChoose: boolean }) {
  const drillKey = drillKeyOf(table, lemma);
  const hebrewTable = languageOf(table) === 'hbo';
  const [drill, setDrill] = useState<Drill | undefined>(() => drillOf(drillKey));
  // the last cell he tapped (Learn: a locked or not-yet one; Drill: a blank one he showed): the tutor is told he is on it, else on the word's own
  const [tapped, setTapped] = useState<string | null>(null);
  const ai = useAiAllowed();
  // from a word's sheet the way back is to the sheet (src/wordReturn.ts); with the sheet gone (a reload) it is the list
  const toWord = word !== undefined && heldWord() !== undefined;
  // the word's cell, when the table has a cell by that name (an address kept from an older table may not)
  const lit = cell !== undefined && table.rows.some((row) => row.cells.some((_, c) => cellName(table, row, c) === cell)) ? cell : undefined;
  // from a table the tutor linked in a talk the way back is to the talk's sheet (src/talkReturn.ts, mw-5r3p30.990)
  const toTalk = !toWord && tableIsFromTalk();
  const back = toWord ? (
    <HeaderButton onClick={() => leaveToWord(() => backTo('paradigms'))}>‹ Word</HeaderButton>
  ) : toTalk ? (
    <HeaderButton onClick={() => leaveToTalk(() => backTo('paradigms'))}>‹ Talk</HeaderButton>
  ) : (
    <HeaderButton onClick={() => backTo('paradigms')}>‹ Paradigms</HeaderButton>
  );
  // whether the table is on the back-off schedule: 'Drill this table' puts it there (mw-svw421.6), and it reads 'In Review' once it is
  const inReview = useLiveQuery(async () => (await reviewsOf([{ kind: PARADIGM_KIND, id: table.id }])).length > 0, [table.id]);
  // opening a table is what lets Review ask the endings in it (mw-svw421.5)
  useEffect(() => {
    void markParadigmOpened(table.id).catch((error: unknown) => console.error('could not keep that the table was opened', error));
  }, [table.id]);
  // Fill the table (mw-fnvjof.17.316): the run while it is on, the tile he has picked, whether the last tile went back, and the blank that shakes
  const [fill, setFill] = useState<Fill | undefined>();
  const [picked, setPicked] = useState<number | null>(null);
  const [slipped, setSlipped] = useState(false);
  const [shaking, setShaking] = useState<string | null>(null);
  // a change of How much of a table starts the Drill over: the cells it asked are no longer the blank ones
  const extentSeen = useRef(extent);
  useEffect(() => {
    if (extent === undefined || extentSeen.current === undefined) {
      extentSeen.current = extent;
      return;
    }
    if (extentSeen.current === extent) return;
    extentSeen.current = extent;
    forgetDrill(drillKey);
    setDrill(undefined);
    setFill(undefined);
    setPicked(null);
  }, [extent, drillKey]);
  // a table with no form his has nothing for Review to ask: it is not offered until a form opens (mw-svw421.28), whatever the extent shows
  const his = levels ? availableCount(pattern, levels).available : 0;
  const canDrill = levels !== undefined && his > 0;
  const cells = levels && extent ? shownCells(table, levels, extent) : [];
  const shown = new Set(cells.map(({ place }) => place));
  const run = runOf(drill, shown);
  const score = run && mode === 'drill' ? scoreOf(run) : undefined;
  const started = run !== undefined && (run.open !== null || run.graded.size > 0 || run.kept.size > 0);
  // a run whose cells the table no longer shows (his levels changed under it) is over
  const live = fill && fill.asking.every((place) => shown.has(place)) ? fill : undefined;
  const fillDone = live ? fillScore(live).done : false;
  const langOf = (form: string): ParadigmCell['lang'] => cells.find(({ cell }) => cell.form === form)?.cell.lang ?? 'el';
  const startFilling = () => {
    setPicked(null);
    setSlipped(false);
    setShaking(null);
    setFill(startFill(cells.map(({ place, cell }) => ({ place, form: cell.form })), Math.random));
  };
  /** The run's first slip puts the table in Review, due now, as a Drill's first Missed does (one write a run). */
  const told = (before: Fill, next: Fill): Fill => {
    if (next.slips === before.slips || next.slipWritten) return next;
    // Review asks Greek cells only: a Hebrew table's slip stays in its Fill
    if (!hebrewTable) void recordDrillMiss(PARADIGM_KIND, table.id).catch((error: unknown) => console.error('could not record the miss', error));
    return slipWritten(next);
  };
  const pick = (id: number) => {
    setPicked(picked === id ? null : id);
    setSlipped(false);
  };
  const place = (cellPlace: string, tileId?: number) => {
    const id = tileId ?? picked;
    if (!live || id === null) return;
    const result = placeTile(live, id, cellPlace);
    if (!result.changed) return;
    setTapped(cellPlace);
    setFill(told(live, result.fill));
    setPicked(null);
    setSlipped(!result.right);
    if (!result.right) setShaking(cellPlace);
  };
  const showRest = () => {
    if (!live) return;
    setFill(told(live, showTheRest(live)));
    setPicked(null);
    setSlipped(false);
  };
  const reveal = (place: string) => {
    setTapped(place);
    if (!drillOf(drillKey)) startRun(drillKey, [...shown]);
    setDrill(revealCell(drillKey, place));
  };
  const grade = (place: string, right: boolean) => {
    let next = gradeCell(drillKey, place, right);
    // the run's first miss puts the table in Review, due now, as a missed Review cell would (one write a run, as a round's row takes one outcome)
    if (!right && !next.missWritten) {
      next = markMissWritten(drillKey);
      // Review asks Greek cells only: a Hebrew table's miss stays in its Drill
      if (!hebrewTable) void recordDrillMiss(PARADIGM_KIND, table.id).catch((error: unknown) => console.error('could not record the miss', error));
    }
    setDrill(next);
  };
  // the tutor is told the table, the mode, the cell in focus and the word (paradigmTalk); the talk is the table's own
  // while the table is filled, the forms showing are the cells he has filled: the tutor is told them as a Drill's revealed cells
  const filling = live !== undefined;
  const fillRun: Drill | undefined = live && { asking: live.asking, graded: new Map([...live.placed, ...live.shown].map((place) => [place, true] as const)), open: null, kept: new Set(), missWritten: live.slipWritten };
  const talk = paradigmTalk(table, filling ? 'drill' : mode, lemma, levels && extent ? { levels, extent, drill: filling ? fillRun : run, cell: tapped ?? lit, word, parse, filling } : undefined);
  const { both } = useLanguageInHand();
  useReportScreen({ name: 'Paradigms', facts: [...languageFact(hebrewTable ? 'hbo' : 'grc', both || hebrewTable), ...talk.facts], kept: screenRef(`paradigms.${table.id}`) });
  const ask = () => askTheTutor({ question: paradigmQuestion(table.name, talk.focus.revealed.length, talk.focus), focus: talk.focus });
  return (
    <>
      <ScreenHeader title={table.name} back={back} action={<ExtentChips settingKey="paradigmExtent" name={EXTENT_SWITCH_NAME} current={extent} size="header" />} />
      <main className="screen min-h-0 flex-1 px-4 pt-3">
        {word && parse ? <WordLine word={word} parse={parse} lit={lit !== undefined} hebrew={hebrewTable} /> : null}
        <p data-testid="table-available" className="text-lg font-semibold">
          {levels && extent ? availableText(availableCount(table, levels, extent), extent) : '…'}
        </p>
        <p data-testid="mode-help" className="text-base text-muted">
          {levels && extent ? (live ? fillHelp(picked !== null, slipped, fillDone) : modeHelp(mode, extent, cells.length, his)) : '…'}
        </p>
        {/* the row's buttons share one oneTap key, 'paradigms:header': Start again goes and Fill the table (flex-1) spreads over its place, so the second tap of a double tap would start filling (mw-fnvjof.17.339) */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {filling ? null : <Chips name="Mode" current={mode} options={MODES} onChoose={(next) => next !== mode && replaceHash(paradigmHash({ ...address, mode: next as ParadigmMode }))} />}
          {canChoose ? (
            <Chips name="Forms" current={lemma ? 'word' : 'pattern'} options={FORM_VIEWS} onChoose={(next) => next !== (lemma ? 'word' : 'pattern') && replaceHash(paradigmHash({ ...address, mode, own: next === 'word' }))} />
          ) : null}
          {!filling && cells.length > 0 ? (
            <button type="button" onClick={() => oneTap('paradigms:header', startFilling)} className={`${BUTTON} flex-1`}>
              Fill the table
            </button>
          ) : null}
          {filling && !fillDone ? (
            <button type="button" onClick={() => oneTap('paradigms:header', showRest)} className={`${BUTTON} flex-1`}>
              Show
            </button>
          ) : null}
          {filling ? (
            <button
              type="button"
              onClick={() =>
                oneTap('paradigms:header', () => {
                  setFill(undefined);
                  setPicked(null);
                })
              }
              className={`${BUTTON} flex-1`}
            >
              Stop filling
            </button>
          ) : null}
          {mode === 'drill' && started && !filling ? (
            <button
              type="button"
              onClick={() =>
                oneTap('paradigms:header', () => {
                  forgetDrill(drillKey);
                  setDrill(undefined);
                })
              }
              className={`${BUTTON} flex-1`}
            >
              Start again
            </button>
          ) : null}
        </div>
        {levels && extent ? (
          <Table
            table={table}
            levels={levels}
            extent={extent}
            mode={mode}
            drill={run}
            fill={live ? { run: live, picked: picked !== null, shaking, onPlace: place, onShaken: (cellPlace) => setShaking((now) => (now === cellPlace ? null : now)) } : undefined}
            lit={lit}
            onReveal={reveal}
            onGrade={grade}
            onFocus={setTapped}
          />
        ) : null}
        {live && !fillDone ? (
          <NextBar>
            <div className="max-h-[40dvh] overflow-y-auto">
              <FillTray tiles={live.tiles} picked={picked} langOf={langOf} onPick={pick} />
            </div>
          </NextBar>
        ) : null}
        {live && fillDone ? <FillEnd fill={live} onAgain={() => oneTap('paradigms:fill', startFilling)} /> : null}
        {!filling && score?.done && run ? <DrillEnd drill={run} onMissedAgain={() => oneTap('paradigms:end', () => setDrill(drillMissed(drillKey)))} /> : null}
        <div className="mt-4 flex gap-2">
          {/* Review asks a Greek table's cells; a Hebrew table is drilled here, in its own Drill, until Review draws Hebrew cells */}
          {hebrewTable ? null : (
            <button
              type="button"
              disabled={inReview !== false || !canDrill}
              onClick={() => void ensureScheduled(PARADIGM_KIND, [table.id])}
              className={`${BUTTON} text-accent disabled:text-muted`}
            >
              {inReview ? 'In Review' : 'Drill this table'}
            </button>
          )}
          {ai ? (
            <button type="button" onClick={ask} className={`${BUTTON} text-accent`}>
              Ask the tutor
            </button>
          ) : null}
        </div>
        {levels && !canDrill && inReview === false && !hebrewTable ? (
          <p data-testid="drill-locked" className="mt-2 text-base text-muted">
            Unlock a form first: Review has nothing to ask of this table yet.
          </p>
        ) : null}
      </main>
    </>
  );
}

/**
 * A table by itself, in Learn, with the cell `cell` lit and brought into view (mw-indx1x6.6: the layer a 'Study this' row opens over a drill, src/review/StudyThis.tsx): the pattern as this
 * screen draws it, by his levels and How much of a table, so a form he has not unlocked is locked here too. It has no Drill and tells the tutor nothing.
 */
export function TableAt({ table, cell }: { table: Paradigm; cell?: string }) {
  const levels = useLiveQuery(listLevels, []);
  const extent = useParadigmExtent();
  if (!levels || !extent) return null;
  return <Table table={table} levels={levels} extent={extent} mode="learn" drill={undefined} lit={cell} onReveal={() => {}} onGrade={() => {}} onFocus={() => {}} />;
}

export function ParadigmsScreen() {
  const levels = useLiveQuery(listLevels, []);
  const extent = useParadigmExtent();
  const address = paradigmOf(useAddress());
  const table = paradigmById(address.table);
  return table ? <ParadigmWord key={table.id} table={table} address={address} levels={levels} extent={extent} /> : <ParadigmList levels={levels} extent={extent} />;
}
