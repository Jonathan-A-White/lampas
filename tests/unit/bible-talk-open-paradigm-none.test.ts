// mw-fnvjof.17.353: open-paradigm-none opened "subjunctive", "optative" or "verb-endings" in about 1 run in 6 when he asked for the
// optative table, which Lampas does not have: the model took the nearest table (the grind keeps 10000 bytes of room: the rule stays about as long as it was). The rule must say a table the list lacks gets no
// `do`, and the nearest table is not it. The model's side is proved by `mw grist eval lampas bible-talk --example open-paradigm-none`.
import { describe, expect, it } from 'vitest';
import { instructionsOf } from '../../scripts/grind-parts';
import '../support/grinds-in-graph';

const flat = (s: string): string => s.replace(/\s+/g, ' ');
const text = instructionsOf('bible-talk');
const rule = flat(text.slice(text.indexOf('## Opening a paradigm table'), text.indexOf('## Opening a paradigm table') + 1500));

describe('the open-paradigm rule when his table is not on the list (mw-fnvjof.17.353)', () => {
  it('says a table the list lacks gets no `do`, and the nearest table is not opened in its place', () => {
    expect(rule).toMatch(/A table that list lacks \(the optative\): no `do`, never the nearest \(not subjunctive\)/);
  });

  it('keeps a table of the list opening on his ask', () => {
    expect(rule).toMatch(/`do` `open-paradigm` with `table` the id of Links to a paradigm table that fits/);
  });
});
