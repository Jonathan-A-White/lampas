// tests/unit/lxx-align-lord-leftovers.test.ts — the 'Lord' words no Greek word holds (story mw-u2w5klk.349.265, a finding of mw-u2w5klk.349.263).
// A sidecar (data/lxx/align/<code>.expect.json) names each English content word that has no Greek word, with why. A 'Lord' with no Greek is the one most likely to be a pairing slip
// (a κύριος word sits in most verses, and 'Lord' is the English of θεός as well), so each is read against its verse and Swete's Greek and its why is its own sentence, one that names
// the Greek of that verse: a shared reason ('added-exo') says only that Brenton adds words somewhere in the book, and is not a reading of this verse.
import { describe, expect, it } from 'vitest';
import { expectBooks, readExpect } from '../../scripts/lxx/align-expect';

const lords = (): Array<{ book: string; key: string; why: string; shared: boolean }> =>
  expectBooks().flatMap((book) => {
    const sidecar = readExpect(book)!;
    return Object.values(sidecar.chapters)
      .flatMap((c) => c.leftovers ?? [])
      .filter(([key]) => /:lord$/.test(key))
      .map(([key, why]) => ({ book, key, why, shared: why in sidecar.reasons }));
  });

describe("the 'Lord' leftovers of the sidecars", () => {
  it("each has a reason of its own that names the Greek of its verse, not a reason the book shares", () => {
    const all = lords();
    expect(all.length, 'there are some').toBeGreaterThan(0);
    expect(all.filter((l) => l.shared).map((l) => `${l.book} ${l.key}: ${l.why}`)).toEqual([]);
    for (const l of all) expect(l.why, `${l.book} ${l.key}`).toMatch(/Greek|Swete|κύρι|θεο|Κύρι/);
  });

  // 2 Samuel 2:5 'toward your lord, even toward Saul, the anointed of the Lord': Swete's ἐπὶ τὸν κύριον ὑμῶν Σαούλ has a κύριος word, which the model pass had given to 'the anointed of the Lord', so 'your lord' had no Greek.
  it("has no 'Lord' leftover in 2 Samuel 2:5: 'your lord' renders κύριον", () => {
    expect(lords().filter((l) => l.book === '2sa').map((l) => l.key)).not.toContain('2:5:lord');
  });
});

// Story mw-u2w5klk.349.271, a finding of .265: the same slip hides behind 'God', 'Lord', 'master' and 'Christ' (English of θεός, κύριος, Χριστός), so a leftover of those words
// that is keyed with a reason its book shares has not been read against its own verse. Story mw-u2w5klk.349.304: the first test looked only at a shared 'added-<book>' reason, and
// Genesis 16:13, 17:7, 17:19, 24:3, 31:13, 31:50, 35:14 and Ecclesiastes 2:26 hid behind 'paired-or-added-...' and 'no-greek-...' (the first of them names 'God' in 17:19 as a pair
// the aligner made, which would be a wrong pair), so the test now refuses any reason the book shares (a reason named for the one verse, Proverbs 6:18's '6:18 hateful to God', is that verse's own), and the plural and 'saviour' forms.
describe("the 'God', 'master', 'Christ' and 'saviour' leftovers of the sidecars", () => {
  it("none is keyed with a reason its book shares", () => {
    const shared = expectBooks().flatMap((book) => {
      const sidecar = readExpect(book)!;
      return Object.values(sidecar.chapters)
        .flatMap((c) => c.leftovers ?? [])
        .filter(([key, why]) => /:(god|gods|lord|lords|master|masters|christ|saviour|saviours)$/.test(key) && why in sidecar.reasons && !why.startsWith(key.split(':').slice(0, 2).join(':') + ' '))
        .map(([key, why]) => `${book} ${key}: ${why}`);
    });
    expect(shared).toEqual([]);
  });
});

// Story mw-u2w5klk.349.312, a finding of .304: the same slip hides behind 'son', 'father', 'king' and 'angel' (English of υἱός, πατήρ, βασιλεύς, ἄγγελος), so a leftover of those
// words keyed with a reason its book shares ('added-2sa', 'paired-or-added-...') has not been read against its own verse. Each is paired by a fix row, or has a why of its own that
// names the Greek of its verse (a 'son' Brenton supplies for a bare genitive).
describe("the 'son', 'father', 'king' and 'angel' leftovers of the sidecars", () => {
  it("none is keyed with a reason its book shares", () => {
    const shared = expectBooks().flatMap((book) => {
      const sidecar = readExpect(book)!;
      return Object.values(sidecar.chapters)
        .flatMap((c) => c.leftovers ?? [])
        .filter(([key, why]) => /:(son|sons|father|fathers|king|kings|angel|angels)$/.test(key) && why in sidecar.reasons)
        .map(([key, why]) => `${book} ${key}: ${why}`);
    });
    expect(shared).toEqual([]);
  });
});
