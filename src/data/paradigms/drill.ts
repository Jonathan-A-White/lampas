// src/data/paradigms/drill.ts — the Drill's state, per table, kept while the page lives (mw-irpgqi.2; it was revealed.ts, the Study mode's revealed cells):
// going to the Reader with Ask the tutor and coming Back finds the table as he left it. Not kept across a close: a drill starts over. The Drill itself (a run asks the
// blank cells, a tap opens one, Had it or Missed grades it, the score, Drill the missed again) is learn-kit/table's, a value each step takes and gives (mw-g2cslw4.2); what
// stays here is the page's map of drills by table and the throw for a table whose drill has not started. Nothing here reads the store or the screen.
import {
  drillMissed as kitDrillMissed,
  gradeCell as kitGradeCell,
  markMissWritten as kitMarkMissWritten,
  revealCell as kitRevealCell,
  scoreOf,
  startRun as kitStartRun,
  type Drill,
  type Score,
} from 'learn-kit/table';

export { scoreOf, type Drill, type Score };

const drills = new Map<string, Drill>();

/** The drill of a table, or undefined while none has started (every cell blank, nothing graded). */
export const drillOf = (table: string): Drill | undefined => drills.get(table);

const put = (table: string, drill: Drill): Drill => {
  drills.set(table, drill);
  return drill;
};

const started = (table: string): Drill => {
  const drill = drillOf(table);
  if (!drill) throw new Error(`no drill of ${table} has started`);
  return drill;
};

/** Starts a run that asks `asking`, nothing graded; `kept` are the cells shown but not asked. */
export const startRun = (table: string, asking: readonly string[], kept: ReadonlySet<string> = new Set()): Drill => put(table, kitStartRun(asking, kept));

/** A tap on a blank cell of the run: it is the open one (a cell open before goes back to blank, ungraded). A cell not asked, or graded already, changes nothing. */
export const revealCell = (table: string, place: string): Drill => put(table, kitRevealCell(started(table), place));

/** Had it (`right`) or Missed on the open cell: graded, and no cell is open. */
export const gradeCell = (table: string, place: string, right: boolean): Drill => put(table, kitGradeCell(started(table), place, right));

/** The run's first miss has been written. */
export const markMissWritten = (table: string): Drill => put(table, kitMarkMissWritten(started(table)));

/** Drill the missed again: a run of the missed cells; the had ones (this run's and earlier runs') stay shown. */
export const drillMissed = (table: string): Drill => put(table, kitDrillMissed(started(table)));

export function forgetDrill(table: string): void {
  drills.delete(table);
}

/** For tests: the page starts over. */
export function forgetDrills(): void {
  drills.clear();
}
