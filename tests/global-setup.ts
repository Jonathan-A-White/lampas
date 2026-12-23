import { writeIndex } from '../scripts/audio-index.mjs';
import { decideLxxRealData, realProbe, snapshotMorpheus } from './support/lxx-real-data';
import { KEPT_SHIPS_ENV, keptShips, makeSharedRoot, SHARED_SHIP_ENV } from './support/lxx-shared-ship';
import { startRunTmp } from './support/run-tmp';

// Pin the zone for the whole run, before any worker starts, so clock-format tests pass on a host in any zone.
export default function setup(): () => void {
  process.env.TZ = 'UTC';
  // Every temporary folder of the run (the ones the tests make with mkdtemp(join(tmpdir(), ...)) and the ones their child processes make) lives in ONE folder of the run's own, made first so the
  // copies below are made inside it too; TMPDIR is pointed at it before any worker starts and the folder is removed last, pass or fail. A killed run's folder is removed by the next run once it is over a day old
  // (tests/support/run-tmp.ts, mw-fnvjof.17.494).
  const runTmp = startRunTmp();
  // The recorded voice's index is made from its book files and is not committed (scripts/audio-index.mjs): made once here, before any worker reads it.
  writeIndex();
  // Decide once, before the workers, whether the tests that read the real git-ignored Septuagint sources run, and say so in one line of the gate's log (tests/support/lxx-real-data.ts, mw-cv2w9um).
  // The Morpheus cache is copied once, so a cache rebuilt or pruned on the Laptop while this run goes on changes nothing it reads (mw-u2w5klk.501); the copy is removed when the run ends.
  const snapshot = snapshotMorpheus(decideLxxRealData(realProbe()));
  process.env.LAMPAS_LXX_REAL_DATA = JSON.stringify(snapshot.real);
  process.stdout.write(`${snapshot.real.line}\n`);
  // The BASE and the MODEL build of the whole Old Testament that the real-data tests share live in a directory made here, only when those tests run; the first test file to ask makes each, and this teardown removes them
  // (tests/support/lxx-shared-ship.ts, mw-fnvjof.17.487). The builds themselves are kept in node_modules/.cache, named by a hash of their inputs, for the next run of the same inputs: the gate's shards (mw-fnvjof.17.526).
  const shared = snapshot.real.run ? makeSharedRoot() : undefined;
  if (shared) {
    process.env[SHARED_SHIP_ENV] = shared.root;
    process.env[KEPT_SHIPS_ENV] = keptShips(snapshot.real);
  }
  return () => {
    shared?.cleanup();
    snapshot.cleanup();
    runTmp.cleanup();
  };
}
