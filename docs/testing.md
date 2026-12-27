# Testing behind the licence gate

Lampas opens for anyone (mw-8m9dyu.1): `src/main.tsx` wraps the app in `LicenceProvider` (`src/gate/LicenceProvider.tsx`), which runs the
licence check on the phone's key (`src/gate/useLicenceCheck.ts`) and gives the app one state, `useLicence()`: `'licensed'`, `'not-licensed'` or
`'checking'`. Nothing is refused by it yet. The `Gate` component (Unlock until a licence is held) is kept for its own tests; the Unlock screen
is the page `#/unlock`. A test that needs a licensed phone answers the licence lookup or starts from a key it knows; a test that needs the
reader with no licence does nothing (`openUnlicensed(page)` in `tests/e2e/unlocked.ts` only quiets the network and the tip). This page names
the one place the key lives and how a test seeds it.

<!-- toc -->

- [The device key's storage (the test seam)](#the-device-keys-storage-the-test-seam)
  - [Seeding a known key in Playwright](#seeding-a-known-key-in-playwright)
  - [Seeding a key in a Gherkin step](#seeding-a-key-in-a-gherkin-step)
- [A new question card's settling moment](#a-new-question-cards-settling-moment)
- [The tutor's tests](#the-tutors-tests)
- [Settings (`src/config.ts`)](#settings-srcconfigts)
- [The Greek dial's start level (the test seam, mw-3ased2.2)](#the-greek-dials-start-level-the-test-seam-mw-3ased22)
- [The shared fakes](#the-shared-fakes)
- [Speech and the microphone fakes](#speech-and-the-microphone-fakes)
- [The Septuagint tests that read the real, git-ignored sources (mw-cv2w9um)](#the-septuagint-tests-that-read-the-real-git-ignored-sources-mw-cv2w9um)
- [Waits](#waits)
- [A real-time sleep in a test (mw-t5shinh.6)](#a-real-time-sleep-in-a-test-mw-t5shinh6)
- [Temporary folders (mw-fnvjof.17.494)](#temporary-folders-mw-fnvjof17494)

<!-- /toc -->

## The device key's storage (the test seam)

- Place: `window.localStorage`, under the key **`lampas.deviceKey`** (`DEVICE_KEY_STORAGE_KEY` in `src/config.ts`).
- Value: the private key as 64 lower-case hex characters (a number from 1 up to the curve order).
- It lives outside the Dexie database on purpose (`src/data/db.ts` is shared by other stories).
- Made once on first open (`getOrCreateDeviceKey`, `src/services/deviceKey.ts`) and never rewritten while it is
  valid. A stored value that is not a usable key (not hex, zero, past the curve order) is replaced by a new one.
- The Unlock screen shows the matching **public** key (33 bytes, 66 hex chars) in `data-testid="device-key"`;
  that is what Postern's Key screen issues a licence to.

The seam is a storage location, not a bypass: the gate still asks the chain whether that key holds a licence
minted by the issuer. A seeded key with no licence is `'not-licensed'` (and `#/unlock` says so).

### Seeding a known key in Playwright

Write the key before the app boots, then load the page:

```ts
await page.addInitScript((hex) => window.localStorage.setItem('lampas.deviceKey', hex), PRIVATE_KEY_HEX);
await page.goto('/');
await expect(page.getByTestId('device-key')).toHaveText(PUBLIC_KEY_HEX);
```

`tests/e2e/unlocked.ts` has `seedDeviceKey(page, hex)`, and the well-known pair the specs use
(`SEED_PRIVATE_KEY` = 1, `SEED_PUBLIC_KEY` = `0279be66…1798`).

A live test (for example the tutor's) that needs the real reader seeds a key whose licence is on testnet and lets
the real lookup run. A test that must not touch the network uses `openUnlocked(page)`: it seeds the key, plants the
offline-grace memory (`lampas.licenceHeld` = `{"publicKeyHex": …, "at": <ms>}`, good for 24 h) and refuses every
WhatsOnChain request, so the check opens on its remembered "held" answer (`useLicence()` is `'licensed'`).

### Seeding a key in a Gherkin step

```ts
window.localStorage.setItem('lampas.deviceKey', '00'.repeat(31) + '01');
render(<Gate issuer={ISSUER} check={stub}><App /></Gate>);
```

`features/gate.feature` has the scenario ("A key stored through the test seam is the device key"); its steps are in
`features/steps/gate.steps.tsx`. Unit and feature tests give `Gate` a `check` stub and a `now` clock; they never
touch the network. `fetchLicenceStatus` is tested with bsv-kit's `FakeChainReader` (`tests/unit/licence-check.test.ts`); `tests/support/licence-chain.ts` builds the mint, transfer and issuer-revoke transactions it reads.

Opt-in live check, not in the gate: `npm run check:licence -- <public key>` asks testnet what the gate would answer (held, revoked, indexing or none).

## A new question card's settling moment

A question card (the placement's, Review's, the Quick test's) ignores taps for `SETTLE_MS` (450 ms, `src/ui/settle.ts`) after it appears,
so the second tap of a double tap on Next chooses nothing. Tests tap the instant a card is drawn, so `tests/setup.ts` sets `settle.ms` to 0
and `openUnlocked(page)` plants `lampas.settleMs` = `0`; `features/double-tap.feature` and `tests/unit/settle.test.tsx` put the moment back.

One guard in the shell (`src/ui/tapGuard.ts`, started once by App; mw-5r3p30.597) swallows taps for the same moment after any screen change (what
`screenOf` reads in the address: the route, the Verse view, a Paradigms table) and after any element of role `dialog` or `alertdialog` (every sheet,
drill screen and confirm card) is put in or taken out of the page, and after a tap on a link that leaves the app (`target="_blank"` or another origin or
scheme: Adopted in <version>, a study resource, Listen in Audible; mw-5r3p30.457, `tests/e2e/your-requests.spec.ts` counts the tabs), so the second tap of a double tap reaches nothing; no screen or sheet has code of
its own for it. The same holds for the speaking bar: a tap that takes it out of the page (its Stop, mw-82lb97i.44) and a tap that brings it in (a Play:
the bar was not on the page at the tap and came within the moment of it, mw-ar5k42b.27; `tests/e2e/play-double-tap.spec.ts`) swallow taps for the moment.
A spec or step that puts the moment back must wait it out (`SETTLE_MS + 100`) before its first tap on a screen or sheet that just
opened, before a tap beneath one that just closed, and before its next tap after a Play that started a reading (`pageTime`; a reading too short to
outlast the moment needs a slower fake voice) or after a fake tutor's or mill's answer that is read aloud the instant a tap or a hold's release sent for it
(a real answer takes seconds; `tests/e2e/reading-drill.spec.ts`, `tests/e2e/double-tap-guard.spec.ts` mw-1vuvq6.10); `features/tap-guard.feature`, `features/sheet-double-tap.feature`, `tests/unit/tap-guard.test.tsx`
(which fails on a modal in `src/` without a dialog role, and on a file that asks for its own moment) and `tests/e2e/double-tap-guard.spec.ts` hold the proof.
That spec double-taps on the page's clock (`tapTwice`, whose `between` may give the second tap another point when this size draws the Tester's control
elsewhere) and waits for a new screen with `pageTime`; a screen that waits on its data is drawn in real time, so a target is measured once it is still.

## The tutor's tests

- `features/tutor.feature` runs against `tests/support/fake-postern.ts`: signed `/api/challenge`, `/api/me`, `/api/messages`;
  its mill opens the grist with its own key and answers it (`autoReply`, or held until `answer(...)`); `licensed = false`
  answers 401 `no_licence`, `down = true` makes every call fail as an unreachable backend does. Steps stub `fetch` so
  `https://postern.allmymind.org` goes to the fake and `/data/...` to the committed chapter files, and shorten
  `tutorTimings.pollMs`.
- `tests/unit/tutor-wait.test.ts` holds the wait to a phone on mobile data: its `overLink` gives a page's headers at once and its
  body at a set rate, or never (a stall), and `history()` gives the phone old records, so a wait that read from `since=0` or let one
  stalled page hold it up fails there (mw-5r3p30.269). The fake's POST names the grist's own `seq`, as Postern does.
- A test opens the tutor through `openTutor()`, never by a click on a button the tutor door replaces (mw-5r3p30.881; `tests/unit/open-tutor-only.test.ts`
  names the files that still assert an old button itself, and part C2 of mw-5r3p30.843 deletes them with it). It is a two-finger tap, as the app's door
  hears it (`src/tutor/door.ts`): `features/steps/open-tutor.ts` sends the touch events to the document and finds the Talk sheet beside its own markup;
  `tests/e2e/open-tutor.ts` sends them through CDP, with or without `hasTouch`. Both send the fingers of `tests/support/two-finger.ts`, and both wait out the
  600 ms in which the app drops a click after a tap that opened the tutor, so the next click in the test lands. What the tap asks about is the app's choice
  (the newest thing a screen or sheet registered with `useDoorTarget`): open the Verse view first (`openVerseView`, or `openTalkAbout(page, n)`) for a verse, a word sheet for a word.
- A step that asks the tutor about a verse of the open chapter calls `askAboutVerse(user, n, text)` (`features/steps/ask-verse.ts`, mw-indx1x6.30): the verse's
  number by `findButton`, the Verse view by its own attribute, `openTutor()`, the question in one paste, Send, and a wait for `answeredTurn()` (the newest turn
  with an answer, once the sheet shows no question waiting). A step after it reads the sheet with `answeredTurn()`, `verseTalk()` or `queryTalkSheet()`
  (`open-tutor.ts`), inside a `waitFor` when it waits for something drawn later; never `screen.getByRole('dialog')`, which walks the Reader behind the sheet on
  every call. vitest-cucumber gives each step its own 20 s test and a step failed by that timeout goes on running into the steps after it
  (`tests/unit/step-ask-about-verse.test.ts` holds tutor-links, tutor-works and tutor-copy to it). A step whose next step waits on the mill, not on the answer, calls
  `sendAboutVerse(user, n, text)`, the same step without that last wait (about-you and memory-tutor); the other tutor step files still have their own ask.
- `tests/e2e/tutor.spec.ts` (in `npm run shots`, shots `ask.png` and `answer.png`) routes Postern's origin to the same fake
  from Playwright (`tests/support/playwright-postern.ts`); the app's real signing and sealing run.
- `tests/e2e/tutor-live.spec.ts` is the true end-to-end test, Playwright project `live`, run by `npm run e2e:live` only. It
  tests the **deployed** build: the project's `baseURL` is `LAMPAS_LIVE_URL` or `https://lampas.allmymind.org`, it builds nothing
  and starts no preview server (`LAMPAS_E2E=live` leaves out the config's `webServer`), because Postern's CORS allows only that
  origin and a localhost preview ends 'Could not reach the tutor'. It therefore proves a landing only after the deploy. It
  seeds the device key from `process.env.LAMPAS_TEST_KEY`, or the line `LAMPAS_TEST_KEY=<hex>` in
  `~/.config/mw/lampas-test.env`, through the seam above, lets the real gate look the licence up on testnet, asks about
  Romans 8:28 and waits up to 120 s for an answer that mentions συνεργεῖ or συνεργέω. With no key, or a backend that does not
  answer `/api/challenge`, it prints `SKIP tutor-live: <reason>` and reports skipped, never passed. The key is never printed.
  It needs the mill to know the app (`lampas` in `[grist-apps]`, `POSTERN_APPS` `lampas=lampas`) and spends one grind of fuel.

## Settings (`src/config.ts`)

| Name | Env var | Default |
| --- | --- | --- |
| issuer public key | `VITE_LAMPAS_ISSUER` | the Governor's issuer key `035666d4…44c4` (public); a blank value means the default |
| collection | none | `lampas` |
| chain | `VITE_LAMPAS_CHAIN` | `testnet` (bsv-kit reads testnet only so far) |
| Postern door | `VITE_POSTERN_DOOR` | `https://postern.allmymind.org` |
| sermon index service (mw-qtu3zvz.5, docs/sermons.md 'When online') | `VITE_SERMONS_URL` | `https://sermons.allmymind.org`; empty in the tests (`vitest.config.ts`), `setSermonsUrl` puts one in; `.env.example` |

Vite bakes these in at build time: set the variable for `npm run build`.

## The Greek dial's start level (the test seam, mw-3ased2.2)

A new phone is placed on both dials at 0, English only (`placeInterest`, `src/main.tsx`: `placeGreekInterest` and then the Hebrew dial), which hides every Greek and Hebrew setting, the Reader's Greek view and the word sheet. A spec that is not about the dial needs the whole app, so `playwright.config.ts` gives every context the localStorage key **`lampas.greekInterestStart`** = `5` (All in) through `use.storageState`; the phone is placed there instead of at 0. The Hebrew dial's seam is **`lampas.hebrewInterestStart`**, read beside it and, absent, following it (so the config's `5` places both at 5, and a spec that wants another Hebrew step sets that key as well); `startAtAllIn` is unchanged in effect. `tests/e2e/greek-dial.spec.ts` overrides it with an empty storage state and starts as a new reader does. A spec that makes its own context (`browser.newContext`, `launchPersistentContext`) does not get the config's storage state: it calls `startAtAllIn(context)` (`tests/e2e/greek-start.ts`). jsdom features and unit tests do not run `main.tsx`: an unplaced phone reads Greek 5 and Hebrew 0, so they see every Greek row until one calls `setGreekInterest` (the welcome does, for a new reader).

## The shared fakes

CLAUDE.md's Tests keeps one short line for this; the bullet was moved here word for word (mw-ar5k42b.5) to keep CLAUDE.md under its 16,000 bytes.

- Unit tests live in `tests/unit/`; shared fakes in `tests/support/` (`fake-registration.ts` fakes a
  service worker registration; `fake-postern.ts` is a Postern backend with a mill that opens the grist and answers it,
  used by features/tutor.feature and, through `playwright-postern.ts`, by tests/e2e/tutor.spec.ts; `stalled-fetch.ts` is a fetch that
  never answers, or whose body never ends, and that rejects as a real one does when its signal is aborted). Tests run in jsdom, `fake-indexeddb`, `TZ=UTC`.

What `fake-postern.ts` answers is in 'The tutor's tests' above; the speech, microphone and wake-word fakes are in the next section.

## Speech and the microphone fakes

Speech and the microphone are never faked by hand (mw-it6qk5.3): they are voice-kit's honest fakes (`voice-kit/testing/speech` and `/mic`: an utterance
  takes `150 + 60 x words` ms and fires start, boundaries and end, `cancel()` interrupts the one being spoken, a recogniser sends interim words as a clip
  plays). Feature steps use `tests/support/fake-speech.ts` (`stubSpeech`: `finish()`, `finishAll()`, `advance(ms)`, `calls`, `spoken`, on a manual clock,
  `tests/support/manual-clock.ts`) and `tests/support/fake-mic.ts` (`stubMic()`, `advance(ms)`); Playwright specs use `tests/support/honest-fakes.ts`
  (`honestSpeech(page, {langs, msPerWord})`, `honestMic(page)`). A screen that holds on a verse being spoken or a clip being recorded needs a slow reader
  (`msPerWord`) or a long hold; `tests/e2e/fake-media.ts` also fakes playing a clip.
A Playwright spec that expects the phone's voice to read the MSB's English calls `noRecording(page)` (`tests/e2e/no-recording.ts`) before its first `goto`: Bible voice starts on
  Recording on Wi-Fi only, so a chapter David has timed plays his recording from openbible.com and the faked speech says nothing (mw-fnvjof.17.289). A reference's heading is heard
  as words ('Judges 1 through 5', `src/speech/spokenReference.ts`).
The wake word 'Hey Lampas' is voice-kit's fake too (`voice-kit/testing/handsfree`; mw-rl10piw.6): vitest uses `tests/support/fake-wake.ts` (`stubWake()`, its `say()`,
  `listening`, `failWith(kind)`; `serveWakeModel()` answers the model's fetch), Playwright `honestWake(page)`, `sayWake(page)` and `wakeListening(page)` in `honest-fakes.ts`.
  A test of the session moves its waits by `handsFreeSeam.clock` (a `ManualClock`) and calls `resetHandsFree()` between tests (`src/handsFree/session.ts`). `handsFreeSeam.chime` is a spy for the kit's two chimes (an open and a close, the lower one that ends a follow-up window); delete it afterwards (features/steps/hands-free-ask.steps.tsx).
  Which input the wake opens (src/handsFree/wakeInput.ts) is tested on a phone with several inputs: `stubPhoneInputs(inputs)` (`tests/support/fake-mic.ts`) gives the honest
  microphone a list for enumerateDevices and opens each by its id with its own name and silence; `hearStreams(wake, rate)` (`fake-wake.ts`) makes the fake wake hand the
  given stream's samples to `onInput`, as the real startWake does (tests/unit/hands-free-car-mic.test.tsx). A live input plays the clip over the room's noise, which never
  stops (a real microphone never gives exact zeros, so the wake's watch on a live input does not take the clip's end for a dropped route); `soundMs` and `soundAgainMs`
  make it fall to exact zeros after that long and come back (a route torn down, a call muting the phone's microphone: mw-5r3p30.1242).

## The Septuagint tests that read the real, git-ignored sources (mw-cv2w9um)

`tests/unit/lxx-align-choose.test.ts` 'Genesis 1 to 11 with the model pass' (and the `lxx:align-choose` command test) read `data/raw/lxx` and `data/lxx/morpheus`, which are git-ignored, so they used to be skipped
in every gate but the Laptop's main checkout and a story that broke their invariant landed green. `tests/global-setup.ts` now decides once (`tests/support/lxx-real-data.ts`) and prints one line in the gate's log,
`lxx real-data tests (...): RUN on the sources of <where>` or `SKIPPED, <why>`:

- the sources are looked for in the cwd, then in the Laptop's checkout `/home/jwhite/lampas`; the test gives `runShip` their directories (`rawDir`, `morpheusDir`), so no `npm run lxx:link` is needed;
- the cwd's own real directories (the Laptop's main checkout): the tests always run;
- borrowed sources (a leftover link, or the Laptop's checkout) under a story's work: they run only when the work (the branch against `main`, plus uncommitted files) touches a path of `WATCHED` in `tests/support/lxx-watched.ts` (the scripts the ship runs, the verse
  map `scripts/data/tvtms.ts` among them, the files it reads, the tests), so a leftover link cannot fail a gate on data the story did not change; if git cannot say what changed they run. An import or a file the ship gains
  goes into `WATCHED`, or into `tests/unit/lxx-real-data-watched.test.ts` with why not, which fails until it is in one (mw-u2w5klk.349.139);
- borrowed sources and nothing that differs from `main` (`HEAD` is `main` or an ancestor of it, nothing staged, unstaged or untracked): a run of `main` itself, not of a story's work, so they run and the line says `nothing differs from main`. The daily whole pass of `main` is such a run, in a scratch checkout (mw-fnvjof.17.529);
- no sources anywhere (cloud hosts): skipped with that one line, never a failure; `LAMPAS_LXX_REAL=run|skip` forces it.
- the Psalms and Isaiah model-pass tests run the ship with `--no-morpheus`, so they ask `lxxRawData()`: the same directory and verdict, except that a checkout holding `data/raw/lxx` and no Morpheus cache still runs them (mw-u2w5klk.349.144).
- A test that needs the whole Old Testament shipped asks for a shared build, never ships its own (mw-fnvjof.17.487): `const plain = await sharedShip('base')` (no model pass, `alignDir: ''`) `const model = await sharedShip('model')` and `const runs = await sharedShip('runs')` (the books with an `ok` row in `data/lxx/align` only, `runsOnly`: the chapters as the aligner leaves them, with `lexicon-grc-lxx.json` beside them, the stage the suspect pairs are judged at) from `tests/support/lxx-shared-ship.ts`, each giving `{ dir, log, shipped }`: the directory to read (`<dir>/<book>/<n>.json`), the ship's own lines and its `Shipped`. A hook or test that asks takes `SHARED_SHIPS_TIMEOUT_MS` (`tests/support/timeouts.ts`, 60 minutes: it may wait for two builds, mw-u2w5klk.349.475), and `tests/unit/hook-timeouts.test.ts` fails, naming the file, when one does not. The first test file of the run to ask makes the build and prints one line, `lxx shared ship: the BASE build was made once for this run, in N s`; every other file waits for it and reads the same read-only directory, so a test must not write into it. `tests/global-setup.ts` makes the run's directory (`LAMPAS_LXX_SHARED_SHIP`) when the real-data tests run and removes it at the end. A build that fails fails every file that asks, with the build's own error; a build is read only once its `.done` file is written. A finished build is also kept for the next run (mw-fnvjof.17.526: the gate's six shards are six runs), in `node_modules/.cache/lampas-lxx-ships/<hash>/` (`LAMPAS_LXX_KEPT_SHIPS`), which `npm ci` clears. The next run of the same inputs links those files into its own directory and prints `lxx shared ship: the BASE build was not made again: an earlier run of the same inputs kept it`. The hash is of `BUILD_INPUTS` (`scripts/`, `src/`, `data/lxx` without its Morpheus cache, the few other files the ship reads), the raw sources, the run's Morpheus snapshot and Node's version, so a change to any of them builds again; a ship that comes to read a file outside them needs that file added to `BUILD_INPUTS`. A failed build, or one whose inputs changed while it ran, is not kept, and a run removes what other inputs kept. To force a build, `rm -rf node_modules/.cache/lampas-lxx-ships`. A test that wants other options (`books`, `runsOnly`, `--no-morpheus`, its own choices) keeps its own `runShip`. `tests/unit/lxx-shared-ship.test.ts` proves the helper with a fake build, and walks the ship's imports against `BUILD_INPUTS`.

Other `skipIf` tests in `tests/` on a git-ignored path: `tests/unit/supplied-words.test.ts` (`data/raw/msb_nt_tables.tsv`); the catalogue, sermon-archives and match-export tests wait on the vault's Logos export (outside the repo).

## Waits

CLAUDE.md's Tests keeps one short line for these two rules; the bullets were moved here word for word (mw-ar5k42b.5) to keep CLAUDE.md under its 16,000 bytes.

- Every jsdom `findBy*`/`waitFor` waits `ASYNC_WAIT_MS` (`tests/support/timeouts.ts`, 20 s: the preset's 10 s times `LOADED_HOST_SCALE` 2, mw-indx1x6.134; set in `tests/setup.ts`; a loaded host outruns the library's 1 s): never pass a shorter `timeout:` and give `vi.waitFor` one (`tests/unit/async-wait.test.ts` greps for both).
- A step that checks what the bus heard waits for it (`tests/support/published.ts`: `expectPublished(() => list, expected)` for a list a step file fills, `expectLatest(kind, check)` for the newest event of a kind): a screen can write before it publishes (mw-5r3p30.389; `tests/unit/published-wait.test.ts` fails on an `expect(list)` or `expect(latest(...))` with no wait).
- "Within N s" is counted on the app's time, never as a difference of `Date.now()` on the host's (a loaded host took 7.7 s of a 3 s claim, mw-rl10piw.81): `holdTheClock()` before what sets the app's timers, then `withinOnTheHeldClock(ms, done)` (`tests/support/held-clock.ts`); under it wait with `vi.waitFor`, not Testing Library's `waitFor`.

A wait on the clock alone (a sleep) is the next section.

## A real-time sleep in a test (mw-t5shinh.6)

`npm run lint` refuses, in `tests/**` and `features/steps/**`, `page.waitForTimeout(...)`, a `new Promise` that resolves on `setTimeout`, and a call of `sleep`/`delay`/`pause` with a number or a name ending `_MS`
(`eslint-rules/no-real-time-wait.js`, held by `tests/unit/no-real-time-wait.test.ts`). The fixes, in order: wait on the condition (`expect.poll`, `findBy`, `waitFor`); drive the page clock or `vi` fake timers;
and, only for a window in which nothing must happen, mark the line or the line above `// a real-time wait: <reason>` (`// a real-time hold: <reason>` counts too). Not a shorter timeout, a loop on `Date.now` or a helper under another name.
The sleeps already there are counted per file in `eslint-suppressions.json` (`eslint . --suppress-rule local/no-real-time-wait`): a file that gains a sleep is refused and ESLint lists every sleep in it; `npm run lint`
passes on unused suppressions (`--pass-on-unpruned-suppressions`), so removing a sleep sends no story back.

A feature step that holds a finger on a word past `LONG_PRESS_MS` does it through `stayDownPastLongPress(() => user.pointer({ keys: '[MouseLeft>]', target }))` (`tests/support/finger-down.ts`, mw-fnvjof.17.266): it holds back the one timer the app sets for `LONG_PRESS_MS` and runs it, so no real half-second passes; the step lifts the finger after. A step that waits for `history.back()` waits for `popstate`, not 30 ms. A window in which nothing must happen and no event ends it keeps a `// a real-time wait: <reason>` line.

A unit test that lets the work already queued run uses `afterTurns()` / `oneTurn()` / `untilTurns()` (`tests/support/turns.ts`, turns of the task queue, not milliseconds); a guard's moment counted on `performance.now` or `Date.now` is let pass by moving that clock on (`vi.spyOn(performance, 'now')`, marked `// clock:`), and a fake mill that answers late under `vi.useFakeTimers()` delays through `onTheFakeClock(ms)` (`tests/support/fake-clock-delay.ts`, mw-fnvjof.17.272), which throws under real timers so it cannot become a sleep.

A browser spec waits on the app's own ready state through `tests/e2e/app-ready.ts` (mw-fnvjof.17.113), not on a first element and a guess: `appReady(page, { reader: { weave: 'solid' } })` returns when the chapter text is drawn, nothing is `aria-busy`, the fonts are loaded, the Reader has taken its settings (`main[data-reader]`'s `data-weave` / `data-view`) and the header's and screen's boxes hold still over three frames; `workerReady` / `workerControls` wait for a real service worker to install (up to `WORKER_INSTALL_MS`; a spec that uses them raises its test timeout past it); `expectInWindow(measure, { min, below })` waits for a measured number to be inside its whole window (a poll for one side and a one-shot look at the other fails while a scroll is still arriving). `tests/e2e/app-ready.spec.ts` holds the helper.

A browser spec that reads a thing the page is still bringing (the Study this row under a wrong answer, the verse a Listen has lit scrolled into its box) waits through `untilSettled(look, problem)` in `tests/support/settled.ts` (mw-fnvjof.17.236): `look` is one read of the page as plain data, `problem` says in a sentence what is wrong with it (null when nothing is), and the wait looks again, polling, until nothing is wrong and gives that look back; a one-shot look taken the moment a nearby element shows reads the thing on its way on a loaded host. `tests/e2e/settled.spec.ts` holds the helper. The same file holds the waits that stand in for a sleep where nothing is to change (mw-fnvjof.17.250): `afterFrames(page)` waits for the browser's own frames (a scroll event and the state it sets are done by then; not for a page under `page.clock`, which fakes `requestAnimationFrame`), `untilStill(page, selectors)` waits until no transition runs (the Immersive reader's bars slide 200 ms), the fonts are loaded and the named boxes are the same over five frames, and returns them, `untilPlaceKept(page, min)` waits for the Reader's place to be written to the phone, and the waits that stand for a hold: `afterRestore` (waits for the Reader's `data-restoring`, which `main[data-reader]` carries from the asking for a saved place until the text has stayed still 400 ms, mw-fnvjof.17.255; no real-time hold) and the one real-time hold left, `afterTwoFingerTap` (the Reader drops a click for 600 ms after a two-finger tap, so a spec that taps a button next waits it out). A drill spec that needs a WRONG answer picks an option that is not the card's right answer (read from the card's props in `tests/e2e/study-this.spec.ts`), never 'the first option' (right on every card of a short drill about once in 100).

`npm run lint` also refuses, in `tests/e2e/**` and `features/steps/**`, a raw write of the Greek or Hebrew dial (`'greekInterest'`, `'hebrewInterest'` as a row's `key`, an object's property or the argument of `put`, `keep`, `set...`;
`eslint-rules/no-raw-interest-write.js`, held by `tests/unit/no-raw-interest-write.test.ts`): a bare level skips what tapping its step also sets (the Weave Solid at 2, the Greek view at 4, `BRINGS` in
`src/data/repositories/greekInterest.ts`), so the spec draws a screen the Governor never sees (mw-fnvjof.17.74). An e2e puts a phone at a level with `putAtLevels(page, { greek, hebrew }, extra)` (or `rowsAtLevels` inside its own
transaction) from `tests/e2e/greek-start.ts`, which writes the level and what the steps up to it bring (held against the dial itself by `tests/unit/greek-start-helper.test.ts`); a line that must write a bare level says
`// a raw level: <reason>`. A feature step does the same through `putAtLevels({ greek, hebrew }, extra)` (written into the store) or `settingsAtLevels(...)` (an object for a helper that opens the app with settings) from
`features/steps/levels.ts` (held by `tests/unit/step-levels.test.ts`); `ENGLISH_READER` is the extra for a scenario of a reader who chose the English view, the Weave Off and the English order after the climb (mw-fnvjof.17.80).

`npm run lint` also refuses, in `src/**`, an import of a higher layer from a lower one (`eslint-rules/no-layer-inversion.js`, layers in `eslint-rules/layers.js`, held by `tests/unit/layers.test.ts`; mw-6ww.175.12): data (`src/data/`, `src/config.ts`) < shared (`src/ui/`, `src/services/`) < features (everything else), so `src/data` importing a screen, or `src/ui` importing `src/AskTutor.tsx`, is an error. The 183 breaks there when the rule came are listed as `importer -> imported` in `eslint-rules/layer-inversions.json`; that list may only get shorter. When you fix one, delete its line and lower `INVERSIONS_RECORDED` in `eslint-rules/layers.js` by one (the test fails on a line that is no longer a break, and on a list longer than the count). Never add a line: move what the file needs down a layer (a type, a constant) or pass it in.

A unit test that runs a real vite build (`viteBuild` of `tests/support/child-build.ts`, 240 s, more as the load per core passes 1, up to four times that) is not in a vitest shard: list it in `BUILD_PART_FILES` (`tests/support/build-part.ts`), and `vitest.config.ts` leaves it out of every shard and runs it alone under `TZ=UTC LAMPAS_TESTS=build npx vitest run`, the gate's build part (mw-5r3p30.1167; held by `tests/unit/build-part.test.ts`, which fails on a unit test or step file that builds and is in neither list). `npx vitest run <file>` on a build test finds nothing without `LAMPAS_TESTS=build`. A feature scenario that needs a build goes in `features/build.feature` (steps `features/steps/build.steps.ts`, one build made once for all its scenarios, in `BUILD_PART_FILES` beside the unit test); `BUILDS_IN_SHARDS` is empty and stays so (mw-5r3p30.1175).

## Temporary folders (mw-fnvjof.17.494)

A run keeps every temporary folder in ONE folder of its own, so a test never cleans up after itself in `/tmp` and a failing test leaves nothing. `tests/support/run-tmp.ts` `startRunTmp()` makes `lampas-run-XXXXXX` under the system's temp directory, points `TMPDIR`, `TMP` and `TEMP` at it before any worker starts (every `mkdtemp(join(tmpdir(), ...))` of a test, a child process or a browser then lands inside it) and its `cleanup` removes it, read-only trees included. `tests/global-setup.ts` does it for vitest and `tests/playwright-global-setup.ts` (the `globalSetup` of `playwright.config.ts`) for Playwright; both remove the folder when the run ends, pass or fail. A killed run leaves that one folder: the next run removes every `lampas-run-*` folder over a day old and leaves a younger one alone (it may be another run's, going on beside this one). So a new test may `mkdtemp(join(tmpdir(), 'name-'))` and need not remove it; a script run by hand (outside a run) still removes its own. `tests/unit/run-tmp.test.ts` holds it.
