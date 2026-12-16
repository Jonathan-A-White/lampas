# The Bible data

`npm run data:build` turns two public sources into `public/data/`: `index.json` and one JSON file per chapter,
`public/data/<book>/<chapter>.json`, for all 27 books of the New Testament (260 chapters, about 30 MB uncompressed). The JSON is
committed; the raw downloads are not. `npm run data:build:ot` does the same for the 39 books of the Old Testament, with the Hebrew words kept
(929 chapters, about 75 MB; 'The Old Testament data' below). The app loads one chapter at a time through `src/data/chapter.ts`
(`loadChapter`, `wordLemma`, `wordGloss`, `wordParse`) and never reads the short keys below directly.

**The rule (mw-uqlxea):** a chapter says its source language (`lang`: `'grc'` or `'hbo'`) and its translation (`translation`: `'msb'`); the word and chunk keys are the same for every source language.
The reader, the word sheet, the voices and the drills read the chapter's `lang` (`sourceLanguage(chapter)`) and never assume Greek; code that says 'greek' where it means 'the source language' is generalised when touched, never in a rename sweep.

<!-- toc -->

- [Building](#building)
- [Sources and licences](#sources-and-licences)
- [Pinned sources (mw-5r3p30.1004)](#pinned-sources-mw-5r3p301004)
- [`index.json`](#indexjson)
- [`lexicon.json`](#lexiconjson)
- [Drill answers (`q` of `lexicon.json`, mw-5r3p30.1000)](#drill-answers-q-of-lexiconjson-mw-5r3p301000)
  - [Hand corrections (`scripts/data/drill-corrections.ts`)](#hand-corrections-scriptsdatadrill-correctionsts)
- [`lemma-forms/<lemma>.json` (outside `public/data`)](#lemma-formslemmajson-outside-publicdata)
- [`frequency.json`](#frequencyjson)
- [`<book>/<chapter>.json`](#bookchapterjson)
- [Poetry lines](#poetry-lines)
- [Variants](#variants)
- [Variant English](#variant-english)
- [The RP 2026 overlay](#the-rp-2026-overlay)
- [The RP 2026 English](#the-rp-2026-english)
- [Changes to the sources](#changes-to-the-sources)
- [The maps' index (not in `public/data`)](#the-maps-index-not-in-publicdata)
- [The Logos Atlas's map list (not in `public/data`)](#the-logos-atlass-map-list-not-in-publicdata)
- [The Old Testament data](#the-old-testament-data)
  - [Source and licences](#source-and-licences)
  - [The build](#the-build)
  - [Heading changes](#heading-changes)
  - [The keys for a Hebrew word](#the-keys-for-a-hebrew-word)
  - [`lexicon-hbo.json` and `frequency-hbo.json`](#lexicon-hbojson-and-frequency-hbojson)
  - [Sizes (2026-10-25)](#sizes-2026-10-25)
- [The Septuagint data](#the-septuagint-data)
  - [What a chapter holds](#what-a-chapter-holds)
  - [`index.json`, `lexicon-grc-lxx.json` and the notices](#indexjson-lexicon-grc-lxxjson-and-the-notices)
  - [The build and what it refuses](#the-build-and-what-it-refuses)
- [The spaced schedule (Dexie v10)](#the-spaced-schedule-dexie-v10)
- [Grammar levels (Dexie v11)](#grammar-levels-dexie-v11)
- [Offline](#offline)
  - [The offline copy (`src/data/offlineCopy.ts`, mw-lcv9z3g.1)](#the-offline-copy-srcdataofflinecopyts-mw-lcv9z3g1)
- [Recorded audio timings (`public/data/audio`)](#recorded-audio-timings-publicdataaudio)
  - [The timing maker (`scripts/audio-timings/`)](#the-timing-maker-scriptsaudio-timings)
- [The places of each book (not in `public/data`)](#the-places-of-each-book-not-in-publicdata)
- [The sermon index (`public/sermons`, not in `public/data`)](#the-sermon-index-publicsermons-not-in-publicdata)
- [Cross-references](#cross-references)
  - [A book's file](#a-books-file)
  - [The build](#the-build-1)
  - [What the build printed](#what-the-build-printed)

<!-- /toc -->

## Building

```bash
npm run data:build     # downloads data/raw/msb_nt_tables.tsv, data/raw/tbesg.txt and data/raw/byztxt-v3.3.2/*.csv if absent, then writes public/data
```

`data/raw` is git-ignored and the download is skipped for a file already there. A second run changes no file:
the output is deterministic and a file is rewritten only when its bytes differ. Files in `public/data` that the
build no longer produces are deleted. Tests use the small slices in `tests/fixtures/data/` and never the network.
A fresh checkout or host needs nothing copied in: `npm run data:build` on an empty `data/raw` fetches every source at its pinned bytes ('Pinned sources'), and on a clean tree
ends `260 chapters, 0 files written`, and `git status` stays clean (the drill report's lines are in code-unit order, as `npm run drill:build` writes them). A build with fewer inputs (`variants`, `rp2026`, `tagnt` or `pinSources` off) writes its drill report and untagged and guessed lists beside the raw downloads, not over the committed files (`reportFiles`, `isFullBuild` in scripts/data-build.ts).

## Sources and licences

| Source | Licence | Used for |
| --- | --- | --- |
| Majority Standard Bible NT tables, https://majoritybible.com/msb_nt_tables.tsv | public domain | the Byzantine Greek, its Strong's numbers, Robinson-Pierpont (RP) parsing codes, transliteration, and the MSB English aligned word by word |
| Robinson-Pierpont 2018 apparatus, https://github.com/byztxt/byzantine-majority-text tag `v3.3.2`, `csv-unicode/ccat/with-variants` | public domain | the variant readings of each chapter's `variants` ('Variants' below) |
| STEPBible TBESG (Translators Brief lexicon of Extended Strongs for Greek), https://github.com/STEPBible/STEPBible-Data | CC BY 4.0, credit STEPBible / Tyndale House, Cambridge | lemma, gloss and definition per Strong's number |
| STEPBible TAGNT (Translators Amalgamated Greek New Testament), the same repository, `Translators Amalgamated OT+NT/` | CC BY 4.0, credit STEPBible / Tyndale House, Cambridge | the Strong's number and parsing of the words of the variant readings that the text does not have ('Tagged words' below, `docs/sources/tagnt.md`) |
| CrossReferences.org cross-references, Berean Standard Bible edition, https://github.com/CrossReferences-org/bible-cross-references tag `v2.3`, `tsv/crossreferences_bsb.tsv` | CC BY 4.0, credit CrossReferences.org; derived from the Treasury of Scripture Knowledge (public domain). What allows the download: the repository's README, "The cross-reference data in this repository is licensed under CC BY 4.0.", its data page, "The cross-reference data is released under CC BY 4.0 — use it freely, just credit the project." (https://crossreferences.org/project/data/), and CC BY 4.0 Section 2(a)(1), the right to "reproduce and Share the Licensed Material, in whole or in part; and produce, reproduce, and Share Adapted Material" | every file of `public/xrefs/`: the phrases and their references ('Cross-references' below) |
| OpenBible.info cross-references, https://a.openbible.info/data/cross-references.zip (the file dated 2026-12-14) | CC BY 4.0, credit OpenBible.info. What allows the download: the page offers it, "Download all the cross-reference data (2 MB .zip)" (https://www.openbible.info/labs/cross-references/), under its foot's "Unless otherwise indicated, all content is licensed under a Creative Commons Attribution License.", and the file's first line ends `#www.openbible.info CC-BY 2026-12-14` | the votes that say which references of a group over 12 stand before the fold (`more` in `public/xrefs/<book>.json`); no vote is shipped |

The table's Greek is the Robinson-Pierpont 2005 edition, not 2018: `docs/greek-edition.md` (`npm run greek:edition`) has the word-by-word comparison.

`ATTRIBUTION.md` names both. TBESG's definitions are Abbott-Smith's; the build changes them (see Changes).

## Pinned sources (mw-5r3p30.1004)

The committed data is built from these bytes, and the build stops, naming the file, on any other (`delete data/raw/<file>` fetches it again). Nothing lives only in `/tmp`.

| Source | Where it lives | The pin | In `scripts/` |
| --- | --- | --- | --- |
| TAGNT, the two files | STEPBible-Data at two commits, `051e2bca` (Mat-Jhn) and `5af03266` (Act-Rev): a commit's URL always serves the same bytes | `TAGNT_SHA256`, both files one after another | `data/tagnt.ts` `TAGNT_FILES` |
| TBESG | STEPBible-Data at commit `805360e4` (2025-04-16) | `TBESG_SHA256` | `data-build.ts` `TBESG_URL`, `data/pins.ts` |
| MSB NT table | majoritybible.com, which has no versioned URL | `MSB_SHA256` after `MSB_EDITS` | `data/pins.ts` |
| Apparatus (byztxt) | the repository at tag `v3.3.2` | `VARIANTS_SHA256` | `data/variants.ts` |
| RP 2026 | the zip at `RP2026_URL` | `RP2026_SHA256` | `data/rp2026.ts` |
| CrossReferences.org's cross-references | GitHub's zip of the repository at tag `v2.3`: a tag's zip is the same bytes | `XREFS_TAG_SHA256` | `xrefs-build.ts`, `data/pins.ts` |
| OpenBible.info's cross-references | `cross-references.zip`, which has no versioned URL | `OPENBIBLE_XREFS_SHA256` | `xrefs-build.ts`, `data/pins.ts` |

STEPBible changed only the licence header of TAGNT and TBESG on 2026-11-02 (after the pin); the data rows are the same, so the commits are the last before it.
The MSB table has changed one thing since the pin: Matthew 15:30's "Jesus'" now has a typographic apostrophe. `MSB_EDITS` names the line and puts it back, and the file in
`data/raw` is then written with the pinned bytes, so the committed data stays as it is (a re-pin to the curly one would rewrite `public/data/mat/15.json` and the ladder,
`npm run ladder`). If upstream changes anything else of the MSB table, the build stops at its sha256 and nothing else keeps the pinned bytes: hand back to the Mayor to choose between a reviewed
re-pin (read the diff of the new file against what the committed chapters say) and keeping the pinned file somewhere durable (a release asset of the repository).

**To change a pin** (a reviewed re-pin, never to make a failing build pass): fetch the new bytes into an empty directory, `diff` them against `data/raw`'s and read every difference;
put the new commit URL or edit in the table's file above and the new sha256 beside it (`sha256sum`; TAGNT's is of the two files one after another in `TAGNT_FILES` order);
delete `data/raw/<file>`; run `npm run data:build` and `npm run drill:build`; commit the data in its own commit and say in the story what changed in it.

## `index.json`

```json
{"books":[{"code":"rom","name":"Romans","chapters":16,"verses":[32,29,31,25,21,23,25,39,33,21,36,21,14,26,33,24],"fingerprints":["0123456789ab","..."],"lang":"grc"}]}
```

The 66 books in canon order, Genesis to Revelation (`CANON` in `src/data/canon.ts`; `tests/unit/books.test.ts` holds it equal to this file). `lang` is the language the book is read in: `hbo` for the 39 of the Old Testament, `grc` for the 27 of the New. `code` is lower-case: the Old Testament's
`gen exo lev num deu jos jdg rut 1sa 2sa 1ki 2ki 1ch 2ch ezr neh est job psa pro ecc sng isa jer lam ezk dan hos jol amo oba jon mic nam hab zep hag zec mal`, then the New Testament's `mat mrk luk jhn act rom 1co 2co gal eph php col 1th 2th
1ti 2ti tit phm heb jas 1pe 2pe 1jn 2jn 3jn jud rev`. Each build writes its own language's books and keeps the other's from the index already on disk (`mergeIndex` in `scripts/data/chapterWriter.ts`), so building one Testament never loses the other's entries.
`BOOKS` (`src/data/books.ts`) is the canon's `grc` 27 until the readers move to the canon (mw-uqlxea.2), and `BOOK_INDEX` and `loadIndex` give the same 27 of this file: nothing on a screen reads an Old Testament book yet; `CANON_INDEX` and `loadCanonIndex` give all 66. `verses[i]` is the number of verses in chapter `i + 1`. `fingerprints[i]` is the first 12 hex characters of the SHA-256 of chapter `i + 1`'s file (`chapterFingerprint` in `scripts/data-build.ts`; the same bytes give the same fingerprint; empty for a chapter a test slice lacks). The app asks for a chapter as `/data/<book>/<n>.json?v=<fingerprint>` (`chapterUrl` in `src/data/chapter.ts`, the index read from the bundle).

## `lexicon.json`

Every lemma of the text once (about 5,400, 320 KB), so a word he names that the open chapter does not use still has a gloss:

```json
{"ἀγγελία":{"g":"message","s":"G31","c":"noun"},"σάρξ":{"g":"flesh","s":"G4561","c":"noun"}}
```

`g` is the TBESG gloss (cleaned of its `range: chosen` form, below; the word card shows it), `q` (only where it differs) the answer a drill gives, below, `s` the Strong's number, `c` the part of speech (`parseCode.ts` `splitParse`) of the lemma's first use in
canonical order; keys are NFC, in alphabetical order. `src/data/lexicon.ts` (`loadLexicon`, `lookupLemma`) reads it.

## Drill answers (`q` of `lexicon.json`, mw-5r3p30.1000)

TBESG's gloss is one thin word for more than half the lexicon (3,107 of 5,374: `woman` for γυνή) and his seed list's is up to five (ἄνθρωπος: `man, mankind, person, people, human being`); a learner holds two or three meanings, the ones the New Testament really uses. The Quick test and Review therefore ask a Greek word with its **drill answer**, the entry's `q`, and the word card's gloss and definition (`g`, `d`), his seed list (`docs/example-words.md`, `src/data/seed-words.ts`) and the Hebrew words are as they were.

The rule (`scripts/data/drillAnswers.ts`; the constants are named there, `SHARE_LINE` is the one line):

* a drill answer gives **at most 3 meanings** (`MAX_MEANINGS`), the commonest first;
* a meaning is in it only if the MSB's English uses it for **at least 15 percent** (`SHARE_LINE`, 0.15) of the word's uses. The uses are the chunks of English that render that one Greek word alone (the alignment in the chapters: `e[i].g` of length 1), less the words the translators supplied (`ownEnglish`). The meanings looked for are TBESG's gloss, the other meanings of its number (`G5590H = a Meaning of`, `soul: life`) and his seed gloss; an English word is matched by its stem (`src/data/meanings.ts`: `wives` is `wife`, `said` is `say`);
* if the alignment cannot settle it (fewer than 8 uses, `MIN_USES`, or the meanings looked for explain under half of the uses, `MIN_COVERAGE`, as for a pronoun's many forms) TBESG's gloss stays, held to its first three meanings;
* a verb keeps the `(aorist …)` note of its gloss and its `to`.

`q` is written only where the answer is not `g`. A word whose kept gloss is neither `g` nor his seed list's (he typed it) is asked with his gloss; so is a Septuagint or Hebrew word, and any word when the lexicon cannot be loaded (`drillGloss`, `src/data/quiz.ts`). A wrong choice never carries a meaning of the right one (`sharesMeaning`), and a seed word's wrong choice is its drill answer too. A word's key, results and schedule are its lemma's, as before.

`npm run data:build` ends by making the answers and writes **`data/drill-report.json`**: for every lemma, where the answer came from (`alignment`, `tbesg` with the reason it stayed, `correction`), the aligned uses, the meanings at the line with the uses of each (the share is uses over `uses`), the others looked for with theirs, and the answer. `npm run drill:build` does only that last step on the committed chapters (when the corrections or the line change and the text does not; `data:build` itself needs the pinned downloads). `tests/unit/drill-answers.test.ts` holds the line, the cap and the report.

### Hand corrections (`scripts/data/drill-corrections.ts`)

The 300 commonest lemmas were read by hand beside the MSB's English for each (the build lists the chunks), and each answer the rule gave that a learner could not use was corrected, with its reason. A correction wins over the rule and is marked `correction` in the report; `tests/unit/drill-corrections.test.ts` keeps this table and the file the same, every lemma in the 300 commonest, every answer at three meanings or fewer.

| Lemma | TBESG gloss | Drill answer | Reason |
|---|---|---|---|
| αὐτός | it/s/he | he, she, it | TBESG's 'it/s/he' cannot be read; the MSB gives its forms as him, his, them, it, he |
| ἐγώ | I/we | I, me, my | TBESG's 'I/we' leaves out the forms the MSB uses most: me 612 times, my 464, I 381 (we has ἡμεῖς) |
| ἐν | in/on/among | in, by, with | 'by' and 'with' (the dative of means) are 12 percent between them, under the line, but they are the use that is not 'in'; his own seed list has them too |
| εἰς | toward | into, to | TBESG's 'toward' is the MSB's English 3 times in 879; the MSB has 'to' 457 and 'into' 299 |
| ἐκ | out from | out of, from | the line gives 'from' alone, which is also ἀπό's; 'out of' (74) is what tells them apart |
| ἀπό | away from | from, away from | TBESG's 'away from' is the MSB's English 3 times in 540 (from 364); keeps 'away from' to set it beside ἐκ |
| ἐπί | upon/to/against | on, upon, over | TBESG's 'upon/to/against' is 'to' and 'against' in 124 of 684 uses; the MSB has 'on' 280, 'over' 47, 'upon' 36 |
| πρός | to/with | to, toward | 'to' 351 of 706 uses; TBESG's 'to/with' has 'with' only 43 times |
| ὅς | which | who, which, what | the relative pronoun; the MSB has whom 101, which 101, what 98, who 94, that 90 |
| τίς | which? | what, who, why | TBESG's 'which?' is 23 of 570 uses; the MSB has what 218, who 119, why 79 |
| τις | one | someone, anyone, some | TBESG's 'one' is 29 of 534 uses; the MSB has some 91, anyone 80, someone 25 |
| κατά | according to | according to, against | 'according to' 67 and 'against' 44 are the senses a reader meets first (TBESG gives only the first) |
| πᾶς | all | all, every | 'every' 115, 'everyone' 104 and 'everything' 76 are one meaning, under the line each; 'all' 441 |
| ἄνθρωπος | a human | man, human being | the MSB renders it 'man'/'men' for nine uses in ten, but it is the human being, not the male (ἀνήρ is 'man, husband'); 'human being' is his seed list's |
| κύριος | lord, God | Lord, master | 'lord' is 430 of 733 uses, 'master' 42 and 'sir' 13; the line gives only 'lord' |
| λέγω | to say (aorist εἶπον) | to say, tell (aorist εἶπον) | 'tell' (told 66, tell 45, I tell 143) is 14 percent, just under the line, and is how the MSB renders the word when it addresses someone |
| ποιέω | to do, make | to do, make | 'make' is 71 of 523 uses (14 percent), just under the line, and is TBESG's own second sense |
| γίνομαι | to be (aorist ἐγενόμην) | to become, happen, be (aorist ἐγενόμην) | TBESG's 'to be' is its smallest use; the MSB has came 33, became 25, be/was 46, had happened 16 |
| ἵνα | in order that/to | so that, in order to | TBESG's 'in order that/to' is the MSB's English 13 times in 670; the MSB has so that 218, to 157 |
| ὡς | as/when | as, like, when | 'like' is 106 of 421 uses; the line gave 'as' alone |
| πολύς | much | many, much, great | the MSB has many 149, great 24, much 23 of 423 uses; TBESG gives only 'much' |
| ἑαυτοῦ | themself | himself, themselves | TBESG's 'themself' is not English the MSB uses (0 of 332); the MSB has himself 70, themselves 28, yourselves 27 |
| ἐκεῖνος | that | that, those | 'those' (21) is the plural of 'that' (74); TBESG gives only 'that' |
| ἀποκρίνω | to answer | to answer, reply | the MSB has replied 40, answered 39 of 248 uses |
| οὐδείς | none | no one, nothing | TBESG's 'none' is 8 of 235 uses; the MSB has no one 86, nothing 42 |
| μηδείς | nothing | no one, nothing | the same pair as οὐδείς: no one 7, nothing 14 of 53 uses |
| οὕτως | thus(-ly) | so, thus, in this way | TBESG's 'thus(-ly)' is 1 of 213 uses; the MSB has so 68, in the same way 13, in this way 10 |
| θέλω | to will/desire | to want, wish, desire | the MSB has want 70, wish 23, desire 14 of 209 uses; TBESG's 'will/desire' is 'will' 21 times |
| δύναμαι | be able | to be able, can | the MSB has can/cannot/could in 130 of 208 uses; TBESG gives only 'be able' |
| μέν | on the other hand | indeed, on the one hand | 34 uses, mostly not translated; the MSB's English where it has any is 'indeed' 12 |
| ἄν | if | would, ever | a particle the MSB mostly leaves untranslated (15 uses with English); 'would' and '-ever' are how it shows |
| ἄλλος | another | other, another | other 37, another 35, others 27 of 159 uses |
| πορεύω | to travel | to go, travel | TBESG's 'to travel' is 4 of 142 uses; the MSB has go 37, went 14 |
| ἐγείρω | to arise | to raise, get up | TBESG's 'to arise' is 1 of 129 uses; the MSB has raised 13, get up 17, risen/rise 20 |
| ἀνίστημι | to arise (aorist ἀνέστην) | to rise, get up, stand up (aorist ἀνέστην) | TBESG's 'to arise' is 1 of 106 uses; the MSB has get up 26, stand up 8, rise/rose 14 |
| αἰών | an age | age, forever | TBESG's 'an age' is 22 of 108 uses; 'forever' 44 and 'ever' 21 are the rest |
| βάλλω | to throw (aorist ἔβαλον) | to throw, put, cast (aorist ἔβαλον) | the MSB has thrown 8, put 8, throw 7, cast 4 of 113 uses |
| ἀρχιερεύς | high-priest | chief priest, high priest | 'chief priests' 61 and 'high priest' 46 of 122 uses; TBESG's 'high-priest' is the second |
| μένω | to stay | to remain, stay | remains/remain 27, stay 9, abides 9 of 111 uses |
| παραδίδωμι | to deliver | to hand over, betray | TBESG's 'to deliver' is the MSB's English 3 times in 94; the MSB has betray 14, hand over 5 |
| ζητέω | to seek | to seek, look for | seek 18, look for 8, search for 4, tried 7 of 115 uses |
| ἐκκλησία | assembly | church, assembly | TBESG's 'assembly' is the MSB's English 4 times in 114; 'church' is 107 |
| ὅσος | just as/how much | as many as, whatever, how much | TBESG's 'just as/how much' is 6 of 87 uses; the MSB has whatever 15, all who 10, how much 6, as many as 3 |
| ἴδιος | one's own/private | own, private | TBESG's "one's own/private" is not English the MSB shows; own 50, privately 10 |
| ὅλος | all | whole, all | whole 42 and all 43 of 98 uses; whole is the first meaning |
| μέλλω | to ensue | to be about to, will | TBESG's 'to ensue' is 0 of 100 uses; the MSB has is about 7, was about 7, will 8, would 7 |
| παρακαλέω | to plead/comfort | to urge, encourage, comfort | TBESG's 'to plead/comfort' is a few of 100 uses; the MSB has urge 20, begged 9, encourage 11 |
| δεῖ | be necessary | must, it is necessary | TBESG's 'be necessary' is 2 of 95 uses; the MSB has must 53, ought 4, should 6 |
| αἴρω | to take up | to take up, take away | pick up 10, take 13, take away 9 of 93 uses; TBESG's 'to take up' is 4 |
| ὁδός | road | way, road | way 54 and road 23 of 98 uses; TBESG gives only 'road' |
| ἕτερος | other | other, another, different | other 27, another 26, different 5 of 93 uses |
| τίθημι | to place | to put, place, lay | put 10, placed 8, laid 7, lay down 2 of 85 uses; TBESG gives only 'place' |
| γεννάω | to beget | to beget, give birth to | TBESG's 'to beget' is the MSB's English once; the MSB has the father of 39, born 25 |
| ἐρῶ | to say | to say, tell | the future of λέγω (spoken 8, said 6, say 9, tell 6 of 91 uses); TBESG's 'to say' gives it the same answer as λέγω, so 'tell' is added |
| οἰκία | home | house, home | house 56 and home 11 of 85 uses; TBESG gives only 'home' |
| φοβέω | to fear | to fear, be afraid | be afraid 38 and fear 16 of 91 uses |
| ἔτι | still | still, yet | still 21 and again 7 of 57 uses; 'yet' is the dictionary's second |
| ἀπολλύω | to destroy | to destroy, lose | lost 7, lose 9 and destroy 7 of 82 uses; TBESG gives only 'destroy' |
| πίπτω | to collapse (aorist ἔπεσον) | to fall (aorist ἔπεσον) | TBESG's 'to collapse' is 3 of 85 uses; the MSB has fell 40, fall 12 |
| προσέρχομαι | to come near/agree (aorist προσῆλθον) | to come to, approach | TBESG's 'to come near/agree' is 0 of 89 uses; the MSB has came 36, came up 7, came to 4 |
| εὐθέως | immediately | immediately, at once | immediately 31 and at once 19 of 75 uses |
| πληρόω | to fulfill | to fulfill, fill | fulfill/fulfilled 28 and complete 5 of 85 uses; 'fill' is the dictionary's first sense |
| ἐκβάλλω | to expel (aorist ἐξέβαλον) | to drive out, throw out (aorist ἐξέβαλον) | TBESG's 'to expel' is 1 of 68 uses; the MSB has drive out 18, remove 2 |
| δίκαιος | just | righteous, just | TBESG's 'just' is 6 of 76 uses; the MSB has righteous 60 |
| ἀναβαίνω | to ascend (aorist ἀνέβην) | to go up, ascend (aorist ἀνέβην) | TBESG's 'to ascend' is 2 of 76 uses; the MSB has went up 17, going up 3 |
| ἐμός | mine | my, mine | my 48 and mine 8 of 74 uses; TBESG gives only 'mine' |
| κἀγώ | and I | and I, I also | and I 19, I too 4, I also 3 of 64 uses |
| ῥῆμα | declaration | word, saying | TBESG's 'declaration' is 0 of 62 uses; the MSB has words 18, word 13, statement 4 |
| εἴτε | whether | whether, or | or 28 and whether 18 of 59 uses |
| φέρω | to bear/lead (aorist ἤνεγκα) | to bring, bear, carry (aorist ἤνεγκα) | bring 22 of 60 uses, bear 4, carry 1; TBESG's 'bear/lead' is 'lead' 0 times |
| ὑπάρχω | be already | to be, exist | TBESG's 'be already' is 0 of 49 uses; the MSB has is/to be/are/was 15, possessions 10 |
| ἱμάτιον | clothing | garment, cloak, clothes | garments 18, cloak 22, clothes 9 of 57 uses; TBESG gives only 'clothing' |
| συνάγω | to assemble (aorist συνήγαγον) | to gather, assemble (aorist συνήγαγον) | gathered 9, gather 12 and assembled 4 of 55 uses |
| τοιοῦτος | such as this | such, of such a kind | such 18, such things 3, such a man 3 of 52 uses; TBESG's 'such as this' is 1 |
| ἀσπάζομαι | to pay respects to | to greet | greet 29 of 41 uses; TBESG's 'to pay respects to' is 0 |
| μέσος | midst | middle, among | among 11, in the middle 3, the middle 3 of 39 uses; TBESG's 'midst' is 1 |
| ἐπερωτάω | to question | to ask, question | asked 14 and questioned 10 of 53 uses |
| φημί | to assert | to say, declare | said 11, replied 10, declared 5 of 49 uses; TBESG's 'to assert' is 0 |
| δέχομαι | to receive | to receive, welcome | receives 8, welcomes 8 of 51 uses; TBESG gives only 'receive' |
| μηδέ | nor | nor, or | or 11 and nor 4 of 27 uses |
| λοιπός | remaining | rest, remaining, finally | rest 15, other 16, finally 6 of 53 uses; TBESG's 'remaining' is 3 |
| ὅπως | that | so that, in order that | so that 18, to 12 of 35 uses; TBESG's 'that' is only 6 |
| εὐαγγελίζομαι | to speak good news | to bring good news, preach the gospel | TBESG's 'to speak good news' is 0 of 45 uses; the MSB has preach the gospel 10, the good news is preached 4 |
| πείθω | to persuade | to persuade, convince | persuaded 3, convinced 6, obey 2, trust 3 of 52 uses; TBESG gives only 'persuade' |
| ὑπέρ | above/for | for, on behalf of | for 92 of 142 uses, on behalf of 6; the line gave 'for' alone |
| λόγος | word | word, message | word 194, message 33 of 305 uses; message is the one that is not 'word' |
| γῆ | earth, planet | earth, land | earth 158, land 35 of 251 uses; the line gave 'earth' alone |
| ἔθνος | Gentiles | Gentiles, nations | Gentiles 89 and nations 60 of 163 uses; TBESG gives only 'Gentiles' |
| ἔργον | work | work, deed | work 90 and deeds 50 of 166 uses; the line gave 'work' alone |
| πόλις | city | city, town | city 98 and town 46 of 155 uses; the line gave 'city' alone |
| πλοῖον | boat | boat, ship | boat 44 and ship 20 of 62 uses; the line gave 'boat' alone |

## `lemma-forms/<lemma>.json` (outside `public/data`)

Generated into `public/lemma-forms/` by `scripts/build-lemma-forms.mjs` (`npm run build`, or `npm run forms:build`) from the chapters above; git-ignored. One file for each of the 13,202 lemmas of the 66 books, 5,374 Greek (about 1 MB, the largest, ποιέω, 4 KB) and 7,828 Hebrew (about 6.5 MB, the largest, בּוֹא, 70 KB), every form of the lemma the text uses:

```json
{"l":"ἀγαπάω","f":[["ἀγαπήσεις","V-FAI-2S",10,"mat",5,43],["ἀγαπῶ","V-PAI-1S",5,"jhn",14,31]]}
```

**The Septuagint's forms (mw-u2w5klk.289).** The shipped Septuagint chapters (`public/data-lxx`, read in the index's order by `readSeptuagintChapters`) are indexed too, and a lemma that has forms there carries them in the same file under `"lxx"`, entries of the same shape: `{"l":"ἀόρατος","f":[...the New Testament's...],"lxx":[["ἀόρατος","A-NSF",1,"gen",1,2]]}`. A lemma with no Septuagint form has no `lxx` key, so its file is byte for byte the New Testament's; a lemma only the Septuagint has gets `"f":[]`. The book is Lampas's own (Swete's `sol` is `sng`) and the chapter and verse are the Lampas ones the Greek verse answers (its `ref`; Greek Ps 22:1 is `psa`, 23, 1), the Greek numbers where Lampas has none, so `Open Genesis 1:2` opens the Reader where it says. The form is the token without Swete's marks (a comma, a bracket, an editor's sign: `septuagintFormOf`), lower-cased as `ownFormOf` does; a word Swete prints wholly in capitals (ΕΝ ΑΡΧΗ, a book's opening) has no accent, so it is indexed under the accented form the New Testament or the Septuagint's own small letters have for its lemma and parsing (ΑΡΧΗ with N-DSF is `ἀρχῇ`; the app's tapped word is matched the same way, `septuagintFormOf` in `ownForms.ts`), and is left out when there is none (the build tells how many it left out). The codes are the New Testament's scheme (TAGNT's), so none is translated. The lemma strings are Lampas's own for each text: where TBESG writes a lemma as a list (`ὕδωρ, ὕδατος`, `ὅς, ἥ`) its forms are filed under the headword before the first comma (`foldSeptuagint`, mw-u2w5klk.297), so they meet the New Testament's `ὕδωρ` in one file (a form both give is one entry, counted for both); a headword no text has alone (`ἄρρην` of `ἄρρην, ἄρσην`) gets its file too (mw-u2w5klk.305), so no Septuagint form is in a file named with a comma; a comma lemma the New Testament itself has with the comma keeps its own file. The app asks for the lemma as the address gives it and, for a Septuagint word with no such file, for its headword's (`loadLemmaForms`). `public/data-lxx` ships no chapter (the live ones are written at deploy), so `npm run build` and `npm run forms:build` find no Septuagint form; `npm run lxx:ship -- --out dist/data-lxx` makes the lemma files again from the chapters it has just written, into `dist/lemma-forms` (the `lemma-forms` folder beside a `data-lxx` output, or `--lemma-forms <dir>`), so the live files carry `"lxx"` (mw-u2w5klk.295; batch 416 deployed them without). The file's version in the app's address is raised by `LEMMA_FORMS_EDITION` (`src/data/paradigms/ownForms.ts`) when the files change with no chapter changing.

A Hebrew lemma is the TBESH headword the chapter files give each word (`l`), pointed as it stands, so the entries are `["בָּרָ֣א","V-Qal-Perf-3ms",...,"gen",1,1]`: the form is the word's `t` byte for byte (the Greek `ownFormOf`'s lower-casing, acute and NFC would re-order the points and are not applied), the code is the table's own, and a word with no headword (a preposition with its suffix, `l` empty) has no file. The file name is the headword in NFC and `.json` (`lemmaFileName`, pointed Hebrew, a comma, a space or a maqaf in it as they are; a path separator would be an error and no headword has one); the app asks for it with `encodeURIComponent`. A second `npm run forms:build` on an unchanged checkout writes the same bytes (`tests/unit/lemma-forms-hbo.test.ts`). `lexicon-hbo.json` and `frequency-hbo.json` are not in the precache (see Offline): they are fetched on first use.


`[form, RP code, count, book, chapter, verse of the first use]`, in the order the text first uses them; the same form with another code is another entry. The form is the text's own, the first letter lower-cased unless the lemma is a name, a grave accent turned acute.
`src/data/paradigms/ownForms.ts` (`loadLemmaForms`) fetches one on demand for a word's own paradigm (docs/paradigms.md 'This word').

## `frequency.json`

How often each word is used, for the frontier ("the commonest words he does not know yet"). One entry per Strong's number the text uses
(5,380, 450 KB), commonest first, ties by Strong's number; compact, deterministic:

```json
[{"strongs":"G2532","lemma":"καί","count":9217,"chapters":260,"proper":false},
 {"strongs":"G2424","lemma":"Ἰησοῦς","count":972,"chapters":207,"proper":true}]
```

`lemma` is the TBESG lemma (NFC), `count` the uses in all 27 books, `chapters` how many of the 260 chapters use it. Counts are by
Strong's number, so the forms of a word, and the lemmas the table spells differently, are one entry. `src/data/frequency.ts`
reads it: `loadFrequency()` (fetched once, shared), `rankOf(strongs)` (1 is the commonest; undefined for a number not in the table) and
`isProperNoun(strongs)`. It is precached beside `index.json`.

* **The article is left out.** ὁ (G3588) is used 20,286 times, more than twice as often as καί (9,217), and is not a word to offer
  for learning, so the table has no row for it (`FREQUENCY_LEAVES_OUT` in `scripts/data-build.ts`); καί is first and ἐν fifth.
  `rankOf('G3588')` is undefined. The word is still in the chapters and in `lexicon.json`.
* **The proper-noun rule** (`isProperNounWord`): `proper` is true when any use of the word is coded `N-PRI` (the RP code for an
  indeclinable proper noun: Ἀβραάμ, Ἰσραήλ), or when a use is coded as a noun (`N-...`) and the lexicon's lemma starts with a
  capital letter (Ἰησοῦς, Παῦλος, Ἱεροσόλυμα, Φαρισαῖος: a name, a place or a people). RP gives a declined name the plain noun code, so
  the capital letter of the lemma is the lexicon's mark. Adjectives and adverbs made from names (Ῥωμαῖος as an adjective, Ἑβραϊστί) are not
  proper. The rule on a capitalised TBESG gloss was tried and rejected: it also marks θεός 'God', ἔθνος 'Gentiles', σάββατον 'Sabbath' and ἐγώ
  'I/we'. A handful of `N-PRI` words that are not names (ἀββά, χερουβίμ ...) count as proper: they are foreign words the frontier may skip too.

## `<book>/<chapter>.json`

Compact: short keys, no indentation, each lexicon entry once per file.

```json
{"book":"Romans","code":"rom","chapter":8,
 "lex":{"G686":{"g":"therefore","d":"ἄρα, illative particle, ..."}},
 "parse":{"PRT":"particle","V-PAP-DPM":"verb, present active participle, dative plural masculine"},
 "verses":[{"n":1,"h":"Walking by the Spirit","p":1,
   "g":[{"t":"Οὐδὲν","tr":"ouden","s":"G3762","l":"οὐδείς","p":"A-NSN-N","e":2},
        {"t":"ἄρα","tr":"ara","s":"G686","l":"ἄρα","p":"PRT","e":0}, "..."],
   "e":[{"t":"Therefore","g":[1]},{"t":"there is now","g":[2],"s":1},{"t":"no","g":[0]}, "..."]}]}
```

| Key | Meaning |
| --- | --- |
| `lang` | the language the words are in, `grc` or `hbo`. The New Testament's files leave it out and mean `grc`; `loadChapter` fills it (`fillChapter`), so a chapter kept on a phone from before it still reads. Always present in an Old Testament file |
| `translation` | the translation the English chunks are from, `msb` (the Majority Standard Bible; its Old Testament is the Berean Standard Bible's). Absent in the New Testament's files, filled by `loadChapter` |
| `lex` | every Strong's number used in the file, once: `g` gloss (TBESG), `d` definition (plain text, at most about 300 characters) |
| `parse` | every parsing code used in the file, once, decoded to words by `src/data/parseCode.ts` |
| `verses[].n` | the verse number; a verse the Byzantine text lacks is not listed |
| `verses[].h` | the MSB's section heading (English, plain text) that comes **before** this verse; absent on a verse with no heading. The New Testament carries all 993 headings of the MSB table. The Old Testament's 2,113 are the Berean Standard Bible table's column 13 (`Hdg`), the first one of a verse group, as the table has them, except the rows of `data/headings/changes.tsv` (see 'Heading changes' below) |
| `verses[].p` | `1` when the MSB starts a paragraph at this verse; absent otherwise (see below) |
| `verses[].g` | the Greek words **in Greek order**; a word's position in this array is its index |
| `g[].t` | the word as the Byzantine text has it (NFC) |
| `g[].tr` | transliteration (beta-code, 'cristw'; no screen shows it: the word sheet respells the Greek, docs/pronunciation.md) |
| `g[].s` | Strong's number without padding, `G686` (the key into `lex`) |
| `g[].l` | lemma, accents kept, NFC (inline on every word) |
| `g[].p` | RP parsing code (the key into `parse`) |
| `g[].e` | index into the verse's `e` array of the English chunk this word belongs to; absent when the MSB gives the word no English |
| `verses[].e` | the English chunks **in English order**, so joined with spaces they read as the MSB verse |
| `e[].t` | the chunk's English with its punctuation and quotation marks, without the `[ ]` and `{ }` marks |
| `e[].g` | indexes into the verse's `g` array of the Greek word(s) the chunk renders, in Greek order |
| `variants` | the New Testament's variant readings, one unit per place: `{"v":3,"w":[15,16,17],"base":"ἐπί σε ὡς","alts":[{"code":"N","text":"ὡς","g":[{"t":"ὡς","tr":"","s":"G5613","l":"ὡς","p":"ADV"}]}]}` (the English fields left out). Absent in an Old Testament file ('Variants' below) |
| `e[].s` | which words of the chunk the translators supplied (they are in `[square brackets]` in the MSB): their positions, from 0, among the chunk's `t` split on white space (`"was king"` with `s: [0]`: *was* is supplied, *king* is not); sorted, never empty; absent when no word is supplied. Punctuation alone is never supplied, so a chunk is wholly supplied when every word of it with a letter is listed |

The reader draws only the supplied words in italics (`englishRuns` in `src/data/chapter.ts` cuts a chunk into runs), and the tutor is
sent them between asterisks, as Markdown italics (`markSupplied`: `*was* king of Salem *and* priest of God`), with a section of its
instructions saying what the marks mean ('Italic words' in `grinds/bible-talk.instructions/`).
The Weave leaves a chunk in English when it has no English of its own (`While` = δέ, all supplied) or stands for two or more Greek words and has a supplied word, with each known Greek word it stands for in gold before it (`besideVerse`, mw-5r3p30.878). A chunk of ONE Greek word that has English of its own (`ownEnglish` is not empty: `[the] beginning,`, `touched [with]`) is woven like any other and the Greek stands for the whole chunk, supplied words with it (mw-5r3p30.947).
The Weave's Order Greek (mw-5r3p30.250, `chunkOrder` in `src/data/weave.ts`) lays the English chunks out by `e[].g`: each chunk where its first Greek word stands, a chunk with no Greek behind the chunk before it in the English; a Greek word with no `e` is drawn in neither order.

Links are mutual: `e[g[i].e].g` contains `i`, and every `g[e[j].g[k]].e` is `j`.

In the MSB table a word whose English is `-` or `vvv` has no English (no `e`, no chunk). A word whose English is
`. . .` means its English is already inside a chunk beside it, and in the MSB table (the New Testament) that is the chunk BEFORE it in English order
("[and] went out" holds the dotted καὶ ἀπῆλθεν; Luke 20:20 'to hand Him over' holds αὐτὸν; Luke 4:8 'answered' holds εἶπεν; Acts 16:13 'Sabbath' holds ἡμέρᾳ): its index joins that chunk's `g` array.
At the head of a verse there is no chunk before, and it joins the first chunk with English. A personal or reflexive pronoun (parse `P-`, `F-`) after a chunk of only conjunctions, articles,
prepositions, particles or conditionals ('and', 'while') waits for the chunk after instead (Luke 12:37); every other kind joins the chunk before whatever it holds ('except' holds εἰ μὴ).
The Old Testament's build turns it on too (`buildVerse`'s `dotsBefore`, mw-fnvjof.17.161): Isaiah 33:8 'travel' holds עֹבֵר and its '. . .' אֹרַח, not 'has ceased.' (before this the Old Testament's `. . .` words joined the chunk after them and 9,141 verses were paired wrong; `docs/sources/msb-chunk-pairs.md`).
A verse where the table itself puts an English chunk on the wrong Hebrew word is put right in `PAIRING_FIXES` of `scripts/data-build-ot.ts` (two Strong's numbers that trade their English; Isaiah 33:8: לֹא and אֱנוֹשׁ). Quotation marks and punctuation that sit on a word
with no English of its own move to the neighbouring chunk. Footnotes in the table (column 21, `footnotes`) are not carried into the chapters' words; the 'CT …' ones give the English of the New Testament's variant units ('Variant English' below).

Headings and paragraphs come from two columns of the table. `Hdg` (`<p class=|hdg|>Walking by the Spirit`) is on
the first word of the verse the heading comes before; the tag comes off and the text is `h`. `Par` is the paragraph
tag the MSB puts on a word: a verse gets `p: 1` when the tag on its **first** word opens a paragraph (`reg`, `red`
for the words of Jesus, or the first line of an indented block: `indent1stline`, `tab1stline`, `list1stline` and their
`red` forms). The indented lines inside a poetry block (`indent1`, `indent2`) are not paragraph starts. A paragraph
that starts in the middle of a verse is not carried: a break is only ever at a verse. The first verse of a chapter
starts a paragraph whether or not it has `p`; the reader treats it so.

## Poetry lines

The same `Par` column marks poetry line by line (mw-5r3p30.1164). A word whose tag is `indent1stline` (the first line of a block, a stanza), `indent1` or
`indent2` (the lines inside it, the second deeper), or the `red` forms of these (`indent1stlinered`, `indentred1`, `indentred2`, the words of Jesus), **starts a line**
at the English chunk that word opens (`poetryOfPar` in `scripts/data/bereanTable.ts`, read by `buildVerse`; a word with no English of its own passes its line to the next chunk).
A verse with a line start has `l`, in English order:

```json
{ "n": 1, "p": 1, "l": [[0, 1, 1], [2, 2], [5, 1], [8, 2]], "g": [...], "e": [...] }
```

Each entry is `[chunk, indent]`, plus a third `1` when the line opens a block (`indent1stline`, where the stanza breaks); `chunk` is the index into `e` the line starts at, `indent` is 1
or 2. A prose verse has no `l` and is as it was; `tab1stline`, the `list` tags, `selah`, `inscrip` and `pshdg` are not poetry lines. The chunks before a verse's first line start are
its **lead-in** (`He said:`, `Then Mary said:`, a Psalm's title: 528 verses), prose that brings the lines in; `poetryLinesOf` (`src/data/poetry.ts`) gives it as a line of indent 0. Where the Greek and the
Hebrew order differ the lines are the English's: nothing in `g` changes, and `l` is read by the English view and by a Weave in the English order (its Hebrew or Greek words stand in the places of their English chunks, mw-5r3p30.1165;
`src/reader/poetryText.ts`); a weave laid out in the source's own order, and the Greek tab, draw the verse as they always did.

**The Hebrew tab's lines** are not in a file: `fillChapter` gives a Hebrew verse that has `l` an `hl`, the indexes into `g` where each of its lines starts (`hebrewLineStarts`, `src/data/poetry.ts`), from the Masoretic accents the words carry.
A line ends at the word with a major accent: in Psalms, Job and Proverbs (the poetic accents) the oleh-weyored (U+05AB, its yored U+05A5 on the same word or the next) and the atnach (U+0591); in every other book the atnach, and in a half of more than 7 words
(`LONG_HALF`) each zaqef (U+0594, U+0595) as well. A verse with no such accent has no `hl` and is drawn as running text; prose (no `l`) is never broken. The lines are right to left, each hung one level (indent 1), with no stanza of their own. The Septuagint's English is laid with `l` at run time (below). The Greek tab has lines too (mw-5r3p30.1166), the same `hl` on a Greek verse, never in a file:

- **New Testament** (`greekLineStarts`, `fillChapter`): borrowed from the English lines. A line starts at the least Greek index of the `g` of its English chunks (so a line the English turns round still starts at the Greek's first word of it), moved back over any Greek words just ahead of it that have no English (`Ἰδοὺ γάρ`). A line whose chunks have no Greek word, or whose start is not after the line before's, is not a break (its words stay in the line before). A break then moves back before any small word (`SMALL_WORDS`: a preposition, the article, a negation or a conjunction; not the postpositives γάρ, δέ, τε, οὖν) that would end the line before it, and a line of one word of 4 letters or fewer joins the next line (the last, the line before): `mendStrandedWords`, mw-5r3p30.1198 (Philippians 2:6 `οὐχ ἁρπαγμὸν …`, Luke 1:50 `εἰς γενεὰς …`; Luke 2:29 is running text). `npm run greek-lines:sweep` lists any verse left with one (0). The chunks before the English's first line (the lead-in, 'Then Mary said:') are the Greek words ahead of the first line's start, a line of indent 0 (`hlead`, set with `hl`). Luke 1:46 is `Καὶ εἶπεν Μαριάμ` / `Μεγαλύνει ἡ ψυχή μου τὸν κύριον`. Good, not exact: judged on 87 breaks, 74 of 81 of the New Testament natural phrase boundaries (runs/greek-poetry-lines-judgement.md).
- **Septuagint, English, Greek and Weave** (mw-u2w5klk.508; the one function is `withSeptuagintLines`, `src/data/lxxChapter.ts`, with `borrowedLines` and `septuagintPoetry` in `src/data/poetry.ts`, laid by `loadChapter` and the Reader's dock from Lampas's own chapter beside it): neither Swete nor Brenton marks poetry, and Lampas has **no link between a Septuagint word and a BSB one**, so this is **approximate**. A Greek verse that answers Lampas's verse (its `ref`, `refs` for several) whose BSB English has lines (`l`; the lines of every verse it answers, a verse of prose among them one line) gets the same lines of its own, each cut by proportion of the letters of the BSB's lines: `l` at Brenton's chunks (the English tab, and the Weave in the English order, with the table's depth, blocks and lead-in, `septuagintLineStarts` over the chunks) and `hl` at Swete's words (the Greek tab and the Weave in the Greek order; `hlead` for the lead-in), at the boundary nearest the place, a boundary after a stop within `NO_STOP_COST` (10) letters winning; the Greek breaks are then mended as the New Testament's are (`mendStrandedWords`). Greek verses that answer ONE Lampas verse between them (a Psalm's title is a verse of its own, so Psalm 3's Greek verses 1 and 2 are both Lampas 3:1) share its lines, each line going to the verse its middle falls in by the letters of the verses (`sharedLines`). Greek verses that each hold the whole of one Lampas verse (Joel 2:29-32 are Greek 2:29-32 and 3:2-5; Micah 5:15 is Greek 5:14 and 5:15; Isaiah 9:21 and 64:12) have more than 1.5 times its letters in Brenton's English between them, so the one whose English is nearest the BSB verse's length carries the lines and the others stay running (`repeats`, mw-u2w5klk.514). A verse is left running when its BSB verse is prose or has one line, has no BSB chapter, no `ref`, or answers a Lampas verse another Greek verse also answers along with another (the Greek and the BSB divide it differently, so no proportion is right); the English is left running too when Brenton's verse is one chunk (nowhere to break between chunks) or empty (Brenton holds the verse in the one before). Swept 2026-12-03 over every shipped chapter (the Psalms 2,497 verses with two BSB lines or more: 2,422 in English, 2,424 in Greek, 2,412 in the Greek-order Weave; the rest titles, a verse with no Greek, and a few where the Weave's chunk order cannot place a line (`sourceLinesOf`)). Before it the Greek tab alone had lines, by proportion of the Hebrew's letters. 488 Old Testament chapters and 96 New Testament chapters carry the table's `l`
(7,856 and 350 verses): the Psalms, Job, Proverbs, the prophets, the Magnificat, and verses quoted as poetry such as Romans 8:36 and Genesis 1:27. The chapters are rebuilt by
`npm run data:build` and `npm run data:build:ot` with the tables in `data/raw`; the rebuild changes no other byte of a chapter (the committed files differ from the earlier ones in `l` alone).

## Variants

Each New Testament chapter carries `variants`: the apparatus of Robinson and Pierpont's 2018 edition, laid on the chapter's own Greek words
(`scripts/data/variants.ts`, run by `npm run data:build`; mw-9ji6ek0.1), each unit with its English, whether it changes the English and whose reading it is
('Variant English' below; mw-9ji6ek0.3). No screen reads it yet.

**Source.** <https://github.com/byztxt/byzantine-majority-text> at tag `v3.3.2`, `csv-unicode/ccat/with-variants`, the 27 book files
(`MAT.csv` to `REV.csv`, fetched from `https://raw.githubusercontent.com/byztxt/byzantine-majority-text/v3.3.2/csv-unicode/ccat/with-variants/<FILE>.csv`
into `data/raw/byztxt-v3.3.2/`, git-ignored; nothing of them is committed). The build checks the 27 files' bytes, one after another in
canon order, against one sha256, `VARIANTS_SHA256`:
`ef05d3a361c425bd3c2925251b3415efcd700899d360d524aab2da0aa9e99397`, and stops on any other. `PA.csv` (the Pericope Adulterae's own
Byzantine text) and `ACT24.csv` (Acts 24:6-8 as the minority has it) are other texts with their own units, not the apparatus of the
text the table has, and are not read; `JOH.csv` holds John 7:53-8:11 with its NA units. Public domain, like the edition.

**A unit** in the files is `{CODE base > reading = reading }` set in the verse's text after a word of its base (usually the first,
not always: Revelation 17:8 `τὰ {NA τὰ ὀνόματα > …} ὀνόματα {Byz τὰ ὀνόματα > …}`); `-` as a reading leaves the base out, `{NA ~ }` says
the NA text leaves out the whole verse (11 verses, John 5:4, Romans 16:24 and others), and `…` in a base and its reading marks words apart
(Mark 4:8 `ἐν... ἐν... ἐν`). The code, as the files spell it and as a chapter keeps it (byztxt's converter expands Robinson's CCAT
letters, which the chapter keeps):

| File | Chapter | Whose reading |
| --- | --- | --- |
| `Byz` | `B` | where the Byzantine manuscripts divide, their other reading (Robinson's own apparatus) |
| `NA` | `N` | the Nestle-Aland text, 27th and 28th editions |
| `NA27/28` | `C` | NA27 and NA28 together (only in Acts, beside the `M` units) |
| `NA27` | `S` | NA27 only (only in James to Jude) |
| `NA28` | `E` | NA28 only (only in James to Jude) |
| `ECM` | `M` | the *Editio Critica Maior* (Acts) |

**Aligning.** The table's Greek is the 2005 edition and the apparatus the 2018's: they differ at six words, all in accent or capital
(`docs/greek-edition.md`), and the table sets a few hundred words in another place. So words are matched by their letters alone (no
accents, breathings or case, final sigma as sigma, the marks beside a word off): the unit's base is found among the 2018 verse's words
nearest its brace, the 2018 verse is lined up with the table's verse (longest common run of letters), and each base word is carried to
the table word it lines up with. A base not carried whole is looked for again with the 2018 verse lined up against the table's verse
before, the verse itself and the verse after (Matthew 15:5's last words are the start of the table's 15:6), and laid there when all its
words land in one verse; words that stand together in the base are kept together. A `~` unit is on every word of the verse. Units on
the same words of a verse are one unit, with the readings of each in the files' order (Revelation 3:2: one unit on ἔμελλες ἀποβάλλειν,
two `B` readings and one `N`).

| Key | Meaning |
| --- | --- |
| `v` | the verse (it can be the verse before or after the one the files set the unit in, as above) |
| `w` | indexes into that verse's `g`, in Greek order |
| `base` | the 2018 text's words there, as the apparatus writes them (`…` kept); for a `~` unit the verse's words |
| `alts[].code` | `B`, `N`, `C`, `S`, `E` or `M` |
| `alts[].text` | the reading as the apparatus writes it (NA's `[ ]` and `[[ ]]` kept); `""` when it leaves the base out |
| `alts[].g` | the reading's words one by one, each a `g` word as above (`t`, `tr`, `s`, `l`, `p`, and `src`): `t` is the word with the apparatus's brackets and marks off, `tr` is `""`, and `s`, `l`, `p` are its Strong's number, lemma and parsing, `src` where the number came from (`lexicon`, `tagnt` or `guess`) ('Tagged words' below); `[]` when the reading leaves the base out. The chapter's `lex` and `parse` hold the entries these words use |
| `alts[].apart` | `true` when the reading has an ellipsis (`ἓν... ἓν... ἓν`, `ὃ μὲν... ὃ δὲ... ὃ δὲ`): it is in pieces and cannot be laid over the text word for word; absent otherwise (its `g` still holds its words) |
| `english` | `{"source":"msb"\|"lampas","base":"…","alts":["…"],"align":[[0,1,null]]}`: the base in English and each of `alts` in English, the same order; `align` pairs each English word of a reading with a Greek word of it ('Variant English' below) |
| `changesEnglish` | `true` when the English of the base and of any reading differ once case, punctuation and white space are set aside; `false` when the Greek differs (a spelling, a word order, an article) and the English does not, or when the verse reads the same either way (`src/data/variantVerse.ts`: the verse's chunks of the unit's words replaced by the base's English, and by the reading's, both give the verse itself, so 'that' / 'that I' before 'I love you' changes nothing; mw-9ji6ek0.14), or when the reading is the base's own Greek words in another order (`wordOrderOnly` in the same file: the same forms, case, punctuation and grave/acute set aside; Matthew 3:4 αὐτοῦ ἦν / ἦν αὐτοῦ; 632 units, mw-9ji6ek0.31; its sheet says 'Word order only: emphasis, not meaning'; except where the English is the MSB's own footnote and the verse then reads differently, Romans 8:38 'neither angels nor principalities…': that counts as changing the English and its sheet has no such line, 40 units, `sameEnglishReading`, mw-9ji6ek0.42). The Reader's English filter (`shownUnits`) judges each reading the same way, with the chapter's verses; `npm run variants:sweep` re-judges the committed chapters (`-- --write` fixes the flag) |
| `witness` | `"byz"` (code `B`), `"na"` (`N`, `C`, `S`, `E`) or `"ecm"` (`M`); a unit with several codes takes the first class in that order |

Units are in verse order, then by their first word.

**Tagged words** (mw-9ji6ek0.21, extended by mw-9ji6ek0.44; `scripts/data/variantWords.ts`, run last in `buildData`, once every chapter and the RP 2026 overlay are laid). A reading is a string of
Greek the verse need not have, so each of its words is looked up for a Strong's number, its lemma and its parsing, by four sources in turn (the first to have the form wins):
the text's own forms (an index of every form the whole New Testament text uses, the inverse of `scripts/build-lemma-forms.mjs`: a form -> the lemma, Strong's number and parsing it is used as), then
STEPBible's TAGNT (CC BY 4.0, `scripts/data/tagnt.ts`, `docs/sources/tagnt.md`: the NA's and the other editions' own spellings, with the number and parsing TAGNT gives, the lemma the lexicon's), then the same two by
letters alone (only where every use of those letters is one Strong's number), then the lexicon's lemmas (the form is a lemma of TBESG, again only where it is one number; no parsing), and last a **guess**
(`guessLemma`: the lemma whose stem the form begins with, rules in `docs/sources/tagnt.md`; no parsing). A form is matched whole first (lower case, a grave accent the acute, so `καὶ` is `καί`).
Among several uses of a form the commonest wins (`λύει` indicative or subjunctive), a tie going to the book nearest the chapter's in the canon.
Each tagged word has `src` (`GreekWord.src`): `lexicon` (the text's forms and the lexicon's lemmas), `tagnt` or `guess`; a word left with no number has none. The word sheet marks a `guess` with a small
'guess' (`src/GuessedNumber.tsx`); the exact ones carry no mark. A form no source and no lemma is near enough to (a numeral letter `ΙΒ`, `ʽξς’`, a verb form sharing no stem with its lemma) keeps `t` alone with `s`,
`l` and `p` `""`: no lemma is invented for it beyond the marked guess. The build prints `variant words tagged: N of M (lexicon A, tagnt B, guess C)`, writes the forms left alone to `data/variant-untagged.txt` and the
guessed ones to `data/variant-guessed.txt` (both committed for review; one line a form: the form, how often the readings read it, [for a guess the number and lemma it was read as,] and the verse of its first reading).
Because a chapter's fingerprint is its file's, the fingerprints in `index.json` are taken after the tagging.

**Tagged counts** (2026-11-01): 10,995 of 11,078 words of the readings tagged (99.3%): 9,529 `lexicon`, 1,445 `tagnt`, 21 `guess` (18 distinct forms); 63 distinct forms are left (numeral letters `ΙΒ`, `ΚΔ`, and forms whose
lemma the stem rule cannot reach: `κέκληται`, `ἀφῆκες`). Before TAGNT (2026-10-28) 9,595 were tagged (86.6%), 1,053 distinct forms left. Three readings are `apart`. Hebrew has no variant words: an Old Testament chapter has no `variants`.

**Counts** (the build prints them; tag v3.3.2, 2026-10-27): 7,522 units in the files read, B 669, N 6,746, C 46, S 29, E 14, M 18
(Revelation B 350, N 443); 7,514 aligned (99.9%), in 7,200 units of the chapters (571 KB in all).

**Not aligned** (8; the build lists them as `not aligned:`):

| Verse | Code | Base | Why |
| --- | --- | --- | --- |
| Matthew 4:3 | N | αὐτῷ ὁ πειράζων εἶπεν | the table's order is ὁ πειράζων αὐτῷ εἶπεν |
| Matthew 5:25 | N | ἐν τῇ ὁδῷ μετ’ αὐτοῦ | the table has μετ' αὐτοῦ ἐν τῇ ὁδῷ, the NA's order |
| Matthew 13:51 | N | Λέγει αὐτοῖς ὁ Ἰησοῦς | the table's Greek order for the verse is out of order (Λέγει ταῦτα ὁ αὐτοῖς … Ἰησοῦς) |
| Acts 25:25 | N | πέμπειν αὐτόν | the table's verse ends ἔκρινα πέμπειν, without αὐτόν |
| Romans 14:26 | N | 14.24--26 | not a reading of words: the NA prints 14:24-26 elsewhere (as 16:25-27) |
| Revelation 11:16 | N | οἱ ἐνώπιον τοῦ θρόνου | the table has ἐνώπιον τοῦ θεοῦ, without τοῦ θρόνου |
| Revelation 11:16 | B | τοῦ θρόνου | the same |
| Revelation 13:1 | N | ἐστάθην | the table ends 12:17 with Καὶ ἐστάθην …, in another chapter |

## Variant English

Every unit has `english` (mw-9ji6ek0.3), from one of two sources, and the chapter build stops on a unit with neither, naming the verse
(`Revelation 3:2: the variant unit "…" has no English (…); run npm run variants:english`).

**`msb`: the MSB's footnote.** The table's column 21, `footnotes`, is read into `TableWord.note` (`scripts/data/bereanTable.ts`). A footnote that begins
`CT` is the critical text's reading against the MSB's own (Byzantine) one: `CT <i>King Herod</i>` on a word says the CT reads "King Herod" there.
`parseFootnote` (`scripts/data/variantEnglish.ts`) reads the first `<i>…</i>` (later ones are other witnesses, `; GOC and TR <i>…</i>`, or other
renderings, `or <i>…</i>`) and its kind: `CT does not include <i>X</i>` (X is left out), `CT includes <i>X</i>`, or a reading in place of the MSB's. The build lays a footnote on the
unit of its verse that holds the footnote's word (the narrowest, and one unit per footnote) when the unit has **one** other reading and it is not a Byzantine
split (`B`): then `english` is `{source:'msb', base, alts:[alt]}`, the alt being the footnote's English and the base the MSB's own English of the unit's words (the
chunks `e` that hold them, which can be more than the unit's words) or, for an omission, the footnote's X with the alt `""`. `CT includes …` and an
omission of part of a base are not laid (the unit's alt text is more than the footnote says): those units are made like the rest.
A footnote that is a reading (`CT <i>they all</i>`) on a unit whose one reading **leaves the words out** (Acts 18:17 `οἱ Ἕλληνες`, NA has nothing) is the MSB's English of the
critical text's *sentence*, not of a reading of the unit: the alt stays `""` and the footnote's English is kept beside it as `english.ctReads` (`"ctReads":"they all"`; 73 units,
mw-9ji6ek0.36). The brace shows `left out` and a tap on it opens the sheet, which says `NA leaves out “the Greeks” (οἱ Ἕλληνες)` and, as the MSB's, `The MSB reads the NA text: “they all”`.

**How `source` is drawn** (mw-9ji6ek0.41). `variantEnglishClass(unit)` (`src/reader/englishSource.ts`) is the one place a unit's `english.source` becomes a look: `msb` is `variant-english--msb` (plain type, no rule in `src/index.css`), `lampas` is `variant-english--lampas` (italic, a dotted ring). The brace's English (`VariantBrace`) and a reading laid in place in English (`VerseText`) take their class from it; the card names the source in words instead (`englishSource.ts`, mw-9ji6ek0.29); the lesson 'How to read a variant' says what each look means.

**`lampas`: made by the tutor's model.** `npm run variants:english` (`scripts/variants-english.ts`, on the home host, where `claude` runs; `--raw <dir>` where the downloads are)
asks sonnet, the tutor's model, for each unit the footnotes do not speak for: the verse in Greek and in the MSB's English, the base and the other readings with the lemma
and gloss of each of their words (from the lexicon of the whole text), 25 units a request. The answer is the English of the base and of each reading, 1-6 words
each (`""` for a reading that leaves the base out), in the verse's own vocabulary and with the same English for the same Greek word. Each answer is checked
(`problemsWith`): the word count, no Greek letters or brackets, and against the Greek lemmas: a reading with a noun, verb or adjective whose lemma is known must share
the first four letters of one English word with the gloss or definition of one of them. An item that fails is asked again with what was wrong, twice; one that still fails
is kept and listed when the script ends (the lexicon's gloss can be wrong for a name: Ἀσά is "Asaph" in TBESG). The result is `data/variant-english.json`, committed, one entry to a line:
`"mat 1:5 w4-5 6c2914bf": {"source":"lampas","base":"Boaz out of","alts":["Boes out of"]}`. The key is the book code, the verse, the first and last word of the unit and eight hex
digits of the sha256 of its readings, so an entry for a unit whose readings changed is not found (the unit is rendered again, the old entry dropped). A second run with nothing
new renders nothing and changes nothing.

**`align`: the words paired (mw-9ji6ek0.37).** For each reading of `alts`, in the same order, `english.align[i]` has one entry per English word of `english.alts[i]` (split at white space, as the brace draws
them): the index into `alts[i].g` of the Greek word that English word is, or `null`; `[]` for a reading with no English or no tagged Greek. `scripts/data/variantAlign.ts` makes it with no model: an English word is
a Greek word's when it shares a stem with a word of the Greek word's lexicon gloss (`in` and ἐν, `in/on/among`), else with the verse's own English of the same Greek form (the MSB chunk of a verse word spelled the same,
its supplied words and its small words left out); each Greek word once, the nearest in position first; neighbouring English words of one chunk ('went up') may share one Greek word (side by side); the one content word
of English and the one Greek word left over in a reading are each other's when the lexicon has no gloss for the Greek (a name or a form the text never has: Prisca, Πρίσκα) and it is not a small word (article, conjunction, preposition, particle, adverb). A word left over stays `null` and is drawn
in English: a wrong pairing would show the wrong Greek. `npm run variants:align [-- --write]` lays it on the committed chapters and re-stamps their fingerprints (the build lays the same, `layAlign`, once the readings' words are tagged).
The Weave draws a chip by it (`braceTokens` in `src/reader/variants.ts`): a paired word whose lemma the weave shows (`WovenVerse.word`) is the Greek word, the rest English; a reading with no `align` keeps the all-or-nothing rule (`languageOf` in `src/reader/variantPlan.ts`).
It is a rule, not the tutor's model; the model's own pairing for the words the rule leaves over is not made yet. Readings with English, by the source of the English (2026-10-30): `msb` 110 fully paired, 253 partly, 152 unpaired; `lampas` 2,501 fully, 2,467 partly, 804 unpaired.

Units from the files and from the table are never changed by the model: it only writes English beside them. To correct an entry, edit it in the file (the next run keeps it).

**Counts** (2026-10-27): 7,198 units in the chapters: English `msb` 908, `lampas` 6,290 (`data/variant-english.json` holds 6,292 entries: two are for units the RP 2026 overlay then dropped); `changesEnglish` 5,291 of 7,198 on 2026-10-30 (5,251 on 2026-10-29, before the 40 word-order-only units whose English is an MSB footnote that reads differently in the verse counted again, mw-9ji6ek0.42; 5,879 on 2026-10-27, before the 628 word-order-only units of mw-9ji6ek0.31 stopped counting; 5,901 before the verse-level compare of mw-9ji6ek0.14: 22 units whose verse already says the reading's extra word, such as Revelation 3:9 'that' / 'that I', no longer count); `witness` `byz` 667, `na` 6,527, `ecm` 4 (the 18 `M` units mostly share words with a `C` or `N` unit, which is the first class). The build prints these as `variant English:`, `variants that change the English:` and `variant witness:`. 13 entries that came back over six words (long bases of Mark 3, 4, 6, 9, 13, 1 Corinthians 9:20, Jude 1:23 and 25, Revelation 1:2) were shortened by hand in the file; the script’s check still lists about 130 readings whose English shares no beginning with the lemma’s gloss (irregular verbs, "if" for εἰ, names), which are left as they are.

## The RP 2026 overlay

The Robinson-Pierpont 2026 text words five verses otherwise than the 2018 text the apparatus is of; `data/rp2026-overlay.json` holds those changes and
the New Testament build lays them on the Greek it writes (`scripts/data/rp2026.ts`, run by `npm run data:build`; mw-9ji6ek0.2).

**Source.** <https://byzantinetext.com/wp-content/uploads/2026/10/ByzASCII.zip> (the "Clearview Press 2026 Edition" download on
<https://byzantinetext.com/study/editions/robinson-pierpont/>), sha256 `527149c3081647b7f36e370d12da9f7e331e0e087f82b5410944fba4e5b306c1`, fetched
into `data/raw/rp2026/` (git-ignored); the build stops on any other bytes. Its 27 files (`MT05.ASC` … `RE05.ASC`: the names are the 2005 release's) are
ASCII: each verse is a reference line (`11:16`) and wrapped lines of Greek in letters, `v` the final sigma, `y` theta, `q` psi, `c` chi, `x` xi, `f` phi,
with no accents, breathings, capitals or punctuation. Nothing of it is committed but the overlay the build writes. Public domain, like the edition.

**The overlay.** For every verse the build lines the 2018 base (the words of `with-variants` with its units taken out) up with the 2026 words by their
letters only (no accents, breathings or case, final sigma as sigma, no elision apostrophe), and each run of words that differ becomes an entry:
`{"book":"Revelation","chapter":13,"verse":14,"from":["εἶχεν","τὴν","πληγὴν"],"to":["ειχεν","πληγην"]}`: the 2018 words (accents as the base has
them) and the 2026 words (Greek letters), each with the word before and the word after the change, so that the entry says where it is. Two runs with one
word between them are one entry (Philemon 1:1 swaps χριστοῦ and Ἰησοῦ). The build prints `RP 2026 overlay: 5 entries in 4 books (Matthew 1, Romans 1,
Philemon 1, Revelation 2) …` and the verses. `docs/greek-edition.md` lists them.

**Laying it on.** After the apparatus, in `applyOverlay`: the entry's 2018 words are found in the chapter's verse by their letters and become the 2026
words. A word in both lists keeps its own entry in the verse (its lemma, parsing code and English), also when it moves; a word spelled otherwise keeps its
Strong's number, lemma and parsing code, takes the 2026 letters with the old word's accents where the letters are the same (γεννήματος → γενήματος) and
the beta-code of the 2026 word as its `tr`; a word the 2018 words have and the 2026 words lack goes (Revelation 13:14 τὴν), the verse's `g` indexes in the
chunks `e[].g` and in `variants[].w` moving with them. A variant unit left with no word, or whose other readings now read as the text, is dropped (the
build counts them: the `B` unit on τὴν in Revelation 13:14 and the `N` unit on γεννήματος in Matthew 26:29). The table's Greek is the 2005 edition,
so a verse can read the 2026 words already: Revelation 11:16 (no τοῦ θρόνου, which 2018 added) and Romans 13:9 (εαυτόν, where 2018 has σεαυτόν) are
left as they are and counted as `already read so`. An entry whose 2018 words are in the verse neither way fails the build, naming the verse; so does a
word the 2026 text adds (it would have no lemma), and an English chunk left with no Greek. The five entries: Matthew 26:29 (γεννήματος → γενήματος),
Romans 13:9, Philemon 1:1, Revelation 11:16 and 13:14.

## The RP 2026 English

The MSB's English is of the Robinson-Pierpont 2005 Greek, so a change the 2026 text makes to the 2018 wording can leave the MSB's English right or can need other
English (mw-9ji6ek0.32). `data/rp2026-english.json` holds, for each entry of `data/rp2026-overlay.json` (keyed `Philemon 1:1 <8 hex of its words>`, so a changed
overlay makes a stale entry the build names rather than a wrong one), whether the English changes: `changesEnglish`; the MSB's English for the affected words
(`msb`); Lampas's own English for them (`lampas`, `null` unless `changesEnglish`); a `note`; and its `provenance`: `greek` (the Robinson-Pierpont 2026 text, the
ByzASCII.zip of byzantinetext.com, and its licence: the editors' page says of that file 'This file may be freely distributed by anyone without any restrictions',
checked 2026-10-28), `msb` (public domain), `decision` (the model and the date) and, only where there is Lampas English, `rendering` (`Lampas rendering, AI-made
at build time`, the model, the date). An entry whose 2026 words are the 2005 words (Romans 13:9, Revelation 11:16) never changes the MSB's English; one that
changes only a shade the MSB's English never rendered (the article of Revelation 13:14, which 'had been wounded' leaves out) is left as the MSB has it.

The build (`runBuild`, after the overlay report) stops, naming the verse, on an overlay change with no entry, an entry for a change no longer in the overlay,
Lampas English on an entry that does not change the English (or none on one that does), or a missing provenance (`checkRp2026English`,
`scripts/data/rp2026English.ts`), and prints `RP 2026 English: 5 changes, 1 alters the English, 4 do not` and the verses that alter it with both Englishes.
`src/data/rp2026English.ts` lays this English on a chapter in the Reader while Settings > Reading > English from the 2026 Greek is On (mw-9ji6ek0.33; `layRp2026English`: the chunks that hold an entry's `msb` words become one chunk of `lampas`, `rp` set to the entry's key, every word's `e` following); the chapter files stay as built. A new overlay change needs its entry written by hand, with the model that
decided it named in the provenance; there is no script that renders it yet. Entries: Matthew 26:29 (γεννήματος/γενήματος, 'fruit': no), Romans 13:9 (no),
Philemon 1:1 ('of Christ Jesus' → 'of Jesus Christ': yes), Revelation 11:16 (no) and 13:14 (no).

## Changes to the sources

* TBESG: a Strong's number with several entries (an extended-Strong's split such as G0032G / G0032H) resolves
  to its **first** entry, for the lemma, the gloss and the definition. The numbers that have more than one entry
  among the 5,381 the New Testament uses, with the gloss chosen, are: G1 (Alpha), G7 (Abijah), G32 (angel), G40 (holy), G68 (Field of), G129 (blood), G165 (an age: age), G223 (Alexander), G256 (Alphaeus), G301 (Amos), G367 (Ananias), G435 (man), G490 (Antioch), G630 (to release: release), G769 (weakness: weak), G770 (be weak: weak), G772 (weak), G863 (to release: leave), G906 (to throw: throw), G921 (Barnabas), G923 (Barsabbas), G928 (to torture: torture), G938 (queen), G1050 (Gaius), G1056 (Galilee), G1081 (offspring), G1085 (family: descendant), G1086 (Gerasene), G1093 (earth: planet), G1135 (woman), G1487 (if), G1492 (to perceive: understand), G1662 (Eliakim), G2060 (Hermes), G2197 (Zechariah), G2199 (Zebedee), G2216 (Zerubbabel), G2264 (Herod), G2266 (Herodias), G2269 (Esau), G2384 (Jacob), G2385 (James), G2424 (Jesus), G2455 (Judas), G2459 (Justus), G2491 (John), G2495 (John), G2500 (Joseph), G2501 (Joseph), G2533 (Caiaphas), G2536 (Cainan), G2541 (Caesar), G2542 (Caesarea), G2556 (evil/harm: evil), G2564 (to call: call), G2570 (good), G2577 (be weary/sick: weak), G2763 (potter), G2787 (ark: covenant), G2804 (Claudius), G2839 (common: unsanctified), G2857 (Colossae), G2962 (lord: God), G2976 (Lazarus), G3004 (to say), G3017 (Levi), G3123 (more), G3128 (Manasseh), G3137 (Mary), G3158 (Matthat), G3161 (Mattathias), G3197 (Melchi), G3558 (south), G3614 (home), G3624 (house: home), G3708 (to see: see), G3754 (that/since: that), G3972 (Paul), G3985 (to test/tempt: tempt), G3986 (temptation/testing: temptation), G4074 (Peter), G4102 (faith), G4151 (spirit/breath: spirit), G4160 (to do/make: do), G4245 (elder: Elder), G4413 (first), G4504 (Rufus), G4527 (Sala), G4528 (Shealtiel), G4549 (Saul), G4569 (Saul), G4613 (Simon), G4672 (Solomon), G4690 (seed: offspring), G4826 (Simeon), G5083 (to keep: observe), G5085 ((Sea of) Tiberias), G5259 (by/under: by), G5328 (Pharaoh), G5376 (Philip), G5438 (prison/watch: prison), G5442 (to keep/guard: observe), G5456 (voice/sound: voice), G5514 (Chloe), G5564 (place), G5586 (stone), G5590 (soul).
* TBESG: a gloss written in the lexicon's own form, the word's range of senses and then the sense this entry is
  (`spirit/breath: spirit`, the 33 of the list above and others with a colon), is shown as one plain list of meanings:
  the range's senses, then the chosen one when the range lacks it (`spirit, breath`, `to keep, observe`, `an age`);
  a slash alone (`cause/charge`) is the lexicon's plain 'or' and stays. `src/data/gloss.ts` `cleanGloss` does it in
  `parseLexicon`, so `lexicon.json` and every chapter's `lex` hold the clean gloss; the seed build and Import run the same
  function on the BMA list, whose case before a preposition's meanings (`dat: in, by, with`) becomes a word after them
  (`in, by, with (dative)`), and Dexie v22 cleans a gloss a phone kept before (mw-5r3p30.384).
* TBESG: the gloss of a verb whose aorist cannot be guessed ends with it, `to come/go (aorist ἦλθον)`: the 28 verbs of
  `src/data/irregular-aorists.ts` (the Governor's fourteen and λέγω, then the sweep of the top 300 by frequency: γίνομαι,
  εὑρίσκω, the compounds of ἔρχομαι, ἀναβαίνω, καταβαίνω, ἄγω, συνάγω, ἐκβάλλω, ἵστημι, ἀνίστημι). `withAoristNote` runs in `parseLexicon` (so
  `lexicon.json` and every chapter's `lex` hold it) and in the seed build; a regular verb gets none, and
  `tests/unit/irregular-aorists.test.ts` checks every aorist against the text's own aorist forms (mw-bsf54t.12).
* TBESG: the definition has its markup, scripture references, daggers and `(AS)` / `(ML)` source tags removed
  and is cut at a word boundary near 300 characters, ending in `…`. This is the "note of changes" CC BY 4.0
  asks for. The full lexicon is at the STEPBible address above.
* TBESH: the definition also has its leading `: ` removed (a one-word gloss, `: male-sibling`), and the related entries it names are written out for a reader
  (`cleanHebrewDefinition`, mw-5r3p30.892): `Also means: <i>re.shit</i> (רֵאשִׁית ": best" H7225H)` reads `Also means: רֵאשִׁית (re.shit), best` (the same for `Also named:`,
  `Another name of`, `Another spelling of`, `Aramaic equivalent:`, `Group of`, `Combined with`), and the bare `(H6872C)` after a name's kin is dropped. The data cache is `lampas-data-v4` since.
* MSB: seven Greek forms carry the Strong's number 0 in the table; `scripts/data-build.ts` (`STRONGS_FIXES`)
  gives them their TBESG numbers: ἐνενήκοντα G1768, ἐκπερισσοῦ G6029, κόπρια G2874, ἔνθεν G1782, αὐτοφόρῳ G1888,
  διαυγής G6897, διαπαρατριβαὶ G6856.
* MSB: four rows (Οὐαὶ in Matthew 23:13 and 23:14, Πολλῆς in Acts 24:2, Τὸ in Revelation 17:8) are shifted a column:
  the transliteration sits where the Strong's number belongs and the Strong's number is missing. The build reads
  the transliteration from there and takes the Strong's number from the same Greek form and parsing elsewhere in
  the table.
* MSB: 1 John 2:6 gives "walk" to the aorist περιεπάτησεν and "walked." to the present infinitive περιπατεῖν, and puts
  οὕτως and αὐτὸς into the chunk "walked.". `scripts/data-build.ts` (`ALIGNMENT_FIXES`) swaps the English of the two
  verbs and takes the English off οὕτως and αὐτὸς, so "walked." is περιεπάτησεν's alone (mw-5r3p30.334).
* MSB: Luke 17:36, Acts 8:37, Acts 15:34 and Acts 24:7 have a row in the table and no Greek; they are left out.
* Every Greek word in all 260 chapters has a lemma and a gloss, and every parsing code decodes
  (`features/data.feature` walks all of them). An unknown code or a Strong's number the lexicon lacks fails the
  build instead of shipping a guess.

## The maps' index (not in `public/data`)

`src/maps/data/biblemapper.json` (about 140 KB, committed) is Bible Mapper's list of maps and the maps of each chapter, compacted by `npm run maps:build` (`scripts/maps-build.ts`). It is not Bible text and
is not under `public/data`: the app loads it as its own chunk, on the first ask for a chapter's maps. Its shape, refresh and terms are in `docs/maps.md`; `ATTRIBUTION.md` credits Bible Mapper.

## The Logos Atlas's map list (not in `public/data`)

`src/maps/data/logosatlas.json` (about 210 KB, committed) is the list of maps of the Logos web atlas: 261 maps, each with its id, title, period, order and the passages it is tagged to. It is copied as it was read (by hand once, signed in), not built, and holds no map, image or text. The app loads it as its own chunk, on the first ask for a verse's maps while Logos is On. Its shape, the book numbers and how it is refreshed are in `docs/maps.md`; `ATTRIBUTION.md` credits it in the Logos bullet.

## The Old Testament data

`scripts/data-build-ot.ts` (`npm run data:build:ot`) writes `public/data/<code>/<n>.json` for the 39 books and their 929 chapters, `lexicon-hbo.json` and `frequency-hbo.json`, and adds the 39 to `index.json`. Screens open them since mw-5vvlay: the Reader's Hebrew view draws a chapter (`docs/layout/reader.md`), the word sheet shows a word's gloss, definition and parsing (`docs/layout/word-sheet.md`), and the tutor is sent the verse's Hebrew words (`docs/hebrew.md`). `pwa-precache.ts` is not widened, so the Hebrew lexicon and frequency files (`lexicon-hbo.json`, `frequency-hbo.json`) are not precached and the install stays the same size (the epic's story d decides if they should be). **The gloss rules**: a Strong's number with several TBESH lines resolves to its first, except that a first line which is only the part of a name (`H1709G` 'Fish (Gate)': a capitalised or bracketed gloss on a word the morph does not call a name, its second column a bare `=`) gives way to the first plain line after it that is no such part (`H1709H` 'fish'); a line that is a related sense ('a Name of', 'in Hebrew of', 'a Meaning of') is never passed over, and the Greek's resolve to their first as ever (`parseTbes`, `tests/unit/tbes-parse.test.ts`). A verb whose definition gives a stem a sense of its own ('1c) (Piel) to appoint, ordain') gives a word in that stem a gloss of its own: `g[].gl`, below. Both rules were added in mw-gdcyf98.7 and the Old Testament chapters rebuilt.

### Source and licences

| Source | Licence | Used for |
| --- | --- | --- |
| Berean Standard Bible tables, https://bereanbible.com/bsb_tables.tsv | public domain (berean.bible/licensing.htm); the Majority Standard Bible's Old Testament is the Berean Standard Bible's | the pointed Hebrew and Aramaic words (the WLC text), their transliteration, Strong's numbers and parsing, and the English aligned word by word |
| STEPBible TBESH (Translators Brief lexicon of Extended Strongs for Hebrew), https://github.com/STEPBible/STEPBible-Data (Lexicons folder) | CC BY 4.0, credit STEPBible / Tyndale House, Cambridge | headword, gloss and definition per Strong's number (the definitions are the Abridged BDB's, by Online Bible, for guidance) |

`ATTRIBUTION.md` names both. The table holds the New Testament too (the same file, Greek rows after the Hebrew); the Old Testament build keeps the rows whose `Language` is `Hebrew` or `Aramaic` and leaves the rest.

### The build

```bash
npm run data:build:ot   # downloads data/raw/bsb_tables.tsv (85 MB) and data/raw/tbesh.txt if absent, then writes public/data
```

It reads the table **as a stream**, a line at a time (`readLines`), keeps the rows of one verse group, builds a chapter the moment the next begins, writes it and lets it go: the table is never held whole (about 4.5 s on the Laptop). The first line must be the header the build was written against
(`OT_EXPECTED_HEADER`, the names the table had on 2026-10-25): a table that renames a column stops the build with the differing column named, and so does a Strong number, a book or a parsing code it does not know.
It is deterministic, a file is rewritten only when its bytes differ, and the files of the Old Testament's own dirs that it no longer produces are deleted; the New Testament build (`npm run data:build`) leaves the Old Testament's files alone, and this one the New Testament's.
The two builds share the table reader (`scripts/data/bereanTable.ts`), the TBES lexicon reader (`scripts/data/tbes.ts`) and the chapter writer (`scripts/data/chapterWriter.ts`: the English alignment, supplied words, headings, paragraphs, fingerprints, the index, the files), so a chapter of either Testament is aligned by one function.
Tests use `tests/fixtures/data/bsb_tables_slice.tsv` (the header and the verse groups of Genesis 1:1-5, Jonah 1:1-3 and 1:17 and Daniel 2:4) and `tbesh_slice.txt`, made from the real files with
`awk -F'\t' -v refs='Genesis 1:1|Genesis 1:2|Genesis 1:3|Genesis 1:4|Genesis 1:5|Jonah 1:1|Jonah 1:2|Jonah 1:3|Jonah 1:17|Daniel 2:4' 'BEGIN{n=split(refs,a,"|");for(i=1;i<=n;i++)want[a[i]]=1} FNR==NR{ if($13 in want) g[$4]=1; next} FNR==1||($4 in g && $5!="Greek")' bsb_tables.tsv bsb_tables.tsv`
and the TBESH lines of the Strong numbers those rows use.


### Heading changes

The Old Testament's section headings (`verses[].h`) are the Berean Standard Bible table's, column 13 (`Hdg`, `COLUMNS.heading` in `scripts/data/bereanTable.ts`), the first heading of a verse group (`addRow`): Lampas started from the BSB's and keeps them as they are, except where a row of **`data/headings/changes.tsv`** says otherwise. (The headings are not STEPBible's; STEPBible's tables are credited for the words and lexicons.) That file is the one place a heading is changed, one row for each change, with its why:

| Column | Meaning |
| --- | --- |
| `ref` | the verse the stock heading stands before, as the table writes it (`Isaiah 4:1`; `Psalms` is `Psalm` in the table, a row uses the book's name in `OT_BOOKS`) |
| `change` | `move`, `rename`, `add` or `remove` |
| `from` | the stock heading at `ref`, word for word (empty for `add`) |
| `to` | `move`: the verse it goes before, in the same chapter; `rename` and `add`: the new heading; `remove`: empty |
| `why` | one sentence, never empty: why the BSB's place or words are not the ones we show |

`scripts/data-build-ot.ts` applies the file in `buildOt`, after a chapter's verses are read from the table and before they are built (`applyHeadingChanges`): the stock headings stay the table's and every change is in the file. The build **stops, naming the row** (`data/headings/changes.tsv line N`), when a row's `from` is not the table's heading at that verse (the source changed under it, and the row's why may no longer hold), when a `move` lands on a verse that has a heading or leaves its chapter, or when a whole table never reached a row's chapter. A test slice applies the rows of the chapters it has. `tests/unit/heading-changes.test.ts` holds the parser, the apply, the build's refusal, and that the shipped chapter files and `index.json`'s fingerprints are the file's result.

Rows today: Isaiah 4:1 `A Remnant in Zion` moves to 4:2 (4:1 closes the judgement on the daughters of Zion that begins at 3:16, so the verse before the heading is Isaiah 3:16-4:1's; the ESV and the NIV also put their heading before 4:2, the NASB before 4:1). A chapter whose first verse has no heading has verses before its first heading that belong to the previous chapter's last pericope (`pericopeAt`, `src/data/passage.ts`, mw-fnvjof.17.383): Isaiah 4:1 is in Isaiah 3:16-4:1, which Copy, a Listen and a goal's examples take whole. `passagesOf` and `passageAt` stay the chapter's own cut, which the Verse view and its Talk are keyed by.

The New Testament's headings (`scripts/data-build.ts`) are the MSB table's and are not read through this file: it has no New Testament row. `applyHeadingChanges` takes any book's `TableVerse`s, so the NT build adds one call the day a row needs it.

### The keys for a Hebrew word

The word and chunk keys are the New Testament's (the table above), with this meaning for a Hebrew word:

| Key | Meaning for a Hebrew word |
| --- | --- |
| `g[].t` | the pointed word as the table's WLC column has it (NFC), with its cantillation marks and a maqqef (`־`) where the word has one; 15 words end in ` פ`, the petuhah mark the column glues to the last word of a section, so a word may hold a space |
| `g[].tr` | the table's transliteration (`bə·rê·šîṯ`; the dots mark the syllables) |
| `g[].s` | the Strong's number with no padding, `H7225`, the key into `lex`. `''` for the 6,038 words the table gives no number (almost all a preposition with a pronoun suffix, such as `לָהֶם` 'to them'): no number, no `l`, no `lex` entry, no count; the Hebrew epic recovers them |
| `g[].l` | the TBESH headword (NFC), `''` when `s` is |
| `g[].p` | the table's SHORT parsing code (`V-Qal-Perf-3ms`, `Prep-b \| N-fs`; `Prep-b` is the prefix and the code after the bar is the word); `''` for the 291 words the table gives none |
| `g[].gl` | the word's own gloss, only where it differs from its lemma's (`lex[s].g`): a verb in a stem (Niphal, Piel, Pual, Hiphil, Hophal, Hithpael; the Qal is the lemma's) whose TBESH sense begins with 'to ' gets that sense's first meaning, cut at a comma, a semicolon, a bracket or ' or ' (Jonah 1:17's וַיְמַן, the Piel of H4487: `gl` 'to appoint', the lemma 'to count'). `lex[s]` keeps the lemma's gloss and definition; `wordGloss` reads `w.gl ?? lex[w.s].g`, so the word sheet, the tutor's `hebrew_words` and the frontier read it too |
| `g[].e` | the index into the verse's `e` array of the English chunk this word is part of; absent for a word the table gives no English (`אֵת`, the direct object marker) |
| `e[].t`, `e[].g`, `e[].s`, `verses[].h`, `verses[].p` | as for the New Testament |
| `parse` | the short code -> the table's LONG parsing column (`V-Qal-Perf-3ms` -> `Verb - Qal - Perfect - third person masculine singular`): no code table of ours. `N-msc \| 1cs` is read two ways in the table, 1,457 times as a noun with a suffix and once as a 'Preposition'; `PARSE_FIXES` settles it, and any other code read two ways stops the build |
| `lex[].g`, `lex[].d` | the TBESH gloss (cleaned of its `range: chosen` form, as the Greek's) and definition (markup, references and daggers off, cut at 300 characters) |

* **Aramaic.** The Aramaic verses of Daniel (2:4 to 7:28), Ezra and Jeremiah 10:11 are rows with `Language` `Aramaic` and are kept as words of their `hbo` chapter; a per-word language mark is LATER.
* **TBESH keys.** A Strong's number with several senses is `H0834a`, `H0834b` ... in the file; the number resolves to the first (`a`), as the Greek resolves to its first entry. `H0001` with several entries resolves to the first too, save the name-part case of the gloss rules above.
* **Order.** Hebrew words are in `Heb Sort` order (Hebrew reading order), the English chunks in `BSB Sort` order. As in the New Testament, a chunk is the English of one table row (so Genesis 1:1's `and` and `the earth` are two chunks, one for וְאֵת and one for הָאָרֶץ), a word whose English is `-`, `vvv` or empty has no `e` (the direct object marker `אֵת`), and `. . .` joins the chunk that completes it.
* **Headings.** `Hdg` carries the section heading (`hdg`), the Song of Solomon's speaker (`ihdg`), a Psalm's book and title lines and the acrostic letters of Psalm 119; the tags come off with a space in their place and a numeric character reference is written out (`א ALEPH`).
* **Paragraphs.** `p: 1` as for the New Testament (`PARAGRAPH_OPENER`): the poetry lines (`indent1`, `indent2`) and a Psalm's `selah` are not openers.
* **A Psalm's number mark.** The table puts the title of a Psalm in verse 1 and marks the verse's own first word with its number; that mark (`<span class=|reftext|>`) is not text and is dropped.
* **Missing verses.** A verse the Hebrew text lacks (Nehemiah 7:68) has a row in the table and no words; it is left out, as the Greek's are.

### `lexicon-hbo.json` and `frequency-hbo.json`

The shapes of `lexicon.json` and `frequency.json`. `lexicon-hbo.json` has every Hebrew lemma of the text once (7,828, 445 KB), `{"g": TBESH gloss, "s": "H7225", "c": "noun"}`, the part of speech the TBESH morph names (`verb`, `noun`, `preposition` ...), from the lemma's first use in canon order; keys NFC, in sort order. It also has 176 other spellings (mw-fnvjof.17.40: TBESH's other lines of a number the text uses, a plain or 'a Spelling of' line of the same part of speech that is no name; `addSpellings`), each `{"g", "s", "c", "v": true}` under the same number: H3384 is יָרָא in the text and יָרָה (to show) in the dictionaries, so a link by יָרָה finds it; `v` entries are none of the text's lemmas (7,828 of them).
`frequency-hbo.json` has one entry per Strong's number the text uses (8,539, 711 KB), commonest first, ties by number; `proper` is true when TBESH calls the entry a name (a person, a place or a people: the morph's language `N`). **Nothing is left out** (the Greek leaves out the article, which Hebrew writes as a prefix the table does not number): אֵת (the object marker, 10,937) is first.
The app asks for them as `/data/lexicon-hbo.json?v=<fingerprint>` and `/data/frequency-hbo.json?v=<fingerprint>`, the fingerprints in `index.json` `lists` (the first 12 hex characters of the SHA-256 of the file, written by `npm run data:build:ot`; `tests/unit/sw-hebrew-lists.test.ts` fails when a list changes and its fingerprint does not), so a changed list reaches a phone that kept the old one.

### Sizes (2026-10-25)

`public/data` was 33,979,126 bytes and is 110,165,157 with the Old Testament: 75,009,674 bytes of the 929 chapter files (the largest, Psalm 119, 236,644 bytes), `index.json` 27,092 (it was 2 KB), `lexicon-hbo.json` 444,690 and `frequency-hbo.json` 711,270. A walk of every word of every chapter takes about 0.6 s.
Only `index.json` is precached, as before; an Old Testament chapter is fetched on first read and kept by the worker's `/data/` route like a New Testament one.

## The Septuagint data

`scripts/data-build-lxx.ts` (`npm run data:build:lxx`, story mw-u2w5klk.10, the Septuagint epic's R2) writes **Swete's Greek Old Testament** into `public/data-lxx/` (not `public/data`: the tests that read every file of `public/data` as a chapter, and the worker's `/data/` route, are not widened).
A book is written only when its annotation file exists (`data/lxx/annotations/<book>.tsv`, which `npm run lxx:release` writes with the rows of the Greek chapters that pass the chapter bar, `docs/lxx-derivation.md` 'The chapter bar'); the other books of Swete's file are skipped and named, and **a chapter is written only when the file holds its rows** (mw-u2w5klk.265: a book ships chapter by chapter).
**The live site's `data-lxx` is written at deploy, not committed**: `npm run lxx:ship -- --out dist/data-lxx` (after `npm run build`; a deploy runs both and `npm run dist:check` as `npm run build:live`; `scripts/lxx/ship.ts`) derives every book that has a choices file, releases its shippable chapters to a temporary annotation set and builds the folder into `dist/data-lxx`, changing no tracked file; the repo's own `public/data-lxx/index.json` stays `books: []`. **The Reader reads them** (R3, mw-u2w5klk.11) through `loadChapter` when Settings > Old Testament in Greek (Septuagint) is On (`src/data/lxxChapter.ts`: `loadLxxIndex` reads `index.json` once, `greekChapterOf` maps a Lampas chapter to its Greek chapter through `lampasChapters`, the first when there are several; a book the index lacks, or an index that cannot be fetched, is the Hebrew, and the Reader says so). The loaded chapter has `code` = Lampas's code and `chapter` = the Greek number. **Two Greek chapters and one Lampas chapter** (R8, mw-u2w5klk.18): a Greek file that holds the verses of two Lampas chapters (Psalms 9 and 10 are Greek 9) is cut to the verses whose `ref` is in the chapter asked for (a verse with no Lampas verse, `'none'`, stays with the first chapter its file serves); a Lampas chapter that is in two Greek files (`greekChaptersOf`: Psalm 116 is Greek 114 and 115) loads both, every verse numbered as Lampas numbers it (`n` is the Lampas verse, the Greek verse numbers would collide) with its Greek chapter and verse in `Verse.greek`, a Greek verse Lampas has no verse for left out, and the title says 'Psalms 116 (Greek 114 and 115)'. Copy and Share name a Septuagint chapter by Lampas's reference and the edition, with the Greek address (`copyReferenceLine`: 'Psalms 23:1 (Septuagint: Swete's Greek, Brenton's English; Greek 22:1)' — the wording PROVISIONAL, the Governor's to choose); the Verse view's heading and its Logos and Maps doors use `lampasUnit`; a reference played by the passage player is found by `lampasNumber`. The Reader's notice for a Hebrew chapter under the Septuagint setting says 'not ready yet' only when the index was reached (`notReadyNotice`); an index that could not be reached is told as offline (on `navigator.onLine`) or as not fetched. The service worker keeps `/data-lxx/` (mw-lcv9z3g.6): a chapter by its fingerprint (`isVersionedLxxChapter`, `serveChapter`), the index and the Greek lexicon network first (`isLxxPlainFile`); see Offline. **Section headings** (mw-u2w5klk.302): Swete and Brenton carry none, so `loadChapter` also reads the Lampas chapter's own MSB file (`/data/<book>/<n>.json`, at run time; the data files and `DATA_CACHE_VERSION` are unchanged) and `withHeadings` (`src/data/lxxChapter.ts`) puts each `h` on the Greek verse whose first `ref` (TVTMS) is the Lampas verse it heads, once, and leaves it out when no Greek verse begins there; that file failing to load gives a chapter with no headings. The MSB's `p` (paragraph starts) is not laid on.
`pwa-precache.ts` does not name the folder; the worker's own routes keep a Septuagint chapter once read and the offline copy's Septuagint choices fetch them all (see Offline). Tests read `tests/fixtures/data-lxx/` (`tests/support/chapter-fetch.ts` answers `/data-lxx/` from it before `public/data-lxx`).

### What a chapter holds

`public/data-lxx/<book>/<n>.json` is one **Greek** chapter in the chapter shape (`src/data/chapter.ts`), the Septuagint's own numbering (Greek Ps 22 is the Hebrew Ps 23). `<book>` is Swete's book code in lower case, as the annotation file names it (`gen`, `psa`, `sol` for the Song of Solomon, `joe`, `eze`, `nah`).
The file says `lang: 'grc'`, `translation: 'lxx2012'` and a new `edition: 'swete'`; `lex` is `{}` (no Strong's numbers: the lexicon is by lemma, below) and `parse` is the chapter's codes in plain words (`decodeParse`, as the New Testament's; a code it cannot decode stops the build).

| Key | Meaning in the Septuagint |
| --- | --- |
| `verses[].n` | Swete's verse number. A Psalm's title is not a verse of its own: Swete's verse 1 holds the title and the first verse together |
| `verses[].ref` | PROVISIONAL. The verse of Lampas's own Old Testament this Greek verse is, `{book, chapter, verse}` with Lampas's codes (`sng` for Swete's `sol`), from TVTMS (`scripts/data/tvtms.ts`); `'none'` where Lampas has no verse for it (an Addition, the Song of the Three, a verse past the end of the Lampas chapter, a book outside the 39). Greek Ps 22:1 is `psa 23:1` and 22:2 is `psa 23:2`. Where Swete numbers a chapter as the English Bible does but the table's Greek column follows the Hebrew (Joel 3, Hosea 2, Micah 5, Isaiah 9 and 64, Daniel 6, 1 Samuel 21, Numbers 6:24-27 and 10:34-36, Joshua 24:29-33), `SWETE_ENGLISH_ROWS` in `tvtms.ts` replaces the table's section and a Greek verse is the English verse of its own number (mw-u2w5klk.518). `refs` lists every Lampas verse when it is more than one (`ref` is the first) |
| `g[].t` | Swete's token as he prints it (NFC): **his capitals (`ΕΝ ΑΡΧΗ`), his brackets (`ἐγέ[νετο`) and his punctuation are kept**; nothing is looked up by it |
| `g[].d` | **Not in the file**: the Reader's own (src/data/lxxChapter.ts, mw-u2w5klk.280). loadSeptuagintChapter takes Swete's lacuna brackets out of `t` (`withoutGaps`) and keeps his printing here, only where it differs; the Greek view draws it while Show manuscript gaps is On |
| `g[].tr` | the SBL transliteration (NFC) of eliranwong's `03-Swete_SBL_transliterations.csv`, by the line of the word |
| `g[].s` | `''` |
| `g[].l`, `g[].p` | the lemma and the parsing from the annotation file; `p` is TAGNT's code (`N-NSM`, `V-AAI-3S`, `PREP`) |
| `g[].y`, `g[].c` | PROVISIONAL. The layer that gave the word its answer (`'1'`, `'2'`, `'2a'`, `'3'`) and its confidence (two decimals); a word whose confidence is **below 0.5** has `y: 'g'`, a guess, whatever layer found it |
| `g[].e` | `0` when the verse has English (the one chunk), absent otherwise |
| `verses[].e` | **one chunk a verse**, `{t, g: every word, s?}`: LXX2012 is not word-aligned (word alignment is a later story). `t` is Brenton's English of the verse; `s` counts the words he supplied (`\add`) among `t` split on white space, as the chunk shape does. A verse with no English has `e: []` |

The English of a Greek verse is found by walking LXX2012's reference to the Greek's (`lxx2012ToGreek`, `carriedAsGreek`: `scripts/data/lxx2012.ts`, `tvtms.ts`; `npm run lxx:english` prints the walk). Where Brenton's verses answer one Greek verse (a Psalm's title and its first verse) their texts are joined with a space, and a Psalm's title loses the number of the Psalm in the other numbering that LXX2012 prefixes it with ("(23) A Psalm of David." is "A Psalm of David."). Three Psalms are in LXX2012's own numbering that no column of TVTMS gives (`LXX2012_ROWS` in `tvtms.ts`, mw-u2w5klk.283): LXX2012 114 is the Greek 113:9-26 and its 115 is the Greek 114:1-9 and 115:1-10 (it numbers 113-115 in the Hebrew order), and its Ps 10 has 8 verses, its 1 and 2 being the Greek 10:1 (joined) and its 3-8 the Greek 10:2-7; Ps 10's title "(11 in KJV) For the end..." also loses its number.
A Brenton verse that answers several Greek verses stands at the first. **Known gaps** (a real run over Genesis, Exodus, 1 Samuel, 1 Kings, Psalms, Job, Esther, Isaiah, Jeremiah, Ezekiel, Daniel, Joel and Nahum, 2026-11-01): 12,547 Greek verses, 89 with `ref: 'none'`, 171 with no English, and about 120 Brenton verses with no Greek verse of Swete's to stand at
(where Swete and Brenton divide the verses differently, such as Daniel 3:24-100 and 1 Samuel 17); the run names them (`unplaced`) and the build does not guess where they go. A Brenton verse whose Greek verse is in a chapter of Swete's book that is not shipped (yet) is not `unplaced`: it is placed, and its English is woven in when the chapter ships (mw-u2w5klk.273). What `unplaced` still names in Genesis and Psalms (2026-11-05): a Greek verse Swete's file numbers with no word under it (Gen 31:51, Ps 43:8, 54:6, 63:3, 115:5, 117:4, 118:51, 135:23); after mw-u2w5klk.283 the Brenton verses of Ps 10:8, 114:10-18 and 115:11-19 are placed, and Brenton's 115:14 (the Greek 115:5 with no word) and 43:7, 54:5, 63:2, 117:4, 118:51, 135:23 are the ones `unplaced` names in the Psalms.

**Verse sets that differ, and the English that stands a verse out** (mw-u2w5klk.286). `npx tsx scripts/lxx/versesets.ts [--book <code>]` is the sweep: it walks every Brenton verse through `lxx2012ToGreek` and prints each chapter where the Greek verses reached are not Swete's (143 of 1,105 LXX2012 chapters, 2026-11-06). It finds a verse set that differs, not a shift of the same size, so it is a floor for the map and no proof of it. The chapters the map answered `same` for that were a verse out in a book that ships got rows in `LXX2012_ROWS` (`scripts/data/tvtms.ts`): **Genesis 22** (LXX2012 22:15 holds Swete's 15-16, so its 16-23 are the Greek 17-24), **Genesis 37** (37:32 holds the Greek 32-33, so its 33-35 are the Greek 34-36; its 36:44 is the Greek 37:1 by TVTMS) and **Psalm 149** (LXX2012 has 8 verses and its 8 holds the Greek 8-9). The same file's rows swap **Deuteronomy 5:17 and 5:18** (mw-u2w5klk.349.110: LXX2012 has 'murder' then 'adultery', Swete μοιχεύσεις then φονεύσεις), so each stands at the Greek verse its text is. mw-u2w5klk.349.130 gave the same file rows for the places where LXX2012's numbering is a verse or more off Swete's, each read against Swete's verses: **Deuteronomy 14** (no 14:14: its 15-29 are the Greek 14-28), **Joshua 6** (6:7 and 6:8 swapped), **Exodus 25** (its 7-34 are the Greek 6-33; the oil and incense of 25:6, which Swete lacks, stand with the Greek 25:5), **Exodus 35** (the table's Brenton column for 35:8-35:27 is not LXX2012's, so the section is in `LXX2012_REPLACED` and 35:8-19 stand at the same numbers), **Exodus 40** (LXX2012 joins 6-8, 10-11, 27-28, 29-30 and 31-33, so its 9 is the Greek 7, its 12-26 the Greek 10-24 and its 34-38 the Greek 28-32), **Leviticus 6 and 8** (6:5-7 are the Greek 6-8, 8:19-28 the Greek 20-29), **Numbers 9** (9:19-22 are the Greek 20-23), **21** (21:20 is the Greek 21) and **27** (27:4-6 are the Greek 5-7), **Amos 6** (LXX2012 has 15 verses and Swete 14: 6:10-11 are the Greek 10 and 6:12-15 the Greek 11-14, mw-u2w5klk.349.137), **Judges 5** (5:32 stands with 31 in the Greek 31), **Joshua 5** (LXX2012 has 16 verses and Swete 15: 5:14-15 are the Greek 14 and 5:16 the Greek 15, mw-u2w5klk.349.146), and **Joshua 8:30-35 and 9** (Swete has the altar on Mount Gaebal at 9:3-8, so Brenton's 8:30-35 are the Greek 9:3-8, his 9:3-26 the Greek 9:9-32 and his 9:27-29 the Greek 9:33; his 9:30-33 repeat 8:30-35 as an addition and stand nowhere; the table's section Jos.8:30--9:27 is in `LXX2012_REPLACED`, mw-u2w5klk.349.147), and **Joshua 20 and 21** (Swete numbers 20:4-6 with no word, so Brenton's 20:4-6 are the Greek 20:7-9; Brenton's 21:36 holds the Greek 21:36-37 and his 37 the Greek 38-39, so his 38-43 are the Greek 40-45, mw-u2w5klk.349.159). The map moves whole verses; **Jonah 2:7** begins with words that belong to the Greek verse before it ('to the clefts of the mountains;' renders εἰς σχισμὰς ὀρέων, the end of Swete's 2:6), so `LXX2012_SPLITS` (`scripts/data/tvtms.ts`, mw-u2w5klk.349.157) names the first words of a verse (a `head`) that stand at the end of another Greek verse's English, and `englishByGreekVerse` cuts them off there (it throws when the verse does not begin with them). A `tail` is the same for the last words of a verse that begin the Greek verse after (mw-u2w5klk.349.200: **Hosea 6:3** ends 'and shall know him:', Swete's καὶ γνωσόμεθα at the start of the Greek 6:3, and **6:10** ends 'in the house of Israel.', Swete's ἐν τῷ οἴκῳ τοῦ Ἰσραήλ at the start of the Greek 6:10): they stand at the start of that verse's English, before its own, and the verse throws when it does not end with them. A `mid` is words from the MIDDLE of a verse (with `at`: 'end' or 'start' of the Greek verse's English), and a verse may have a head and a tail or several rows (mw-u2w5klk.349.208: **the one verse-boundary table**, `LXX2012_SPLITS`, read by `englishByGreekVerse` for the aligner and, through it, by the sidecar check; Genesis 47:4 and Exodus 6:17, 11:9 and 18:17, Joshua 6:14, 7:2, 8:19 and 13:8, Psalms 16:3, 16:8, 33:16 and 33:19, Isaiah 3:9, 3:10, 3:17, 3:21, 6:8, 13:21 and 18:3, Judges 2:13 and 2:16 and Obadiah 1:3 have rows; mw-u2w5klk.349.209 added Genesis 13:11, 22:15, 23:5, 24:18, 24:27, 25:20, 27:44, 30:9, 31:53, 44:5, 46:13 and 49:2, and mw-u2w5klk.349.217 Genesis 37:32 (its 'And he recognized it, and said, ...' is the Greek 37:33), and mw-u2w5klk.349.248 Genesis 8:3 (its tail 'and the ark rested ... mountains of Ararat.' is the Greek 8:4, so `LXX2012_ROWS` has 8:3 at the Greek 8:3-4 and his 8:4, the Greek 8:5's first clause, at the Greek 8:5); Brenton's Isaiah 3:22 to 3:24 are the Greek 3:24 to 3:26 in `LXX2012_ROWS` because his 3:21 holds the Greek 3:21 to 3:23). A row stands the words at the Greek verse they render, so the model pass pairs them with that verse's Greek words; a chunk still points only at its own verse's Greek, and no new shape is needed. Edges not yet in the table are the leftovers the sidecars name (none in Genesis); Genesis 31:50's 'God is witness between me and you.' and 31:51 are not edges, Swete has no Greek for them. A Brenton verse that answers two Greek verses stands at the first, so the second has no English chunk: `lxx:ship` names those Greek verses on a `Greek verses with no English` line (Ps 149:9, Jos 21:37 and 21:39, and the second title verse of Ps 50, 51, 53 and 59, whose words stand in the title's chunk). **The English view draws such a pair as one row** (mw-u2w5klk.307): `englishRows` (`src/reader/septuagint.ts`, called by the Reader only in the English position of a Septuagint chapter) folds a verse with no English into the verse before it, which has `to` and `through` set (never in a file) and `g` holding both verses' Greek; its number reads as the range (`32-33`, and `37:32-33` beside it where the Greek's numbers differ from Lampas's), the Verse view opens it as `verses 32-33`, and Play reads the English once. The Greek view keeps every verse. `lxx:ship` names the folded verses on the `Greek verses with no English` line and any verse with no English and none before it with English on a `Verses with nothing to join` line (none today). **Genesis 31:51** holds: Swete numbers the verse and puts no word under it, Brenton's 51 is a second saying of "this heap and this pillar are a witness", and the rest of the chapter stands at its own verse; the ship note names it `unplaced`. Psalms 43, 54, 63, 115, 117, 118 and 135 are the same case (a numbered verse with no word, mw-u2w5klk.282).
The other books are not shipped and have no row, because a row is only as good as a reading of the two texts side by side. By a length alignment of the verses (words per verse; probable, not read against the texts) their chapters are of three kinds, to be read when the book comes to ship:
* a verse divided or joined differently, the numbers otherwise the same (every other verse stands where it should): 1ch 16; 1ki 9, 12, 15, 22; 1sa 20, 23; 2ch 3, 27; deu 31; est 4; ezk 40; hag 1; isa 13, 38; jdt 15; jer 10; job 10; jos 10, 12; neh 10, 11; pro 1, 18; sir 44;
* the numbers a verse or two out from some verse to the chapter's end (Brenton's n is Swete's n+1 or n-1, here or there): 1ch 6; 1es 1, 3, 5, 6; 1ki 5, 10, 11, 13, 20; 1sa 13; 2ki 25; 3ma 2; bar 3; bel 1; dan 6; deu 14, 25; est 9; exo 4; ezk 11, 33; ezr 2, 8; isa 3; jer 2, 7, 23, 37; job 35; nam 2; neh 3, 7; num 9; pro 8, 11, 15, 19; sir 3, 10, 11, 13, 16, 18, 19, 20, 22-25, 45; tob 6, 7, 10;
* a different text or arrangement, with no verse-for-verse map: 1ch 1; 1es 2, 8; 1ki 2, 3, 4, 6, 7, 14; 1sa 17, 18; dan 3, 4, 5; deu 23; exo 40; jer 17; lam 3; neh 12; pro 16, 20, 24, 29; sir 1, 17, 26, 30, 32-36; sus 1. Proverbs 30-31, Baruch's Epistle (`lje`), the Prayer of Manasseh and the Song of the Three (`s3y`) have no chapter of that number in Swete's file.

### `index.json`, `lexicon-grc-lxx.json` and the notices

* `index.json`: `{sources, books}`. `sources` names where each part comes from (greek, transliteration, annotations, english, versification, lexicon). Each of `books` is `{code, name, chapters, verses, fingerprints, lang: 'grc', lampas?, lampasChapters, shipped}` in Swete's order: the number of Greek chapters **of the book, shipped or not**, the verse count of each (0 for a chapter Swete's text lacks, **and for one not shipped**), each chapter's fingerprint (as `public/data/index.json` keeps them; `''` for a chapter not shipped), the code of the book in Lampas's Old Testament and, for each Greek chapter, **the Lampas chapter(s)** its verses are in (`[23]` for Greek Ps 22; `[]` where none is, **and `[]` for an unshipped Greek chapter**, so that `greekChapterOf` answers null for it and the Reader opens the Hebrew); `shipped` is the Greek chapters shipped, ascending (`[1, 2, 3, 4, 5, 6]`).
  A Lampas chapter whose verses are in more than one Greek chapter (Psalm 116 is Greek 114 and 115) is named only when **all** of those are shipped: with one missing it is in none of the entries, since opening the first would show half a Psalm.
* `lexicon-grc-lxx.json`: every distinct lemma of the shipped books, sorted, `{g, d, s}`: TBESG's gloss and definition (the Greek rules of `lexicon.json`) and its Strong's number. A lemma the derivation writes as several forms (`ὕδωρ, ὕδατος`) is looked up whole and then by each form; one TBESG lacks has `{g: '', d: '', s: ''}` and is named in the run's log. The app lays it into a loaded chapter's `lex` by lemma (`loadSeptuagintChapter`, src/data/lxxChapter.ts), since a word of this text has `s: ''`: `wordGloss` and `wordDefinition` read `lex[lemma]` for a chapter whose `edition` is `swete`.
* `LICENSE-swete.txt` and `README-swete.md`: eliranwong's `LICENSE` (GPL-3.0) and `README.md` for Swete's text, **byte for byte** from the pinned commit (`1d3efc3c`); the build copies them from `data/raw`. `README.md` states what is under which licence: Lampas's own lemma, parsing, layer and confidence are MIT (`data/lxx/LICENSE`, in files that hold references and never Swete's Greek), Swete's text and transliteration ship under the GPL-3.0 notice beside them, TVTMS and TBESG are CC BY 4.0.
  `ATTRIBUTION.md` and `src/tutor/credits.ts` credit Swete's Septuagint, and `tests/support/credits.ts` has a rule for the folder.

### The build and what it refuses

```bash
npm run data:build:lxx   # fetches the pinned Swete files, the transliteration, TBESG, TVTMS and LXX2012 into data/raw if absent, then writes public/data-lxx
```

It is deterministic (a second run writes nothing), writes a file only when its bytes differ, and removes a `.json` of the folder it no longer produces (a book that lost its annotation file). No paid API is called; the network is only for the pinned sources. It reads the annotation file's first line, `# shipped chapters: 1-6 of 50` (or `all 50`), as a comment and stops where it names chapters the rows do not hold. It stops, naming the reference, at **an annotation row for a ref Swete's text lacks**, at **a word with no row in a chapter that has some rows**, at a ref given twice, a transliteration the file lacks and a parsing code `decodeParse` cannot read.
`tests/unit/data-build-lxx.test.ts` runs it on fixtures under `tests/fixtures/lxx/` (Swete's Gen 1 and Greek Ps 22, their transliteration, `annotations-gen-1.tsv`, TBESG's rows for Gen 1's lemmas, the LXX2012 and TVTMS slices). The pure parts are `scripts/data/lxxChapter.ts`; `scripts/lxx/sources.ts` pins the transliteration file as `SWETE_TRANSLIT` beside the derivation's own sources.

## The spaced schedule (Dexie v10)

Not part of the text data: the phone's own store (`src/data/db.ts`, version 10) has a `reviews` table, one row per
item he reviews, key `[kind+id]` (indexes `due`, `kind`): `{kind, id, step, due, lastWhen, lapses, rights}`. A word
is kind `'word'` with its NFC headword as the id; the other kinds are `'grammar'` (a ladder idea's id), `'paradigm'` (a table's id, docs/paradigms.md
'Drill this table'), `'sound'` (a drilled sound or word) and `'drill-plan'` (a step of Your drill plan). `src/data/schedule.ts` holds the
rule (pure) and `src/data/repositories/reviews.ts` the rows (`recordReview`, `listDue`, `countDue`, `ensureScheduled`).

* Steps (provisional, the Governor to confirm): 1, 3, 7, 14, 30, 60 days (`STEP_DAYS`); past the last, a rare check
  every 90 days.
* A new item starts at step 0. Right twice in a row (`rights`) moves it up one step; a single right keeps the step and
  it comes back after that step's gap. One wrong drops it two steps (not below 0), adds a lapse, and it is due tomorrow.
* A Quick test answer (`recordAnswer`) calls `recordReview('word', lemma, right)`.
* A new install starts empty (mw-5r3p30.385): nothing is put in the word list, on the schedule or on the grammar ladder at the first
  open. The 63 BMA words of `seed-words.ts` are content (the Quick test's wrong choices, `seedDistractors`), never his progress.
* `seedScheduleIfFirstOpen` is the upgrade path of a store from before the schedule existed: it runs once, only when the store holds the
  old `wordsSeeded` flag (a phone that was seeded the old way), and does nothing on a new install (meta `reviewsSeeded`): every solid word starts at the 30-day step, due on one of the next 30 days in turn
  (so about two a day, not a flood); every learning word at step 0, due now; a dropped word is left off.
* How Review asks a word follows its step (`modeFor`, `FLASHCARD_STEP` in `schedule.ts`, provisional): multiple choice below
  step 3, a flashcard (see the lemma, Show, grade yourself) from step 3 up; a lapse that drops it below step 3 makes it multiple
  choice again. A word not on the schedule yet is at step 0.
* What is due counts live words only: `listDue` (and so `countDue`, the Reader's strip, Review's cards and the round) leaves out the
  row of a dropped or unlisted word. The row is kept, so a word taken up again comes back on the schedule it had (overdue ones are due at once).
* Every change publishes `review-due-changed` (docs/events.md).
* A grammar idea (`src/data/grammar/ladder.ts`, docs/grammar.md) is an item of kind `'grammar'` with the idea's id; `listDue`
  counts it live like any kind that is not a word.

## Grammar levels (Dexie v11)

The store's version 11 adds `grammarLevels`, one row per grammar idea, key `id` (index `level`): `{id, level, since, how}`.
`level` is `'solid'` (he has it), `'frontier'` (he is working on it) or `'notYet'`; `how` is what set it: `'placement'`,
`'review'`, `'sheet'`, `'tutor'` or `'marked'`. `src/data/repositories/grammarLevels.ts` keeps it:

* `setLevel(id, level, how)` writes the row and publishes `grammar-level-changed` (docs/events.md).
* `recordGrammarAnswer(id, right)` is `recordReview('grammar', id, right)` and the level from the new step in one transaction:
  `levelFromStep` says solid from `SOLID_STEP` (3, the 14-day step, provisional, the Governor to confirm) and frontier below it. So
  two rights in a row at step 2 turn an idea solid, a wrong at step 3 drops it to step 1 and frontier, and a not-yet idea
  that is answered becomes frontier. A right never lowers an idea he set solid by hand; a level that does not change keeps
  its `since` and `how`.
* `scheduleIdea(id, level)` puts the idea on the schedule if it is not there: step 0 for frontier, the 30-day step (due in
  30 days) for solid (the 'I know this' jump); not-yet ideas are not scheduled.
* `seedLevelsIfFirstOpen` runs once (meta `grammarLevelsSeeded`), after the upgrade: every term in `grammarKnown` makes every idea
  that covers it solid, `how` `'marked'`, scheduled at the 30-day step; an idea that already has a level keeps it.

## Offline

Only `data/index.json`, `data/lexicon.json`, `data/frequency.json` and `data/rom/8.json` are in the service worker's precache (`pwa-precache.ts`; the
globs name those four files, with no wildcard; `lexicon-hbo.json`, `frequency-hbo.json` and the Old Testament's chapters are not). Every other chapter is fetched when first opened and kept by a
CacheFirst route for `/data/` in `src/sw.ts` (cache `lampas-data-v<N>`, `src/dataCache.ts`: raise the version in a deploy that changes the data's shape, and the old cache is dropped on activate), so a chapter once read stays offline.
A chapter is kept under its fingerprinted address (`?v=`), so an update that leaves a chapter's data alone never fetches it again, and one that changes it fetches only that chapter and drops its old copy (`serveChapter`, `src/dataCache.ts`); the version is raised only for a change of the cache's own layout (3 is the `?v=` keys). The ladder lists (`/data/ladder/<lang>.json?v=`, `index.json` `ladders`) and the two Hebrew lists (`/data/lexicon-hbo.json?v=` and `/data/frequency-hbo.json?v=`, `index.json` `lists`, `listUrl` in `src/data/chapter.ts`, mw-fnvjof.17.41) are kept the same way, and so are the sermon and theme book files. A list asked for plain is kept as it first came, for good, so a list the deploy changes and the worker does not precache must be asked for by fingerprint: the Hebrew lists were plain until mw-fnvjof.17.41, and a phone that had loaded the lexicon then kept the copy without the 176 spellings. Every `/data/` file the app fetches: `index.json`, `lexicon.json` and `frequency.json` (precached: a new build replaces them), `<book>/<n>.json`, `ladder/<lang>.json`, `lexicon-hbo.json` and `frequency-hbo.json` (all by `?v=`). `/data-lxx/<code>/<n>.json?v=<fingerprint>` (the fingerprint in `/data-lxx/index.json`) is kept the same way by its own route (`isVersionedLxxChapter`, mw-lcv9z3g.6), and `/data-lxx/index.json` and `/data-lxx/lexicon-grc-lxx.json`, which carry no fingerprint, are `NetworkFirst` (a 5 s wait for the network, then the copy kept; what comes back is kept, so a new chapter's fingerprint reaches the phone and both are read offline), and `/lemma-forms/<lemma>.json?v=<version>` is CacheFirst under its version in the address.

### The offline copy (`src/data/offlineCopy.ts`, mw-lcv9z3g.1)

A chosen scope keeps chapters ahead of reading (Settings > Reading > Keep on this phone). Five scopes (mw-lcv9z3g.6; one at a time; the names are PROVISIONAL, the Governor's), saved as `offlineCopy` in the settings store (outside the registry, like `dailyDone`; `getOfflineScope` gives `'none'` for anything else): `'none'` (only what he has read, as above), `'hbo'` **Old Testament: Hebrew** (the 929 chapters of the 39 Old Testament books with their English, the two Hebrew lists `lexicon-hbo.json` and `frequency-hbo.json`, those books' sermon files and their cross-reference files, about 82 MB), `'lxx'` **Old Testament: Septuagint** (every Greek chapter of `/data-lxx/index.json` that is shipped, the index itself and `lexicon-grc-lxx.json`: about 10.5 MB for the six books shipped on 2026-11-09, and growing as books are added), `'nt'` **New Testament** (the 260 chapters of the 27 Greek books, their sermon files and their cross-reference files, about 38 MB) and `'all'` **All** (the three, no address twice, about 131 MB with the six books of the Septuagint shipped on 2026-11-09). **The cross-reference files** (mw-fnvjof.17.432) are `/xrefs/<book>.json?v=<fingerprint>`, the fingerprint from `public/xrefs/index.json` in the bundle, kept by the worker's own route (`isVersionedXrefs`): `'nt'` takes the 27 New Testament books' files, `'hbo'` the 39 Old Testament books', `'all'` the 66, `'lxx'` and `'none'` none, whatever Settings > Reading > Cross-references is, so the letters work the first time he turns it on with no network; a book whose file is not kept reads with no letter. A phone that saved `'nt'` or `'all'` before keeps the choice: `'all'` was the 66 books and the Hebrew lists and gains the Septuagint, and what it already keeps is not fetched again (`caches.match`). `offlineUrls(scope, index, sermons, lxx, xrefs)` lists the addresses, the chapters first (the row counts them: `OfflineProgress.chapters`, and `scope` says whose report it is). **The Septuagint's index is read at the start of each run**, as it is written at deploy and is not in the bundle: `runOfflineCopy` asks for it afresh (`cache: 'no-cache'`, through the worker's network-first route, which keeps it), so a changed chapter fingerprint is a new address and the worker's `serveChapter` drops its old copy; the lexicon, which has no fingerprint, is fetched again only when a chapter is. An index that cannot be had (after a wait for the phone to be online and one retry) is listed among the `failed` and the Septuagint keeps nothing else that run. **The megabytes on the chips are kept true** by `src/data/offlineSizes.ts`: the New Testament's and the Hebrew's are measured constants (`NT_BYTES`, `HBO_BYTES`) and the Septuagint's is worked from its index, verses at a per-verse rate (`LXX_VERSE_BYTES`, `LXX_PSALM_VERSE_BYTES`) and the lexicon, so it grows with the shipped books and All with it. `tests/unit/offline-sizes.test.ts` fails when a measured chip is over 10% from the committed files, and `npm run offline:sizes` (`scripts/offline-sizes.ts`) measures every chip against a real build: run it after `npm run lxx:ship -- --out dist/data-lxx` (it exits 1 when one is over 10% off; on 2026-11-09 it read hbo 77.0 against 76.89 MB, nt 36.0 against 35.72, lxx 11.0 against 10.53 and all 123.0 against 123.14).
Every file is fetched by the address the Reader uses (`chapterUrl`, `?v=<fingerprint>` from `index.json`), so the worker's `serveChapter` keeps it in `lampas-data-v4` and drops an older copy: **a kept chapter is the one at `index.json`'s fingerprint**, and after a deploy that changes a chapter the copy runs again and fetches only the changed ones. The Hebrew lists are asked for by their fingerprints in `index.json` `lists` (`hebrewLists`, `listUrl`), so a changed list is fetched once and replaces the old copy.
A run asks the cache from the page (`caches.open(DATA_CACHE).match(url)`, no HEAD) and fetches only what it lacks, at most 6 at once (`OFFLINE_CONCURRENCY`; three until mw-lcv9z3g.8 measured six faster with no failed file), each under `within()`. A fetch that fails is tried once more and then listed in `failed`, never thrown; `{done, total, bytes, failed, paused}` goes to `onOfflineProgress` listeners and ends at `done === total`. The `offline` event pauses it (no new fetch starts) and `online` goes on. The page's fetch is kept only when the worker controls the page.
**The copy is refreshed** (mw-lcv9z3g.3) by `refreshOfflineCopy`: once at app start, after the first render (`src/main.tsx` never awaits it and an update check that ends before the render waits for it), and after each update check of pwa-kit's `startAppUpdates` (every 30 minutes and on return to the foreground) that ends, through `updateChecked`, which wraps the registration's `update()` and does nothing when the check fails (offline). It is no network check of its own: it compares the index's addresses with the data cache (`caches.match`), and a changed fingerprint is a missing address, so only the changed chapters are fetched, and `serveChapter` drops each older copy. The index is the bundle's: a new build's `index.json` is read only once the build has taken over and the page has reloaded, so the refresh at the next app start is the one that fetches it. With scope `'none'`, or a copy run already going, nothing is done; otherwise the time of the check is saved as `offlineCopyChecked` (`getOfflineCheckedAt`, ms since 1970), for the settings row that will show it.

## Recorded audio timings (`public/data/audio`)

The recorded voice (mw-82lb97i; David reading the Majority Standard Bible) is the publisher's own MP3, played from their server by one audio element. **The MP3s are the publisher's and are never in the repo, the build or our server.** What Lampas keeps, same-origin, is when each verse starts and ends (`src/data/audioTimings.ts`):

- `public/data/audio/msb-david/index.json`: `{"v":1,"edition":"msb-david","voice":"David","books":{"jhn":[1,2,21]}}`, the chapters of each book that have timings (shipped with no books). **It is generated and git-ignored** (mw-zbgo4ep.49): `scripts/audio-index.mjs` writes it from the `<book>.json` files beside it (`npm run build`, `npm run dev` and the tests' global setup run it; `npm run audio:index:check` checks it), so no book's story edits it. Taking a book out (deleting its `<book>.json`) turns the recording off for it, with no code change.
- `public/data/audio/msb-david/<book>.json` (Lampas's book code), one file a book: `{"v":1,"edition":"msb-david","book":"jhn","chapters":{"3":{"audio":"https://openbible.com/audio/msb/MSB_43_Jhn_003_D.mp3","duration":312.45,"verses":[[1,4.20,12.86],[2,12.86,27.31]]}}}`. Seconds to two decimals; each triple is `[verse number, start, end]`.

`isBookTimings` and `isTimingsIndex` enforce: `v` 1 and the edition `msb-david`; the `book` a string; each chapter key a whole number; `audio` an `https` address; `duration` a finite number above 0; every verse a triple of three finite numbers; verse numbers whole and rising; `start` < `end`; a verse's `end` <= the next verse's `start`; the last `end` <= `duration`. The index's chapters are whole numbers, rising. (The verse numbers being those of `public/data/<book>/<n>.json` is the timing maker's check, not the guard's.)

The loader (`loadTimingsIndex`, `loadBookTimings`) fetches each file once a session and remembers it (only a fetch that threw is asked again). It resolves `null`, and never throws, when the file is missing, is not JSON (a server's `index.html` answering for it), fails its guard, is another book's, or the fetch fails; a book the index does not list is not fetched. `chapterTimingsNow(book, chapter)` gives what is already loaded, with no wait, or `null`. `verseAt(timings, seconds)` gives `null` before the first verse (the narrator's chapter title), a verse from its start until the next verse's start (a gap keeps the verse before it), and the last verse after its end; `spanOf(timings, verse)` gives `{start, end}` or `null`.

**The worker's rule** (`src/sw.ts`, `isAudioTimingsFile` in `src/dataCache.ts`): a GET of `/data/audio/...` is NetworkFirst (cache `lampas-data-v<N>`, a 5 s wait, like the Septuagint's plain files), registered before the CacheFirst rule for the rest of `/data/`, which would keep the first index for ever. `/data/audio/` is not in the precache (`pwa-precache.ts` names its json files; none is under `data/audio/`).

### The timing maker (`scripts/audio-timings/`)

`align.py` fetches each chapter MP3 of a book, aligns it to Lampas's MSB verse text and writes `public/data/audio/msb-david/<book>.json` (never `index.json`, which `scripts/audio-index.mjs` makes from the book files). It is run by hand when a book is added; **Python is not in the gate**. What the gate holds is the committed files: `tests/unit/audio-timings-data.test.ts` (the verse numbers are the chapter file's, each start < end, none overlapping, the last end within 10 s of the duration, the audio address the publisher's, and every start and end where the cut rule below puts it) and the lock, `tests/unit/audio-judged.test.ts` (no book ships unjudged). Its book table (`BOOKS`) holds all 66 books; the books timed are the ones `index.json` lists: the whole-Bible epic (mw-zbgo4ep) adds them book by book, so no list of them is kept here, and the Bible voice row's hint and help name none either (mw-ar5k42b.26).

**A book's timings are made in three steps, in this order, and the lock fails until all three are done** (the commands are under 'The commands' below): the maker times and cuts the book (`align.py`), the judge hears every verse of it (`judge.py`, [docs/audio-judge.md](audio-judge.md)), and the maker's listen pass writes what the judge heard into the listen list (`align.py --listen`).

- **The book table** (mw-zbgo4ep.1). `BOOKS` in `align.py` maps Lampas's book code to the two parts of the publisher's file name `MSB_<nn>_<Abc>_<ccc>_D.mp3`: the book's number (1 to 66, the canon's order) and its three-letter code. Source: the publisher's own list of the chapter files, `https://openbible.com/audio/msb/` (read once on 2026-11-13 with the User-Agent `lampas-audio-timings/1`: 1,189 files, 66 books, each book's chapter count the same as Lampas's `public/data/index.json`), with `https://openbible.com/audio.htm` (the page that links it) and `https://openbible.com/audio/msb_books/` (the whole-book files, whose codes agree). It is checked by one HEAD request of chapter 1 of each book, 2 s apart: all 66 answered 200 `audio/mpeg`. The publisher's three-letter code is Lampas's capitalised (`1sa` is `1Sa`) in 65 books; the one that differs is Titus, **`Tts`** (Lampas `tit`). `tests/unit/audio-timings-data.test.ts` reads this table from `align.py` itself, checks it holds all 66 books in the order of `public/data/index.json` numbered 1 to 66, and checks each timed chapter's `audio` address against it, for every book in `index.json`.
- **Run again.** A run that stops part way is started again with the same command: a chapter already in the book file is skipped (nothing fetched, no model loaded when none is left) unless `--redo`. A chapter left out stays out of the file, so a second run tries it again.
- **Measured (Genesis, 2026-11-13, the same Laptop).** `align.py --book gen`: 50 chapters, 1,533 verses, 3 h 48 min of audio, 50 requests (one a chapter), 6,368 s (106 min; about a third of a second of work for each second of audio, as John), every chapter timed, none left out. Seconds-a-word 0.23 to 1.17 (Genesis 15, a verse of a long pause), 4 to 8 s before verse 1, 0.07 to 0.65 s after the last verse. Seven verses have no room after them for the player's margin (19:1, 23:14, 23:17, 24:64, 26:28, 48:3, 50:4): they and the verses after them are Genesis's listen list, below. `--check`: 19 of 20 (24:51: the model spelt Rebekah 'rebecca', an edit distance of 2 on a name, not a timing fault).
- **A Psalm's title** (mw-zbgo4ep.1). Lampas keeps a Psalm's superscription INSIDE verse 1's text (English numbering: Psalm 3 verse 1 is 'A Psalm of David, when he fled from his son Absalom. O LORD, how my foes have increased!'), the section heading in the verse's `h`; nothing in the English marks where the title ends. The Hebrew words do: a Hebrew Psalm has one verse more than the English for a one-verse title (Psalm 3) and two more for a two-verse title (Psalm 51), each ending in a sof pasuq; `title_chunks` takes the English chunks whose Hebrew words lie in those first verses (62 of the 150 Psalms; the other 88 have 0 extra). Listened to (Psalms 3 and 117, 2026-11-13): the narrator says 'Audio Bible, Psalm three' and then reads the title straight into verse 1; he does not read the section heading `h`. So the title's words are aligned as the start of verse 1 and the opening wildcard takes the announcement. If a Psalm fails its checks with the title read, `align.py` tries it again with the title treated like a heading (`skip_title`: the opening wildcard takes the title, verse 1 begins at the first word after it) and says so in its line. `--check` on a chapter timed that way looks for the first word after the title, not the title's (mw-ar5k42b.51: `check_words`, from the quiet file's `titleSkipped`); no Psalm has needed it yet, so that is held by `test_align.py` alone.

- **Where it lives.** A virtualenv and a scratch folder OUTSIDE the repo, `~/.cache/lampas-audio-timings/`: `venv/` (Python 3.12 with the CPU-only wheels of torch and torchaudio, no CUDA), `mp3/` (the publisher's chapter files), `torch/hub/` (the weights). Nothing is installed system-wide, nothing of it is in the repo (`.gitignore` also bars `*.mp3` under `scripts/audio-timings/`), and `mp3/` may be deleted once the checks pass.
- **Set up once.** `uv venv ~/.cache/lampas-audio-timings/venv`, then `uv pip install --python ~/.cache/lampas-audio-timings/venv/bin/python -r scripts/audio-timings/requirements.txt` (the file pins `torch==2.7.1+cpu`, `torchaudio==2.7.1+cpu` from `https://download.pytorch.org/whl/cpu`). The weights download into `torch/hub/` on the first run.
- **Run.** One process, one chapter at a time, torch on 4 threads, never two runs at once: `nice -n 10 ~/.cache/lampas-audio-timings/venv/bin/python -I scripts/audio-timings/align.py --book jhn [--chapters 3,4] [--scratch <dir>]`. It prints a line a chapter (verses in the text, verses timed, the audio's duration, seconds before verse 1, seconds after the last verse, the shortest and longest seconds-a-word of a verse) and the fetch log. A chapter that fails a check (a verse count that differs, a verse under 0.12 or over 1.5 seconds a word) is left OUT of both files and named; the app reads it in the phone voice. `--allow-flagged 3:5` passes a verse whose seconds-a-word was looked at and explained. `--cut` runs the cut rule alone, from the aligner's letters already kept (no model, nothing aligned again: a minute for John), for a changed `player-slop.json` or a changed rule; `--listen` is the last of the three steps. `--check` is the sanity check: 20 verses spread over the book by a fixed seed, the audio between a verse's start and end decoded greedily by the same model must begin with the verse's first word and end with its last (one letter's difference allowed) in at least 18.
- **Method.** The verse text (`e[].t` joined) is lower-cased, punctuation dropped, digits spelled out; a token that gave no letters is printed. Emissions are made in 20 s windows with 2 s of context a side; `torchaudio.functional.forced_align` aligns the words with a wildcard ("star") token before verse 1, before each verse with a heading `h`, and after the last verse, so a spoken title or heading is not stretched into the verse beside it. A CTC model puts a letter near the middle of its sound, so the alignment is not where a verse starts or ends (a verse cut at its letters was heard clipped in a quarter of John 3's verses): all that is taken from it is, for each verse, the second its first letter starts and the second its last letter ends (`letters_of`), which say BETWEEN WHICH LETTERS each boundary lies. Where the edge is, is read from the recording's level by the cut rule below. Method after [bsb-align](https://github.com/BSB-publishing/bsb-align) (MIT); none of its timing data is used.
- **The time base: every second is a second of the clock the browser SEEKS by** (mw-ar5k42b.25; `decode`, `mp3_layout` in `align.py`). The player starts each verse by a seek, and the publisher's file is constant-rate (192 kb/s) with no Xing header, which Chromium seeks by BYTE position: second x 24,000 bytes, past the tags at the file's head. The Old Testament files are spliced from pieces, and each piece's own 45-byte ID3 tag is left INSIDE the file (Genesis: 786 in its 50 files, 35 in chapter 24; John's and Jude's files have none). ffmpeg, decoding such a file through, says 'Header missing' at each tag and drops the frame after it, so its clock falls 28 ms (a frame, 26.1 ms, and the tag's 45 bytes, 1.9 ms) behind the seek clock at every tag. Timings on ffmpeg's clock therefore played early in the app, by 0.955 s at Genesis 24:64 (measured in Chromium, [docs/audio-judge.md](audio-judge.md) 'Time zero'): played alone it ended 'she got' and 24:65 began 'down from her camel'. So `decode` hands ffmpeg the frames with nothing between them (none is lost) and lays each stray's own time back in as silence: sample n is second n / 16000 of the seek clock, and the chapter's `duration` is the audio element's. A file with nothing between its frames is decoded as it lies (the two clocks are one). The judge hears the same decode. A file whose seek clock is not this measured one stops the run: frames of more than one bit rate, or a Xing, Info or VBRI header (the browser then seeks by the header and trims the encoder's delay). **A file PLAYED THROUGH still slips 28 ms at each tag** (the browser's decoder drops the same frame as ffmpeg's; measured at four tags of Genesis 24, docs/audio-judge.md): a passage of several verses played from one seek ends that much late for each tag it crosses, a whole chapter of Genesis 24 nearly a second; that is the player's to cure, not a timing's. A book aligned before this (its quiet file `v` 2) has its letters on the played-through clock: `--cut` moves them (`onto_seek_clock`: each later by the slips before it, checked by the two decodes' lengths) and the quiet file's `through` lists the chapters not yet moved; `--listen` and the gate refuse a book with any.
- **The cut rule** (mw-ar5k42b.3; `cut_chapter` in `align.py`). It is one rule for every verse of every book: no verse is named in the maker and no number is edited by hand. It replaces the fixed padding (0.15 s before, 0.25 s after) and the gap pass of mw-82lb97i.27, which placed only ends. The narrator's recording is gated: between phrases it is digital silence (about -90 dBFS; speech is above -45), so the recording's level (the RMS of 10 ms frames every 5 ms; a quiet is 60 ms or more below -60 dBFS) says to 5 ms where a sound has died and where the next begins. A **boundary** is what lies between the last letter of one verse and the first letter of the next (before the first verse: from second 0; after the last: to the file's end).
  1. **Both edges are placed from the sound.** The quiet of a boundary is the LONGEST quiet between its two letters (a stop's closure inside a word is a shorter one and stays with its word). The verse before ends in it and the verse after starts from it.
  2. **The player's margin is kept wherever the recording leaves room.** The margin is `lead` and `tail` of `scripts/audio-timings/player-slop.json` (the ONE file, which the judge widens each clip by) and `insideTail`, the `inside.tail` of `scripts/audio-timings/player-margin.json`: how far BEFORE an end the player may stop (it pauses `END_SLACK` early after a fade; mw-ar5k42b.9). The maker reads both (`read_slop`) and holds no copy of the numbers. A verse's END is `insideTail` after its last sound has died (to two decimals, never earlier) and at least `tail` before the next sound; its START is `lead` before its first sound begins (never later). So the clip at its longest (`start - lead` to `end + tail`) holds nothing of a neighbour, the clip at its shortest (`start + lead` to `end - insideTail`) loses nothing of its own, and a stop that comes later still has the rest of the quiet. **A click before a verse's first word is not its first sound** (mw-ar5k42b.6; `Level.past_clicks`): a sound of 20 ms or less with 30 ms or more of silence after it, a silence that begins before the verse's first letter, is passed over, and the boundary's onset is the word's. The silence is measured as it plays (mw-ar5k42b.25): a tag inside the file and the frame after it are on the seek clock and in no player's sound ('The time base' above), so a silence that holds one plays 28 ms shorter. Genesis 19:30 on the seek clock: the last sound of a spliced piece, four loud frames at -41 dBFS, 50 ms of silence with a tag in it, then 'Lot'; as played the silence is 22 ms, too little to say the sound is not the word's, so it is the verse's first sound, as it was before (passed over as a click, it had the judge flag the start `head-clipped` by 0.025 s; Numbers 26:5 and 35:6 are the same). John 9:40 has one: 15 ms of sound at -46 dBFS, 60 ms of digital silence, then 'Some'; the quiet file gave 9:39's next onset as 313.57 (the click) and 9:40 started at 313.52, and now they are 313.645 and 313.59. Two limits keep the rule from cutting a word: before a word that begins with a stop (b, c, d, g, j, k, p, q, t) a sound as short may be the word's own, the stop's release or its faint start, and stays the verse's first sound (Exodus 4:7 'Put' and Genesis 4:5 'But' have 5 to 10 ms at -60 dBFS, 30 to 35 ms before the burst); and at a verse's END a sound as short after a silence is a stop's release and stays with its word. Of the four books cut when the rule came (John, Genesis, Exodus, Leviticus: 4,402 verses) it moved one start, John 9:40's. **A sound the aligner leaves out of both verses** (mw-zbgo4ep.60; 1 Kings 13:26: 0.32 s of 'HOM' between the longest quiet and a shorter one, with verse 26's first letter at the shorter one's end, within `LATE_LETTER`) is in neither: the verse before ends in the longest quiet, the verse after starts from the later one, as a heading is cut. Only a sound of more than `BLIP` is read so; a short one stays with the word.
  3. **A quiet too short for that** (less than `insideTail + tail` before an end, twice the lead after a start, to the timings' two decimals): the cut is the middle of the quiet, the end at or just before it and the next start at or just after, each way keeping what margin there is.
  4. **No quiet at all: the narrator reads on.** The cut is the quietest instant between the two words (the frame whose level, smoothed over 20 ms, is the lowest of those between the two letters), and it is both the end of the one verse and the start of the next. The margin is shared equally because of what the judge hears. At John's three read-ons (2:9 into 2:10, 5:28 into 5:29, 9:18 into 9:19) each end and each next start was tried from 50 ms before the instant to 50 ms after, and the judge's letters ear and words ear heard the clip at its longest and at its shortest: with the END at the instant both ears hear the verse's last word whole ('the bridegroom aside', 'will hear his voice', 'summoned his parents') and no letter of the next verse's 'and'; an end 20 ms later lets the letters ear hear 'VOICE AN' and 'PARENTS AND', an end 50 ms earlier loses the S of 'parents'. With the next START at the instant the words ear hears 'and said', 'and come out', 'and asked' (at 9:19 the clip at its shortest loses the 'and'); a start 20 to 30 ms later loses the 'and' at all three.
  5. **What is spoken and is not a verse is in no verse.** Where the aligner was given a wildcard (before the first verse: the announcement, 'Audio Bible, John, chapter one'; before a verse with a heading; after the last verse: a closing line), the verse before ends in the FIRST quiet of 0.2 s or more between the two letters and the verse after starts from the LAST one, so whatever is spoken between them is in neither. No field was added to the timings for it (a verse's start is simply after the announcement has died), so `src/data/audioTimings.ts` and its guards are unchanged.

  The last verse of a chapter ends by its own last sound like any other (before the rule it kept the aligner's guess).
- **What the maker measured** is kept in `scripts/audio-timings/quiet/msb-david-<book>.json` (`v` 3: every second on the seek clock, 'The time base' above; `through`, the chapters whose letters are still on the played-through clock, none in a book that ships), a chapter to a line: `slop`, the margin the book was cut for; `aligned[chapter]`, each verse as `[verse, its first letter's start, its last letter's end]` (all the rule takes from the model, kept so `--cut` needs no model); `chapters[chapter]`, the boundaries, one more than the verses, each `[the verse before it (0: before the first verse), the second the sound before it has died, the second the sound after it begins]`, to 5 ms, with `null` where nothing sounds on that side (the file ends in quiet after the last verse). A boundary read on through is `[verse, null, null, the cut]`; where something else is spoken between two verses two more seconds say from when to when. `titleSkipped` lists the Psalms timed with the title left to the wildcard. `tests/unit/audio-timings-data.test.ts` works every start and end out again from these rows and the slop and holds the committed timings to them, so a number changed by hand fails there as well as at the lock. `judge.py --prove` plants its faults by the same rows.
- **The listen list** (`scripts/audio-timings/listen/msb-david-<book>.json`): the edges of 3 and 4, where no cut is clean, an edge to a line: `{"verse":"2:9","edge":"tail","reason":"the narrator reads on into verse 10: no quiet between 'aside' and 'and'; ...","room":0.0,"cut":71.41,"judge":[...]}`. `edge` is `head` (the verse's first sound) or `tail` (its last); `room` is the seconds of quiet there; `judge` is what the judge hears at the chosen cut: `"ok"`, or its flags of that edge copied from the judged report. **These are for the Governor's ear**, and the judge's flags on them are expected; a flag anywhere else is a fault. The maker lists an edge by its own measure only (no room for the margin); it never lists an edge because the judge flagged it. The one kind the listen pass adds from the report is the judge's `text-differs` (edge `text`: both of its ears heard another word than the text in the middle of a verse), which no cut can cure and can only be listened to.
- **The lock** (`tests/unit/audio-judged.test.ts`; vitest, committed files only, no audio and no model). For every book that has a `public/data/audio/msb-david/<book>.json` (so every book the generated `index.json` lists): `scripts/audio-timings/judged/msb-david-<book>.json` exists; its `timings.sha256` is the sha256 of the timings file as committed; it was judged at the slop in `player-slop.json` and the book was cut for that slop; it has a verdict for every verse; every flag in it is on the book's listen list (the same verse and the same edge); every edge on the listen list is one the quiet file shows no room for, and says what the report says of it; John's list holds at most 8 verses. So a timings file changed by hand, made again and not judged again, judged at another margin, or shipped unjudged fails the gate, and so does a listen list padded to pass. **The way out is never an edit of the test:** run the three steps again, or take the book out of the app (delete its `public/data/audio/msb-david/<book>.json`: `index.json` is made from those files, so the recording is then off for it and the app reads it in the phone voice).
- **The commands, in order** (one process at a time, `nice`, never beside the rig's tests; the judge's venv is set up in [docs/audio-judge.md](audio-judge.md)):

  ```bash
  nice -n 10 ~/.cache/lampas-audio-timings/venv/bin/python -I scripts/audio-timings/align.py --book jhn           # 1. align and cut (the model; a chapter already done is skipped)
  nice -n 10 ~/.cache/lampas-audio-timings/venv/bin/python -I scripts/audio-timings/align.py --book jhn --cut     #    or: cut again from the letters kept (no model), after player-slop.json changed
  nice -n 10 ~/.cache/lampas-audio-timings/judge-venv/bin/python -I scripts/audio-timings/judge.py --book jhn     # 2. the judge hears every verse and writes judged/msb-david-jhn.json
  nice -n 10 ~/.cache/lampas-audio-timings/venv/bin/python -I scripts/audio-timings/align.py --book jhn --listen  # 3. what the judge hears at each listed edge; exit 1 when a flag is outside the list
  TZ=UTC npx vitest run tests/unit/audio-judged.test.ts tests/unit/audio-timings-data.test.ts                     # the lock and the rule, as the gate runs them
  ~/.cache/lampas-audio-timings/judge-venv/bin/python -m pytest scripts/audio-timings/test_align.py -q -p no:cacheprovider   # the rule on synthetic chapters (by hand; not in the gate)
  ```

  A book that does not reach zero flags outside its listen list is taken out of the app (its `public/data/audio/msb-david/<book>.json` deleted). After a change of `player-slop.json` or of `inside.tail` in `player-margin.json` every book is cut again (`--cut`), judged again and listed again: the lock fails until it is.
- **One command for a book, a fresh box, the whole Bible's cost** (mw-ar5k42b.4): `scripts/audio-timings/run-book.sh <book>` does the three steps below into `<cache>/staged/` (outside the worktree, never `public/`), `box-setup.sh` readies a box, `shares.json` cuts the 66 books into 5 shares; [docs/audio-run.md](audio-run.md) has them and the estimate.
- **Measured (the cut rule, 2026-11-14, slop 0.05 / 0.05, the Laptop).** **John**: 879 verses; 863 starts moved (the widest +0.13 s, 3:21; before the rule a start was the aligner's first letter less 0.15 s, 0.125 s before the first sound at the median and after it in four verses) and 176 ends (the widest -0.10 s, 15:27). The judge: 873 ok and 6 flagged, all six on the listen list, against 858 ok and 21 flagged before. The listen list holds 8 verses: the three boundaries read on through (2:9 into 2:10, 5:28 into 5:29, 9:18 into 9:19) and 1:24 into 1:25, a quiet of 75 ms, which the judge passes cut in its middle. **Genesis**: 1,533 verses; 1,510 starts moved (the widest +0.14 s, 36:16) and 332 ends (the widest +0.18 s, 23:14, whose long faint tail the old end cut). The judge: 1,516 ok and 17 flagged, all on the listen list, against 1,505 ok and 28 flagged before. The list holds 17 verses: six boundaries read on through (19:1, 23:17, 24:64, 26:28, 48:3, 50:4, each with the verse after it), 23:14 into 23:15 (50 ms of silence after a long faint tail), and three `text` (11:19 and 11:21, where the narrator says 'two hundred and nine' and the text spelled out has no 'and'; 46:24, where both ears stumble on the name Jahzeel). Genesis 14 ends with a word of a retake left in the recording ('They', 140 ms after the last verse): rule 5 keeps it out of 14:24. A fresh run of the whole maker (the model and the cut) for John 2 and for Genesis 14 wrote the committed files again byte for byte, and `--cut` run twice changes nothing. Aligning took 58 min for John and 113 min for Genesis here (a host at a load of 20 to 26); `--cut` about a minute a book; the judge over timings whose recording it has heard, 2 min (John) and 4 min (Genesis). `--check` after the rule: John 19 of 20 (8:35: the model wrote 'forever' as two words), Genesis 19 of 20 (24:51, 'rebecca', as before).
- **Measured (the inside tail, mw-ar5k42b.9, 2026-11-18, cloud1: 8 cores).** Each end moved to `insideTail` (player-margin.json `inside.tail`, 0.097 s, so 0.10 s to two decimals) after the last sound; no start moved. Ends moved: John 875 of 879, Genesis 1,526 of 1,533, Exodus 1,176 of 1,178, Leviticus 859 of 859, Numbers 1,276 of 1,288, each by at most 0.05 s and all later. The judge, before and after (ok / flagged / listen-list verses): **John** 873 / 6 / 8 to 872 / 7 / 8 (1:24's tail, already listed, is now tail-clipped: 75 ms of quiet); **Genesis** 1,516 / 17 / 17 to 1,515 / 18 / 18 (14:24's tail is newly listed: its 140 ms of quiet is less than the 147 ms an end needs); **Exodus** 1,173 / 5 / 5, unchanged; **Leviticus** 859 / 0 / 0 to 858 / 1 / 1 (11:29's tail: 150 ms of quiet holds the 147 ms, but not once the end is rounded up and the next start down to two decimals, so it is cut in its middle and the player's early stop may lose 22 ms of 'lizard'); **Numbers** 1,268 / 20 / 23 to 1,264 / 24 / 25 (14:6's tail, 110 ms, and 31:37's, 125 ms, newly listed). No flag is outside a listen list. Judging took under 3 minutes for the four books whose recordings the judge had already heard on this box, and 32 minutes for Numbers, heard fresh beside them.
- **What allows the download** (the Mayor's reading, 2026-11-11). The publisher offers these files as public downloads ("Audio Downloads" at `https://openbible.com/audio.htm`: per-chapter files and a zip of all chapters); the site has no robots.txt rules; the MSB text is public domain (`https://berean.bible/terms.htm`: "All uses are freely permitted"). The fetch is polite: one sequential request per chapter file, 2 s between files, the generic User-Agent `lampas-audio-timings/1`, a file already whole in `mp3/` is never fetched again, at most 2 retries a file (only for a lost connection) with a growing wait, and a 4xx or 5xx stops the run.
- **The weights and their licence.** `torchaudio.pipelines.WAV2VEC2_ASR_LARGE_LV60K_960H`, wav2vec 2.0 large (LV-60k) fine-tuned for English letters on 960 h of LibriSpeech. Read at `https://docs.pytorch.org/audio/stable/generated/torchaudio.pipelines.WAV2VEC2_ASR_LARGE_LV60K_960H.html`: "Originally published by the authors of wav2vec 2.0 [Baevski et al., 2020] under MIT License and redistributed with the same license." The MMS forced-aligner weights (what the pip package ctc-forced-aligner and bsb-align use) are CC-BY-NC and are NOT used.
- **Measured (John, the Laptop: 20 cores, 4 torch threads, `nice -n 10`).** `du -sh ~/.cache/lampas-audio-timings` is 2.2 GB (the venv 786 MB, the weights 1.2 GB, the 21 MP3s 165 MB). Aligning 20 chapters took 45 min 26 s (about a third of a second of work for each second of audio; the longest chapter, John 6 of 548 s, 202 s), plus 106 s for the first run on John 3; `--check` takes 79 s. 21 requests in all, one a chapter, none repeated. The recordings run on 0.09 to 0.22 s after the last verse, and the narrator speaks a title for 4.5 to 8.2 s before verse 1.

## The places of each book (not in `public/data`)

`src/maps/data/places/<book>.json` (62 files, the largest about 67 KB, committed) is STEPBible's TIPNR cut into the places each book names, with their verses, Strong's numbers, positions and regions, by `npm run places:build` (`scripts/places-build.ts`).
It reads the committed chapter files (`public/data`) only to note where in a verse a place stands. It is not Bible text; the app loads a book's file as its own chunk, on the first ask for a verse's maps. Its shape, refresh and the matching of names are in `docs/maps.md`; `ATTRIBUTION.md` credits TIPNR.

## The sermon index (`public/sermons`, not in `public/data`)

`public/sermons/index.json` and `public/sermons/<source>/<book>.json` (65 book files for Spurgeon, about 1 MB in all, committed) are the free sermon index: each sermon's title, the passage it was preached on and the address where it is read, by book, built by `npm run sermons:build` (`scripts/sermons-build.ts`) from the sermon-index repository at a pinned commit (`data/sermons/sources.json`). It is not Bible text and not under `public/data`. It is **not precached** (fetched on first use), and the offline copy keeps it: `'nt'` the files of the 27 New Testament books, `'hbo'` the 39 Old Testament books, `'all'` every file, each asked for as `/sermons/<source>/<book>.json?v=<fingerprint>` and kept by the worker's own route (`isVersionedSermons`). Its shape, the build and the sources are in `docs/sermons.md`; `ATTRIBUTION.md` credits each source.

## Cross-references

`public/xrefs/index.json` and `public/xrefs/<book>.json`, one for each of the 66 books (6,864,756 bytes in all, 2,053,895 gzipped; the largest Psalms, 592,541 bytes), committed, are the
cross-references: CrossReferences.org's Berean Standard Bible edition of the Treasury of Scripture Knowledge (tag `v2.3`, `tsv/crossreferences_bsb.tsv`), each phrase placed in
the English Lampas shows, and OpenBible.info's votes to say which references of a long group show first (mw-fnvjof.17.427; the design: `docs/design/cross-references.md`).
They are built by hand with `npm run xrefs:build` (`scripts/xrefs-build.ts`, `scripts/xrefs/`), not in the gate. The Reader's letters read them, the worker keeps them by fingerprint and
the offline copy takes them with its chapters (see Offline). `tests/unit/xrefs-shipped.test.ts` holds the committed files; `tests/unit/xrefs-build.test.ts` holds the build over
rows cut from the two sources (`tests/fixtures/xrefs/`).

### A book's file

```text
{"3":{"11":[{"p":"sang responsively","at":[0,9,17],"r":[[1,15,21],[15,12,24],[15,12,40],[18,24,7,10],[22,6,3]]}, ...],
      "12":[...]}, ...}
```

- The keys are the chapter, then the verse, in Lampas's numbering; only a verse with references is there.
- A verse holds its **groups**, one a phrase of the source. The groups with no place come first, in the source's order (they are the verse's one letter); then the placed ones in the
  order their phrases stand in the verse (the source lists them in the King James Version's order: Ezra 3:12).
- `p` is the phrase: where it has a place, the verse's own words there (so a straight mark of the source reads as the verse's curly one); where it has none, the source's words. It is absent
  when the source gives none (an empty phrase).
- `at` is the place: `[run, offset, length]`, the run of the verse's `e[]` the phrase starts in, where in that run's `t` it starts, and its length in the runs joined by a space (it may
  run on over later runs). Joining the runs with a space and cutting `length` characters from the start gives `p`. Absent when the phrase has no place.
- `r` is the passages in the source's order: `[book, chapter, verse]` or `[book, chapter, from, to]`, `book` the book's place in CANON (0 Genesis, 65 Revelation).
- `more` is there only on a group of more than 12 passages: the places in `r` that stand after the fold, in order. The 12 before it are those with the most votes at OpenBible.info, a
  tie going to the one the source lists first (`foldByRank`, `src/kit/peek/fold.ts`); a passage OpenBible has no row for ranks below every voted one.

`index.json` names the source, its repository, the tag, the file and the licence, the votes' source, address, licence and the date on the file's first line, and `books`: each book's code, in
CANON's order, with the first 12 hex of the SHA-256 of its file's bytes (the address a later story asks for the file by).

### The build

1. Fetches GitHub's zip of the tag (https://github.com/CrossReferences-org/bible-cross-references/archive/refs/tags/v2.3.zip) and https://a.openbible.info/data/cross-references.zip into
   `data/raw/xrefs/` unless they are there, and checks each against its sha256 in `scripts/data/pins.ts` ('Pinned sources'): other bytes stop it, naming both hashes.
2. Reads `tsv/crossreferences_bsb.tsv` (book, chapter, verse, anchor, references separated by `|`) and `cross_references.txt` (from, to, votes).
3. Moves Romans 16:25-27, the doxology, to 14:24-26, where the Byzantine text has it, both as a verse with phrases and as a passage referred to.
4. Drops a row on a verse the texts Lampas reads do not have (Nehemiah 7:68, Acts 8:37, 15:34, 24:7), and a reference none of whose verses Lampas has (Acts 8:37, 24:7; Luke 17:36,
   Acts 15:34 and Nehemiah 7:68 are only inside ranges, and this edition never names Revelation 12:18); a range that ends on such a verse is kept to the verses Lampas has. Each is counted.
5. Finds each phrase in its verse's English as `public/data` holds it: the runs `e[].t` joined by a space, curly and straight marks the same, the spaces beside a dash left out (a run
   ends at a dash, so the joined English reads `morning — the` where the source has `morning—the`), whole words only. A phrase that stands twice is placed at its first place, and the
   second of two like phrases in a verse at the next.
6. Joins OpenBible's votes by the verse and the first verse of each reference, and makes each run of a reference of two parts (`Ps 33:6,9`, `Rev 12:17; Rev 13:1`) a passage of its own
   with the vote of the whole.
7. Puts the groups in the order above, marks the fold of each group over 12, and writes the 67 files, rewriting only a file whose bytes differ and removing any other file in
   `public/xrefs/`; then prints its counts. A second run ends `0 files written`.

**OpenBible's pin.** Its zip has no versioned address and its file is redated as it is refreshed. The design measured the file dated 2026-12-07 (sha256 `ec8144fd...781d85f`); on 2026-12-15 the
address served the one dated 2026-12-14 (1,983,954 bytes, sha256 `ab02b3c0...40decd8`), and the pin was moved to it by mw-fnvjof.17.427. To move it again, as a Builder's act: fetch the new
zip into an empty directory, put its sha256 in `OPENBIBLE_XREFS_SHA256`, delete `data/raw/xrefs/openbible-cross-references.zip`, run `npm run xrefs:build`, read what changed in
`public/xrefs/` (only `more` and the index's date can), and add a line here.

### What the build printed

On 2026-12-15, fetched fresh:

```text
Old Testament: 45219 phrases, 44931 placed (99.36%), 288 not placed (5 not found word for word, 283 empty in the source)
New Testament: 18441 phrases, 17816 placed (96.61%), 625 not placed (510 not found word for word, 115 empty in the source)
63667 rows read; 305879 references kept, making 336837 passages; 300743 references with a vote at OpenBible.info; 3156 groups over the fold
116 rows and references moved from Romans 16:25-27 to 14:24-26; 3 passages kept to the verses Lampas has
references dropped, by verse: Acts 8:37 26, Acts 24:7 3
rows dropped (a verse Lampas's texts do not have): Neh 7:68 1, Acts 8:37 3, Acts 15:34 1, Acts 24:7 2
67 files, 6864756 bytes (the largest psa.json, 592541); 67 files written
```

The New Testament's 510 phrases not found are mostly where the Byzantine text, which the Majority Standard Bible translates, reads otherwise (Matthew 6:12 'as we also have forgiven'
against Lampas's 'as we also forgive'); with the 7 rows dropped, the 63,667 rows are 63,660 phrases.
