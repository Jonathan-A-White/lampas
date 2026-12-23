# The tests a change can reach

`npm run test:reached -- <changed files>` runs them (`scripts/test-reached.ts`; the rule is `scripts/tests/reach.ts`). `--list` prints each test file and why it is picked, and runs nothing.
Every changed file of a branch: `npm run test:reached -- $(git diff --name-only --no-renames origin/main...)`.

**What it runs**, in three vitest runs. A red one is run to its end, and the next is not started:

1. smoke: `scripts/tests/smoke.txt`, under 2 minutes in all.
2. the test files you name, and the reached ones that turned a landing red before (`scripts/tests/failed-before.txt`).
3. the rest of the reached ones.

A test is reached when it loads a module that imports a changed file (a type-only import does not count), or one that names the file, or a folder it is in, in a string. A path worked out from data is not seen, and a folder only hashed to name a cache is left out (`notARead`). A changed file no test reaches is printed as `no test reaches: ...`.

**When it runs everything**, and prints why: `vitest.config.ts`, `vite.config.ts`, `tests/setup.ts`, `tests/global-setup.ts`, a `tsconfig*.json`, or a dependency in `package.json` or the lockfile changed (a new version number alone does not count).

**How a test joins the smoke list**: add its path at the end of `scripts/tests/smoke.txt` with `# <date> <what it caught>`. One the nightly run finds red goes there; one that turns a landing red goes in `failed-before.txt`.

**To check the rule**: `npm run test:reached -- --replay tests/fixtures/reached/landings.json` asks it about 83 old red landings, and fails if it would have missed one.
