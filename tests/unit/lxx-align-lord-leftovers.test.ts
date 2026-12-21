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
// that is keyed with its book's shared 'added-<book>' reason has not been read against its own verse.
describe("the 'God', 'master' and 'Christ' leftovers of the sidecars", () => {
  it("none is keyed with a shared 'added-' reason", () => {
    const shared = expectBooks().flatMap((book) => {
      const sidecar = readExpect(book)!;
      return Object.values(sidecar.chapters)
        .flatMap((c) => c.leftovers ?? [])
        .filter(([key, why]) => /:(god|lord|master|christ)$/.test(key) && why.startsWith('added-') && why in sidecar.reasons)
        .map(([key, why]) => `${book} ${key}: ${why}`);
    });
    expect(shared).toEqual([]);
  });
});
