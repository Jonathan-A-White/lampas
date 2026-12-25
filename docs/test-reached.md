# The tests a change can reach

`npm run test:reached -- <changed files>` runs them (`scripts/test-reached.ts`; the rule is `scripts/tests/reach.ts`). `--list` prints each test file and why it is picked, and runs nothing.
Every changed file of a branch: `npm run test:reached -- $(git diff --name-only --no-renames origin/main...)`.

**What it runs**, in three vitest runs. A red one is run to its end, and the next is not started:

1. smoke: `scripts/tests/smoke.txt`, under 2 minutes in all.
2. the test files you name, and the reached ones that turned a landing red before (`scripts/tests/failed-before.txt`).
3. the rest of the reached ones.

A test is reached when it loads a module that imports a changed file (a type-only import does not count), or one that names the file, or a folder it is in, in a string. A path worked out from data is not seen, and a folder only hashed to name a cache is left out (`notARead`). A changed file no test reaches is printed as `no test reaches: ...`.

Which files are tests (`isTest`) and which set a run up (`STOOD_ON`) are written by hand in the script; `tests/unit/test-reached.test.ts` fails when either differs from `vitest.config.ts` (`test.include`, `setupFiles`, `globalSetup`).

The tests that run the real build (`features/steps/build.steps.ts`, `tests/unit/build-chunk-names.test.ts`) are not picked for a source file only because the build bundles it, on purpose: the short gate runs `npm run build` itself, and the nightly whole run takes them. A file they name (`index.html`; `src/sw.ts` for `build.steps.ts`) still picks them.

**When it runs everything**, and prints why: a set-up file (`vitest.config.ts`, `vite.config.ts`, `tests/setup.ts`, `tests/global-setup.ts`), anything one of them imports at run time (through other modules too; `vitest.config.ts`'s alias `tests/support/pwa-register.ts` counts; the script's `ALIAS` is a copy, and `tests/unit/test-reached.test.ts` fails when the two differ), a `tsconfig*.json`, or a dependency in `package.json` or the lockfile changed (a new version number alone does not count).

What they import that does **not** bring the whole suite (`ONLY_SOME` in `scripts/test-reached.ts`), and the tests that cover it; a new import brings the whole suite until it is added there and here:

- `pwa-manifest.ts`: the app's manifest; `tests/unit/manifest.test.ts`, `themes.test.ts`, `app-words.test.ts`.
- `pwa-precache.ts`: what the built worker keeps; `tests/unit/manifest.test.ts`, `sw-data-route.test.ts` and the others that import it.
- `build-version.ts`: the version stamp; `tests/unit/build-version.test.ts`. It also stamps every test's `__APP_VERSION__`, and one that cannot load stops any run.
- `scripts/audio-index.mjs`: makes the recorded voice's index before the run; `tests/unit/audio-index.test.ts`.
- `tests/support/lxx-shared-ship.ts`: the Septuagint's shared builds; `tests/unit/lxx-shared-ship.test.ts`, the `lxx-align-choose*.test.ts` files and the rest that load it.
- `tests/support/lxx-watched.ts`: the list that says which changes run the real-data Septuagint tests; `tests/unit/lxx-real-data.test.ts`, `lxx-real-data-watched.test.ts` and every test that reads the real data.

**How a test joins the smoke list**: add its path at the end of `scripts/tests/smoke.txt` with `# <date> <what it caught>`. One the nightly run finds red goes there; one that turns a landing red goes in `failed-before.txt`.

**To check the rule**: `npm run test:reached -- --replay tests/fixtures/reached/landings.json` asks it about 83 old red landings, and fails if it would have missed one.
