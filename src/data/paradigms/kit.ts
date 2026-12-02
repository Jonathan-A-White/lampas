// src/data/paradigms/kit.ts — the thin wrapper between Lampas's paradigm tables and learn-kit/table (mw-g2cslw4.2). The kit's cell names the `needs` a learner must have
// where Lampas's names its `ideas`, and the kit's Levels maps a need to its Level where Lampas's maps an idea to `{ level }`. The 25 table files keep their `ideas`; this
// file reads them as needs. A kit table is made once per paradigm (the cells are the paradigm's own, with `needs` laid beside `ideas`) and every cell the kit hands back is
// the paradigm's own cell again (`originalOf`), so no caller sees the difference.
import type { Level } from 'learn-kit/graph';
import type { Cell as KitCell, Levels as KitLevels, Table as KitTable } from 'learn-kit/table';
import type { Paradigm, ParadigmCell } from './types';

/** A Lampas cell as the kit reads it: the cell with its ideas as `needs`. */
export type NeedyCell = ParadigmCell & KitCell;

const tables = new WeakMap<Paradigm, KitTable<NeedyCell>>();
const originals = new WeakMap<NeedyCell, ParadigmCell>();

/** One cell as the kit reads it (not kept: for a lone cell). */
export const needyCell = (cell: ParadigmCell): NeedyCell => ({ ...cell, needs: cell.ideas });

/** The paradigm as a kit table, kept per paradigm. */
export function kitTable(table: Paradigm): KitTable<NeedyCell> {
  let made = tables.get(table);
  if (!made) {
    made = {
      id: table.id,
      name: table.name,
      columns: table.columns,
      rows: table.rows.map((row) => ({
        label: row.label,
        group: row.group,
        cells: row.cells.map((cell) => {
          const needy = needyCell(cell);
          originals.set(needy, cell);
          return needy;
        }),
      })),
    };
    tables.set(table, made);
  }
  return made;
}

/** The paradigm's own cell that a kit cell stands for. */
export const originalOf = (cell: NeedyCell): ParadigmCell => originals.get(cell) ?? cell;

/** Lampas's levels (an idea to `{ level }`) as the kit reads them (a need to its Level): a view, not a copy, since the kit asks only `get`. */
export function kitLevels(levels: ReadonlyMap<string, { level: Level }>): KitLevels {
  const view = { get: (id: string): Level | undefined => levels.get(id)?.level, has: (id: string): boolean => levels.has(id), get size(): number { return levels.size; } };
  return view as unknown as KitLevels;
}
