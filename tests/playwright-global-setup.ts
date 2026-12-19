import { startRunTmp } from './support/run-tmp';

// A browser run keeps every temporary folder (a spec's mkdtemp, a browser profile Playwright makes) in one folder of its own, pointed at before any worker starts and removed
// when the run ends, pass or fail (tests/support/run-tmp.ts, mw-fnvjof.17.494). Playwright calls this once, in the runner's process, ahead of the workers.
export default function setup(): () => void {
  return startRunTmp().cleanup;
}
