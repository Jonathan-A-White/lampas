import { writeIndex } from '../scripts/audio-index.mjs';
import { decideLxxRealData, realProbe, snapshotMorpheus } from './support/lxx-real-data';

// Pin the zone for the whole run, before any worker starts, so clock-format tests pass on a host in any zone.
export default function setup(): () => void {
  process.env.TZ = 'UTC';
  // The recorded voice's index is made from its book files and is not committed (scripts/audio-index.mjs): made once here, before any worker reads it.
  writeIndex();
  // Decide once, before the workers, whether the tests that read the real git-ignored Septuagint sources run, and say so in one line of the gate's log (tests/support/lxx-real-data.ts, mw-cv2w9um).
  // The Morpheus cache is copied once, so a cache rebuilt or pruned on the Laptop while this run goes on changes nothing it reads (mw-u2w5klk.501); the copy is removed when the run ends.
  const snapshot = snapshotMorpheus(decideLxxRealData(realProbe()));
  process.env.LAMPAS_LXX_REAL_DATA = JSON.stringify(snapshot.real);
  process.stdout.write(`${snapshot.real.line}\n`);
  return snapshot.cleanup;
}
