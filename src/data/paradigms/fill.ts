// src/data/paradigms/fill.ts — Fill the table (mw-fnvjof.17.316): the Drill the other way round. The Drill gives the place and asks for the form; here the forms are given, as shuffled
// tiles under the table, and he places each in its cell. The cells emptied are the ones the table shows under How much of a table (shownCells: open and not-yet ones, never a locked or
// a hidden one). A tile placed in a cell that has its form stays; a wrong one goes back to the tray and is a slip; Show fills the rest. The run is learn-kit/table's (mw-g2cslw4.2);
// what stays here is shownCells over Lampas's paradigm, whose cells name ideas where the kit's name needs. The screen keeps the run while it is open, and the first slip of a run is
// what it tells Review (recordDrillMiss, as a Drill's first Missed).
import { shownCells as kitShownCells, fillOf, fillScore, placeTile, showTheRest, slipWritten, startFill, tileFits, type Fill, type FillScore, type Tile } from 'learn-kit/table';
import type { GrammarExtent } from '../grammar/extent';
import type { CellStanding, Levels, Paradigm, ParadigmCell } from './index';
import { kitLevels, kitTable, originalOf } from './kit';

export { fillOf, fillScore, placeTile, showTheRest, slipWritten, startFill, tileFits, type Fill, type FillScore, type Tile };

/** The cells the table shows, in its order, each with its name and standing: open and notYet are shown (asked by the Drill, emptied by Fill the table); outside, locked and absent ones are not. */
export function shownCells(table: Paradigm, levels: Levels, extent: GrammarExtent): { place: string; cell: ParadigmCell; standing: CellStanding }[] {
  return kitShownCells(kitTable(table), kitLevels(levels), extent).map(({ place, cell, standing }) => ({ place, cell: originalOf(cell), standing }));
}
