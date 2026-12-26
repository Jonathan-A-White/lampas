// tests/support/lxx-watched.ts: the list tests/support/lxx-real-data.ts reads to decide whether a gate on borrowed sources runs the real-data Septuagint tests (WATCHED).
// It is alone in its file, apart from that decision, so that a line added to it reaches the tests that read the real data and not the whole suite (mw-svhwiaj.33; docs/test-reached.md). Keep nothing else here.
/**
 * The paths whose change makes a borrowed-data run worth it: a file, or the start of one. Every input of the ship and of its model-pass staleness check is here, or tests/unit/lxx-real-data-watched.test.ts names it
 * with why not; that test fails on an import the ship gains that is neither (mw-u2w5klk.349.139: a change to the verse map, scripts/data/tvtms.ts, ran none of these tests and landed main red).
 */
export const WATCHED = [
  // the derivation, the aligner, the ship and the Morpheus cache's key; the books' choices, model rows and sidecars, the known answers and the books' reports
  'scripts/lxx/', 'data/lxx/choices/', 'data/lxx/recheck/', 'data/lxx/align/', 'data/lxx/known/', 'docs/lxx-align/', 'docs/lxx-report.md', 'docs/lxx-grammar-gaps.md',
  // what the ship runs outside scripts/lxx/: the Septuagint's build, the verse map, Brenton's English, the lexicon's reader and its glosses, the parsing codes, the rule of a linked chunk, Lampas's verse counts
  'scripts/data/', 'scripts/data-build-lxx.ts', 'scripts/data-build.ts', 'src/data/gloss.ts', 'src/data/irregular-aorists.ts', 'src/data/lastVerse.ts', 'src/data/parseCode.ts', 'src/reader/septuagint.ts', 'public/data/index.json',
  // the app's Weave, which tests/unit/weave-lxx-every-word.test.ts and lxx-align-choose-gen.test.ts draw over the ship's output (mw-u2w5klk.349.145): the weave itself, what lays its words out and what reads them
  'src/data/weave.ts', 'src/copy/format.ts', 'src/diagram/request.ts', 'src/diagram/weave.ts', 'src/memorize/target.ts', 'src/reader/VerseText.tsx', 'src/reader/useWoven.ts', 'src/services/reading.ts', 'src/speech/readAloud.ts',
  // the tests that read the real data, and what they share
  'tests/support/lxx-real-data.ts', 'tests/support/lxx-watched.ts', 'tests/support/lxx-shared-ship.ts', 'tests/unit/lxx-align-choose', 'tests/support/lxx-align-choose.ts', 'tests/unit/lxx-english.test.ts', 'tests/unit/lxx-unpaired.test.ts', 'tests/unit/lxx-choices-refused.test.ts', 'tests/unit/lxx-choices-persian-and-boast.test.ts', 'tests/unit/lxx-choices-batch-files.test.ts', 'tests/unit/lxx-choices-names-read.test.ts', 'tests/unit/lxx-gen-hebrew-names-lemma.test.ts', 'tests/unit/lxx-hebrew-names-common-lemma.test.ts', 'tests/unit/lxx-rechoose.test.ts', 'tests/unit/lxx-gen-sara.test.ts', 'tests/unit/lxx-choices-unused.test.ts', 'tests/unit/lxx-recheck-unused.test.ts', 'tests/unit/lxx-known-unused.test.ts', 'tests/unit/lxx-ship-jos-chapters.test.ts', 'tests/unit/lxx-ship-held-chapters.test.ts', 'tests/unit/lxx-ship-swete-column-chapters.test.ts', 'tests/unit/lxx-align-low-confidence.test.ts', 'tests/unit/lxx-tvtms-last-verse-audit.test.ts', 'tests/unit/lxx-swete-numbering.test.ts', 'tests/unit/weave-lxx-every-word.test.ts', 'tests/unit/lxx-verse-edges-next.test.ts',
] as const;
