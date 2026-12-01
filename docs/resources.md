# Study resources

Settings > Study resources lists every resource registered in `src/resources/`, each with an on/off switch, all off to start
with. A word's sheet has a **Study** row with the links of every resource that is on, and no row when none is. Only links are
built: no lexicon text is bundled in Lampas and none is fetched, so the licences of BDAG and the others never come into it.
The switches and the names he types are kept in the settings store (`resource.<id>` is `on` or `off`,
`resourceOption.<id>` the typed text; `src/data/repositories/resources.ts`) and survive a close. They are not in the
settings registry (`src/settings/registry.ts`), so the Bible talk cannot change them.

<!-- toc -->

- [The two that ship](#the-two-that-ship)
- [Logos: his lexicons, the scheme and the fallback](#logos-his-lexicons-the-scheme-and-the-fallback)
- [A Hebrew word in Logos (mw-5vvlay.2, PROVISIONAL, UNVERIFIED on a device)](#a-hebrew-word-in-logos-mw-5vvlay2-provisional-unverified-on-a-device)
- [Grammar books in Logos: Read more on an idea sheet (mw-5r3p30.381, PROVISIONAL, Governor to confirm)](#grammar-books-in-logos-read-more-on-an-idea-sheet-mw-5r3p30381-provisional-governor-to-confirm)
- [An Old Testament verse's actions and resources in this epic (mw-uqlxea.3)](#an-old-testament-verses-actions-and-resources-in-this-epic-mw-uqlxea3)
- [The Septuagint in Logos (mw-u2w5klk.266)](#the-septuagint-in-logos-mw-u2w5klk266)
- [Old Testament chapters in Logos (mw-5r3p30.71)](#old-testament-chapters-in-logos-mw-5r3p3071)
- [Devotionals: a Logos devotional at a date (mw-1fwagb.2, PROVISIONAL, Governor to confirm)](#devotionals-a-logos-devotional-at-a-date-mw-1fwagb2-provisional-governor-to-confirm)
- [Bible Word Study's lemma](#bible-word-studys-lemma)
- [Works he holds in Logos (mw-5r3p30.675, PROVISIONAL, Governor to confirm)](#works-he-holds-in-logos-mw-5r3p30675-provisional-governor-to-confirm)
  - [A place inside a book (mw-5r3p30.708, PROVISIONAL, UNVERIFIED on a device)](#a-place-inside-a-book-mw-5r3p30708-provisional-unverified-on-a-device)
- [Greek or English: the dial and the lists (mw-5r3p30.710, PROVISIONAL, Governor to confirm)](#greek-or-english-the-dial-and-the-lists-mw-5r3p30710-provisional-governor-to-confirm)
- [The catalogue (mw-rfjjzd.2, PROVISIONAL; docs/design/library-at-scale.md 3.1)](#the-catalogue-mw-rfjjzd2-provisional-docsdesignlibrary-at-scalemd-31)
- [Share his Logos list to Lampas (mw-rfjjzd.7, PROVISIONAL, UNVERIFIED on a device; docs/design/library-at-scale.md 5.1)](#share-his-logos-list-to-lampas-mw-rfjjzd7-provisional-unverified-on-a-device-docsdesignlibrary-at-scalemd-51)
- [The Logos Atlas and the Lexham Geographic Commentary on the Maps sheet (mw-zbjgn3r.7, PROVISIONAL, UNVERIFIED on a device)](#the-logos-atlas-and-the-lexham-geographic-commentary-on-the-maps-sheet-mw-zbjgn3r7-provisional-unverified-on-a-device)
- [How to add a resource](#how-to-add-a-resource)
- [The tutor's links (mw-5r3p30.75, PROVISIONAL, Governor to confirm)](#the-tutors-links-mw-5r3p3075-provisional-governor-to-confirm)
- [Audio Bible: Listen in Audible (mw-5r3p30.390, mw-5r3p30.451)](#audio-bible-listen-in-audible-mw-5r3p30390-mw-5r3p30451)
- [Hebrew texts (mw-5r3p30.1115)](#hebrew-texts-mw-5r3p301115)
- [Sermon archives (mw-qtu3zvz.3, PROVISIONAL, UNVERIFIED on a device)](#sermon-archives-mw-qtu3zvz3-provisional-unverified-on-a-device)
- [Enduring Word (mw-1l901so.1, PROVISIONAL, the Governor to confirm)](#enduring-word-mw-1l901so1-provisional-the-governor-to-confirm)

<!-- /toc -->

## The two that ship

Accordance is built but **not listed** (mw-5r3p30.738: the Governor had not tested it, so a reader is not offered it). `src/resources/accordance.ts` and its store ids in `appStore.ts` stay, and `tests/unit/resources.test.ts` keeps a test that it still builds its link. To list it again, add `import { accordance } from './accordance';` to `src/resources/index.ts` and put `accordance` after `logos` in `RESOURCES`, then `npm run grind:build`; its switch, its Study row and the tutor's knowledge of it return with that one line. A saved `resource.accordance` choice on a phone is ignored while it is unlisted. Asked about it, the tutor says Lampas does not link to it today and points to Settings > More > Ask for more. A spec that needs an app link with no https fallback lists `tests/support/sample-app.ts`'s made-up app.

| id | Switch | Adds to the Study row | Source of the URL form |
| --- | --- | --- | --- |
| `strongs` | Strong's | the word's number, such as `G4903`, a link to `https://www.stepbible.org/?q=version=LSB|strong=G0…` (the version, his LSB, is named because STEP otherwise searches the visitor's saved primary version; STEP lists a number's verses in any version, but a bare Hebrew number lists none, so `stepNumber` adds the letter: mw-5r3p30.891, mw-5r3p30.1156; STEP keeps its dark theme only in the visitor's browser storage, there is no URL setting for it) | STEPBible's own search address; STEPBible is the lexicon source Lampas already credits (ATTRIBUTION.md) and its data are CC BY 4.0 |
| `logos` | Logos | `Open in Logos: <lexicon>` per ticked lexicon: `logosres:<Resource ID>;<key>` (the key each lexicon takes: "Logos: the key each lexicon is filed under" below); and `Bible Word Study in Logos`: `logos4:Guide;t=Bible%20Word%20Study;lemma=lbs%2Fel%2F<lemma>` | `logosres:` form: Logos forum post pairing `logosres:becnt65ac;ref=Bible.Ac6.3;off=114` with `https://ref.ly/logosres/becnt65ac?ref=Bible.Ac6.3&off=114` (the `Bible.Ac6.3` reference form is from it); `logos4:` is Logos' older scheme, which its release notes say still works. `hw=` is **UNVERIFIED** (below); the Guide's `lbs%2Fel%2F<lemma>` form is Logos' own, see "Bible Word Study's lemma" below |

STEPBible was chosen over Blue Letter Bible because Lampas already takes its lexicon from STEPBible, so the number and the
entry agree. The number is written with four digits (`G25` becomes `G0025`), as STEPBible writes it. With Strong's on, the word sheet's plain
`Strong's` fact is hidden so the number shows once, as the link.

STEP keys a word by TBESG's extended Strong's number, so the bare number is not always enough: `G2424` (Jesus) lists 0 verses on STEP,
`G2424G` lists 886. `src/resources/stepExtended.ts` holds `STEP_LETTER` (105 numbers that need a letter) and `STEP_NO_VERSES` (53 numbers
STEP lists no verses for under any letter; these link to Blue Letter Bible's lexicon entry, `blueletterbible.org/lexicon/g1228/kjv/tr/0-1/`; G6029, G6856 and G6897,
TBESG-only numbers past Strong's list, get no link). Both were found by asking STEP once per number; `npm run check:step` (not in the gate,
it uses the network) repeats the ask for G1722, G3361, G2424 and the 20 most frequent lemmas of Romans 8, `-- G25 G2962` for numbers you name,
`-- --all` for every number the text uses (about 2 minutes). STEP's REST search answers a browser User-Agent only. Run it after `data:build`
brings in a new number.

(Unlisted) Accordance asks for a text field in Settings: the module as Accordance names it (`BDAG`; empty means BDAG). The lemma is
percent-encoded UTF-8, in NFC.

## Logos: his lexicons, the scheme and the fallback

Since mw-rfjjzd.5 Settings lists no lexicon: the row of Study resources directly under the Logos switch (mw-rfjjzd.23: drawn only while Logos is On, with Bible in Logos after it; mw-5r3p30.837 had made it the first row, mw-5r3p30.752 had put it on the Settings home) says `Your Logos library · N books on` and opens `#/library` (`LibraryControl`, `src/settings/controls/resources.tsx`), and the lexicons are chosen on Library > Lexicons (BDAG On
until he changes it; the shelf's rows, `src/data/repositories/library.ts`; `resourceOption.logos` is the old key it took). The list is data: `LEXICONS` in `src/resources/logos.ts`, a view over the catalogue's lexicons (see 'The catalogue' below), in the order Logos' Bible Word Study
shows them; adding a lexicon is one entry in `data/logos/catalogue-rules.json` and `npm run logos:catalogue`. Each ticked one gives `Open in Logos: <name>` on the word sheet, and one
`Bible Word Study in Logos` link (for the lemma alone, no verse) always comes with Logos.

**An English word's dictionary (mw-5r3p30.707).** A tap on an English word is looked up in his English dictionary, Webster's 1828 (*An American Dictionary of the English Language*, Noah Webster; the Book Info in Logos prints `LLS:AMDICTENLANG`),
so a reader at Just English, who has no Greek word sheet, is still helped with the word. `ENGLISH_DICTIONARY` in `src/resources/logos.ts` is the one constant (no setting yet: a choice comes when a second dictionary is known to open); `englishDictionaryLink(word)`
builds `logosres:AMDICTENLANG;hw=<word>` with the fallback `https://ref.ly/logosres/AMDICTENLANG?hw=<word>` (resourceLink), and `englishHeadwords(text)` is the word as tapped: lowercased, the marks around it dropped, no stemming (Logos finds the nearest headword).
An English chunk is often more than one word (`we love`): the sheet then has a link for each word (`Look it up in Logos: love`), since a tap names the chunk and not the word. At Just English the small sheet (`src/EnglishWordSheet.tsx`, a dialog named `English word`) holds the word, Listen and the link;
with Logos off it says `Turn on Logos to look words up` with `Turn on Logos` (one tap, as the chapter picker's Logos off prompt). At the Greek steps the Greek word sheet of a tapped English word (not of a Greek word) ends with the same row, `Look it up in Logos (English)`, drawn only while Logos is on.
**UNVERIFIED on a device** (his phone is the check): that the Logos app takes `logosres:` with the id `AMDICTENLANG` written without `LLS:` (the form the story gave; the lexicons above keep `LLS:`, the Bibles drop it and lower-case it), that it takes `hw=` for this dictionary, and the ref.ly `?hw=` fallback. If it opens nothing, try `LLS:AMDICTENLANG`, then `amdictenlang`.
The open-source dictionary a reader without Logos could use is held (a separate ticket).

**The scheme first, https only as the fallback.** A link's `href` is the app's own scheme (`logosres:`, `logos4:`); on a phone
with Logos the tap hands it to the app. A phone with no app for the scheme does nothing on its own, so the tap also starts a
timer (`src/resources/openApp.ts`): if the page is still in front 1.5 s later (not hidden, blurred or left), the link's https
`ref.ly` address is opened instead. Each Logos link carries it (`data-fallback`). Accordance has no web page for its lexicons, so
its link has no fallback: the word sheet then opens a small sheet over itself, "<App> isn't on this phone", with `Get <App>` (the
store page of `src/resources/appStore.ts`: the Play Store, or the App Store on an iPhone or iPad) and `Turn off <App>` (the resource goes off in Settings at once). Any new resource of kind
`'app'` gets this sheet for a link with no `fallback`.

**Store ids (mw-5r3p30.108).** `STORE_IDS` in `src/resources/appStore.ts` holds the id an app has in each store, keyed by the name the Study
row gives it; an app with an id opens its own page, an app without one keeps a search for its name. Accordance is Accordance Mobile, by OakTree
Software, free on Google Play as `com.accordancebible.accordance` (`https://play.google.com/store/apps/details?id=com.accordancebible.accordance`;
named on `https://www.accordancebible.com/Accordance-For-Android`) and, on the App Store, "Accordance Bible Software", id `411970514`
(`itms-apps://apps.apple.com/app/id411970514`; confirmed on `https://apps.apple.com/us/app/accordance-bible-software/id411970514`, developer
OakTree Software, 2026-10-09). The earlier note that Accordance might have no Android app was wrong. Logos has no id here yet (it keeps the
search): add one line to `STORE_IDS` when it is confirmed.

**No check at the switch (mw-5r3p30.116, PROVISIONAL, Governor to confirm; it replaces mw-5r3p30.68's check).** A web page cannot list the apps on a
phone (`getInstalledRelatedApps` sees only apps that declare the site), and the only other way, opening the app and seeing whether the page goes away,
opened Logos on an empty Bible Word Study page and flipped a missing Accordance Off with no way to get it. So turning an app On in Settings opens nothing,
checks nothing, and the switch stays On. While it is On, its row (a resource of kind `'app'`) says "Don't have <App>?" with a **Get <App>** link
(`storeUrl(app)` in `src/resources/appStore.ts`: Accordance's own Play page by id on Android, the App Store page on an iPhone, a store search for an app
with no id). An Off row shows nothing more than its name, its one-line help and the switch (mw-5r3p30.106). Strong's (kind `'number'`) has no Get link.
The word sheet's Study row lists only the resources that are On; a Study link whose app does not open still shows the "isn't on this phone" sheet with
Get <App> and Turn off <App> (`armFallback`). `features/app-on-phone.feature` holds the rules; Settings never says "Looking for" or "found".

**The Study row's grid.** The links are equal tiles, two to a row, under the app's name for a resource of kind `'app'`. A link's `label`
is its accessible name ('Open in Logos: BDAG'); its optional `tile` is the short text on the tile ('BDAG', 'Bible Word Study'; a Logos lexicon's
is its `short` in `LEXICONS`). With more than `LEXICON_FOLD` (3) lexicons On the Logos group draws only the pinned ones, Bible Word Study and a door, `All N lexicons ›` (N counts the lexicons with an entry for the word), to `src/library/AllLexiconsSheet.tsx`: a search, every lexicon On as a row that opens the word's entry (pinned first), and Manage (the Lexicons page; `holdWord` brings the word sheet back on Back); `logosStudy` in `src/resources/logos.ts` builds it, and the tutor's word chip names the first pinned lexicon (`pinnedFirst`, `StudyResources.pinnedLexicons` from `getStudyResources`; mw-rfjjzd.8). A tile names its book in words (mw-5r3p30.135): it may take two lines, never one cut short, so no two tiles are alike and no title is shortened to its first word.

**Resource ids.** The `resource` of each lexicon is the **Resource ID** Logos prints on the product's page (the "resourceId" in the page's data; the
Information pane of a resource in Logos shows the same), such as `LLS:46.10.26` for EDNT. The earlier short names (`bdag`, `ednt`, `dblgreek` ...) were guesses
and EDNT's opened nothing (the Governor, 2026-10-08, mw-5r3p30.64). Logos' own Links Guide builds book links on the full Resource ID
(`app.logos.com/books/LLS%3A1.0.710`); here the link is `logosres:LLS:46.10.26;hw=<lemma>` and its https fallback encodes the colon the same way,
`https://ref.ly/logosres/LLS%3A46.10.26?hw=<lemma>`. Found 2026-10-08 on `https://www.logos.com/product/<n>` (a product page is readable with a browser User-Agent; the Logos wiki and forum answer 403):

| lexicon (`id`) | product | Resource ID |
| --- | --- | --- |
| BDAG (`bdag`) | 3878 | `LLS:46.30.18` |
| Louw-Nida (`louwnida`) | 199 | `LLS:46.30.4` |
| Lexham Theological Wordbook (`lexhamtheolwordbk`) | 45638 | `LLS:LXTHEOWRDBK` |
| DBL Greek (`dbl`) | 693 | `LLS:46.30.9` |
| EDNT (`ednt`) | 5791 | `LLS:46.10.26` |
| NASB Dictionaries (`nasbdict`; product "New American Standard Exhaustive Concordance, Updated Edition: Hebrew-Aramaic and Greek Dictionaries") | 25731 | `LLS:46.10.12` |
| LEH LXX (`leh`; "A Greek-English Lexicon of the Septuagint, Revised Edition") | 1797 | `LLS:46.30.22` |
| An Intermediate Greek-English Lexicon (`intermediategel`; "(LSJI)") | 108 | `LLS:46.30.1` |
| Lexham Analytical Lexicon to the Greek New Testament (`lxgrcanlex`; product title confirmed 2026-10-15) | 4580 | `LLS:LXGRCANLEX` |
| New Strong's (`newstrongs`) | 1212 | `LLS:46.10.6` |
| TDNTA (`tdnta`) | 390 | `LLS:46.10.1` |
| Building Your NT Greek Vocabulary (`vocab3`) | 2671 | `LLS:NTGRKVOCAB` |
| Lexham Research Lexicon of the Greek New Testament (`lxgntlex`; product title confirmed 2026-10-15) | 197493 | `LLS:FBGNTLEX` |
| Lexham Research Lexicon of the Septuagint (`lxlxxlex`; product title confirmed 2026-10-15) | 197497 | `LLS:FBLXXLEX` |
| A Greek and English Lexicon to the NT (`gelnt`) | 29722 | `LLS:GRKENGLXCNNTBLMSFIELD` |
| Cremer (`biblicotheolexicon`) | 15703 | `LLS:LEXNTGRKCREMER` |
| Lexham Analytical Lexicon of the Septuagint (`lexhamanalyticallxx`; the Swete edition) | 27295 | `LLS:LXGRKOTANLEX` |
| Abbott-Smith (`manualgreeklex`) | 31160 | `LLS:MNLGRKLXABBOTSMITH` |
| A Pocket Lexicon to the Greek NT (`pocketlex`) | 41596 | `LLS:PCKTLXCNGRKNWTS` |
| A Concise Dictionary ... (`concisedict`; "The New Strong's Concise Dictionary of the Words in the Greek Testament and The Hebrew Bible") | 10514 | `LLS:STRNGDICHEBGRK` |
| Thayer (`gelntthayer`) | 5682 | `LLS:THAYERGELEXNT` |

Each Resource ID above is the `resourceId` printed in its own product page (read 2026-10-15 for 4580, 197493 and 197497, whose names were raw codes on the tile until mw-5r3p30.148; the page's title is the lexicon's `name` here). The three codes `LXGRCANLEX`, `FBGNTLEX` and `FBLXXLEX` are never shown. If any opens the
wrong book, check the Information pane of that book in Logos. The id is confirmed by the product page; that the Logos app takes a full `LLS:` id in a `logosres:` link
(rather than only a short file name) is the Governor's check on his phone, see below.

**The key each lexicon is filed under (mw-5r3p30.131).** A lexicon is opened by the key it indexes, not by the Greek lemma for all. `LEXICONS` in `logos.ts` gives each a `key`
(default `lemma`); a tile is left out when Lampas has no such key for the word, never a guess. Sources: Logos' Personal Book Builder tutorial (https://www.logos.com/media/pbb/tutorial.html,
read 2026-10-09) names the reference data types `Bible`, `Topic` and `GreekStrongs` (`GreekStrongs:g3056`); the Logos Community wiki "Hyperlinks" and "About Personal Books" pages (403 to a
script; read through a search engine's excerpts, 2026-10-09) give `logosref:GreekStrongs.104` for a Greek Strong's number, `logosref:Hebrew.<lemma>` for a Hebrew headword, `[[Lemma:lbs/el/δοῦλος]]`
and the resource forms `https://ref.ly/logosres/dblgreek?hw=ἄνθρωπος` (headword) and `https://ref.ly/logosres/dblgreek?ref=DBLGreek.DBLG+476` (a resource's own index data type).

| key | `logos.ts` builds | lexicons | source of the key |
| --- | --- | --- | --- |
| Greek lemma | `logosres:<id>;hw=<lemma>` (https `ref.ly/logosres/<id>?hw=<lemma>`) | BDAG, Louw-Nida, DBL Greek, EDNT, Lexham Analytical Lexicon of the GNT, TDNTA, Vocab 3, Lexham Research Lexicon of the GNT and of the LXX, Cremer, Lexham LXX, Abbott-Smith, Pocket Lexicon, Thayer | the `hw=` headword form of the DBL Greek example above; each is a Greek-headword lexicon by its product page. **`hw=` itself and TDNTA, Louw-Nida (also keyed by Domain number) and Vocab 3 are UNVERIFIED on a device** |
| Greek lemma, common words only (`commonLemma`, mw-5r3p30.134) | `logosres:<id>;hw=<lemma>` as above, and **no tile when the lemma opens with a capital** (a proper name: Ἀβραάμ, Μελχισεδέκ, Παῦλος) | LEH LXX, Intermediate (LSJI), Greek-English NT (Bloomfield) | The Governor (2026-10-09, mw-5r3p30.134): these three opened a stale page, "Navigation failed", for Μελχισεδέκ (Hebrews 7:1, G3198). Cause: they have no entry for a biblical name, so the lookup finds nothing. Evidence, read 2026-10-09: **Bloomfield** (Internet Archive full text `greekenglishlexi00bloo`, the preface): "excluding all proper names"; its headwords are the usual accented lemmas (Ἱερεύς). **LEH**: a published review of the Lust-Eynikel-Hauspie revised edition (jbtc.org/v03/Lust-etal1998rev.html, as quoted by a search engine) says proper nouns are not included, except transliterated Hebrew common nouns. **Intermediate** (Internet Archive `intermediategree00lidd`, the OCR text): a Liddell-Scott abridgement of classical Greek; it has Ἀθῆναι, Ἀθήνη and Ἰουδαῖος, and no Μελχισεδέκ or Ἀβραάμ; its headwords are the usual lemmas (λόγος, ὁ) with the accents and breathings of the printed book. A common word keeps `hw=<lemma>` as before. A proper name is told by its capital initial, so a classical name the Intermediate does have (Κόρινθος, Αἴγυπτος) and a gentilic LEH may have (Ἰουδαῖος) also lose the tile: only a missing tile, never a wrong one. **UNVERIFIED on a device**: that `hw=` opens these three at a common word (λόγος) and that each lacks the name in Logos' own copy (the printed prefaces and the OCR are the evidence, not the Logos edition); that Logos' headwords carry the same accents as the printed book. LXGRCANLEX files the name as Μελχισεδέκ and opened it right (the Governor's list), so Logos matches a headword loosely on accent; the same is assumed here and not shown |
| Strong's number | `logosres:<id>;ref=GreekStrongs.11` or `ref=HebrewStrongs.539` (https `?ref=…`): the letter of the word's number picks Greek or Hebrew, the digits lose their padding | NASB Dictionaries, New Strong's, Concise Dictionary | the data type names `GreekStrongs` (PBB tutorial, wiki) and `HebrewStrongs`, in the `?ref=<DataType>.<key>` form of the DBL example. Greek and Hebrew numbers overlap (a bare `11` or `539` lands in the wrong language: NASB opened Hebrew 539 אָמַן for Ἀβραάμ), so the data type is always named. These three are filed by Strong's number per their product pages (the Concise Dictionary's title names both testaments). **The `logosres:` + `ref=GreekStrongs.n` pairing and `HebrewStrongs` are UNVERIFIED on a device**; no word has no number, and with no readable number there is no tile |
| English topic | `logosres:LLS:LXTHEOWRDBK;hw=<Topic>`, the topic capitalised (https `?hw=<Topic>`) | Lexham Theological Wordbook | it is headed by English topics (Condemnation), not Greek words, so the Greek lemma finds nothing (the Governor's screenshot, 2026-10-09: "Navigation failed" at Hebrew עָנָן). Lampas has no topic list: the word sheet offers the lexicon's gloss (`src/resources/topic.ts`) when it is a plain noun-like phrase (`condemnation`, not `to preach` or `implanted/ingrafted`), and without a topic there is no tile. **UNVERIFIED on a device**: that the wordbook takes `hw=` at all, and that a gloss is its topic (`condemnation` for κατάκριμα should land on Condemnation; a gloss that is not a topic will not). The tutor's chips (`wordChips`) carry no topic, so Lexham gives none there |

A Hebrew word is shown since mw-5vvlay.2: its links are in 'A Hebrew word in Logos' below.

**Not verified on a device (no phone with Logos or Accordance was available).** Unverified: that `logosres:<Resource ID>;hw=<lemma>`
opens that lexicon at the headword (the `hw` part, and the other keys in the table above), that `logos4:Guide;t=Bible%20Word%20Study;lemma=lbs%2Fel%2F...` opens the Bible
Word Study guide, that the Logos Android app claims `logosres:` and `logos4:` at all, and that the
Accordance `accord://search/<module>?<lemma>` form finds a word in a lexicon module. The https fallback is kept for all of them. If a link does not open the
entry, the fix is in that resource's file.

## A Hebrew word in Logos (mw-5vvlay.2, PROVISIONAL, UNVERIFIED on a device)

The word sheet of a Hebrew word (docs/layout/word-sheet.md) has the Study row of a Greek word, built from the same code (`studyGroups` in `src/WordSheet.tsx`, `logosStudy` in `src/resources/logos.ts`); the word's language is told by `wordLanguage` (an `H` number, else Hebrew letters in the lemma).

| link | form | source |
| --- | --- | --- |
| Strong's number (the Strong's resource) | `https://www.stepbible.org/?q=version=LSB|strong=H7225G` (`strongsUrl`: STEPBible takes `H` numbers padded to four digits as it takes `G` ones, and finds a Hebrew number by TBESH's extended letter, `STEP_LETTER`: bare H7225 lists 0 verses, H7225G lists 39; `npm run check:step -- --hebrew` asks STEP for every one) | STEPBible's search by Strong's number |
| Strong's Hebrew in Logos: New Strong's (`newstrongs`), NASB Dictionaries (`nasbdict`), the Concise Dictionary (`concisedict`) | `logosres:LLS:46.10.6;ref=HebrewStrongs.7225` (https `?ref=HebrewStrongs.7225`): the three dictionaries of both testaments, filed by Strong's number, are offered for an H word as for a G one (`key: 'strongs'`); the data type `HebrewStrongs` is the one already used for Hebrew numbers (above) | their products' pages name both testaments; **UNVERIFIED on a device** |
| Bible Word Study | `logos4:Guide;t=Bible%20Word%20Study;lemma=lbs%2Fhe%2F<consonants>`: the lemma with its vowel points and accents taken off (`consonants()`), the slashes escaped, no `ref=` | the language-tagged lemma `lbs/he/חסד` of the pull request https://github.com/robrawks/LogosBibleSoftwareMCP/pull/8 ("Word study lemmas are language-tagged (`lbs/el/λόγος`, `lbs/he/חסד`, `lbs/en/love`) ... Verified for all three", on Windows Verbum, read 2026-10-26). Its Hebrew example is the consonants alone, so the points are taken off; **UNVERIFIED on a device**, and that Logos opens the Hebrew guide at a pointed form is not known either way |
| His Hebrew lexicons (lang `he`) | `logosres:<id>;hw=<consonants>` for BDB, Abridged BDB, Gesenius, TLOT, the Lexham Research Lexicon of the OT and the Lexham Analytical Lexicon of the OT; `logosres:<id>;ref=HebrewStrongs.<n>` for DBL Hebrew and TWOT (key `strongs`: their ReferenceSupersets name `strongs+h`) | the `hw=` headword form of the Greek lexicons above, with the consonants alone as the one documented Hebrew spelling; **`hw=` at a Hebrew headword is UNVERIFIED on a device** (BDB's own reference type is `bdb`, by page, and Gesenius' `geslex`: neither is a key Lampas has) |

**Which Hebrew lexicon is filed under which key (mw-5r3p30.1113, read from the library export of 2026-10-08, ReferenceSupersets column).** Filed by Strong's number: DBL Hebrew (`strongs+h.1-8673`, also `twot`, `dbl+h`, `gk+h`) and TWOT (`strongs+h.1-8673`, `twot.1-3067`), and by their product pages the three dictionaries. Named by a page reference Lampas does not have: BDB and the Abridged BDB (`bdb`), Gesenius (`geslex`). Naming **no reference type at all**: TLOT, the Lexham Research Lexicon of the Hebrew Bible and the Lexham Analytical Lexicon of the Hebrew Bible, so a headword (`hw=<consonants>`) is the only way in and **whether Logos finds a word under it is UNVERIFIED** (ref.ly sends a link to a Logos sign-in, so it cannot be tried from a build host). The Governor (2026-11-06, Psalm 23:1, H4210 מִזְמוֹר): TLOT opened its page 522, the article on the divine name, with "Navigation failed". The link was already the consonants (`hw=%D7%9E%D7%96%D7%9E%D7%95%D7%A8`), not the pointed headword. TLOT is a theological lexicon of roots and a derived noun such as מִזְמוֹר is treated under its root (זמר), which is the likely cause; it is not shown, and Lampas holds no list of TLOT's headwords or a word's root, so the tile is left as it is rather than guessed at or hidden for every word. `tests/unit/logos-hebrew-keys.test.ts` pins each lexicon's key for מִזְמוֹר, אֱלֹהִים and דָּבָר and names the basis of each (a new Hebrew lexicon is added there knowingly). To go further, the Governor taps TLOT at a word whose article is its own (אֱלֹהִים) and says whether it opens; if it does, a root for each Hebrew word (not in Lampas's data) is what the tile for a derived word needs.

A lexicon is offered to a word of its own language only (`opensFor`): a Hebrew lexicon never for a Greek word (it has no Greek headword), a Greek one never for a Hebrew word, except the three Strong's dictionaries. The Lexham Theological Wordbook (filed by English topic, `lang` grc) is not offered for a Hebrew word.

**His Hebrew lexicons, found in his library export of 2026-10-08** (type `text.monograph.lexicon`; Resource ID as the export has it): Enhanced Brown-Driver-Briggs (`bdb`, `LLS:46.30.16`, pinned), DBL Hebrew (`dblhebrew`, `LLS:46.30.10`), TWOT (`twot`, `LLS:46.50.3`), Gesenius (`gesenius`, `LLS:46.30.24`),
the Abridged BDB (`abridgedbdb`, `LLS:46.30.7`), the Theological Lexicon of the Old Testament (`tlot`, `LLS:TLOT`), the Lexham Research Lexicon of the Hebrew Bible (`lxhotlex`, `LLS:FBHOTLEX`) and the Lexham Analytical Lexicon of the Hebrew Bible
(`lexhamanalyticalhebrew`, `LLS:LXHEBANLEX`). Looked for and not in the export: HALOT (Koehler-Baumgartner), Holladay's Concise Hebrew and Aramaic Lexicon, NIDOTTE. Left out, being Aramaic and not Hebrew lexicons: DBL Aramaic (`LLS:46.30.8`), the Lexham Research Lexicon of the Aramaic Portions of the Hebrew Bible
(`LLS:FBARCLEX`) and the Targum Lexicon (`LLS:46.30.28`). A phone that imported his list has them On after the update (the catalogue's version changed, so `afterCatalogueUpdate` re-matches the list; `tests/unit/late-catalogue-entries.test.ts` holds that for every kind, and that his own Off or Unpin of a late entry is never undone); one that did not has only what it ticked (BDAG), and ticks the Hebrew ones in Library > Lexicons, or imports the list there (a list kept on the phone is what says he owns a book: the Library card reads 'Imported <date> from a list of N books' when one is).

## Grammar books in Logos: Read more on an idea sheet (mw-5r3p30.381, PROVISIONAL, Governor to confirm)

With Logos on, Library > Grammars (Tools > Your Logos library, mw-5r3p30.754; since mw-rfjjzd.5 Settings has no Grammar books list) shows a control for each book of `GRAMMAR_BOOKS` in
`src/resources/grammarBooks.ts`, Black ticked until he changes it (the ticked ids are a JSON array in the settings store's `grammarBooks`,
`src/data/repositories/resources.ts` getGrammarBooks / setGrammarBooks; not in the settings registry, like the lexicons). An idea sheet
(`src/IdeaSheet.tsx` ReadMore) whose idea a ticked book teaches shows **Read more**, after the tables: one line a book (its `short` name over one
link per section that teaches the idea, such as `Lesson 4: Nouns of the Second Declension`), at most three books in view and the rest under
`More books (N)`; since mw-rfjjzd.16 the Pinned books come first, then the On ones (`shelvedBooks` reads the shelf's grammar rows, `readMoreFor`'s `pinned`), and a grammar the catalogue gives no sections table is no book. Logos off, no ticked book, or no section for the idea: no Read more. A book is a reference inside the learning, never a grammar
approach: the sheet is the same whichever approach's lesson opened it (the Lampas ladder, or the record of BMA Tutor's order, tests/support/fixture-path.ts).

Since mw-5r3p30.890 the catalogue also holds his Hebrew grammars (`lang` `he`: Step by Step and its Keys, Biblical Hebrew for Beginners, Davidson, the T&T Clark Primer, BHRG, GKC, Hebrew Syntax); only Step by Step has a table, so Read more on a Hebrew idea draws it (a Hebrew idea has no Greek section and a Greek idea no Hebrew one), and a Pinned Hebrew grammar with no table changes nothing. The answer schema's `work` enum names them too (tests/unit/works.test.ts holds it to the catalogue), and the tutor's digest lists the Hebrew grammars at a place in the Old Testament and the Greek ones elsewhere (`grammarFits` in `src/resources/tutorLinks.ts`).

A link is `logosres:<Resource ID>;ref=<reference>`, its https fallback `https://ref.ly/logosres/<Resource ID, colon encoded>?ref=<reference>` with the `_` of the reference written `+`, armed by `openApp.ts` as the lexicon links are.

| book (`id`) | Resource ID | reference | source of the sections |
| --- | --- | --- | --- |
| Learn to Read New Testament Greek, David Alan Black (`black`) | `LLS:LRNTOREADNTGRK` (his library list, vault `plans/lampas-logos-library-2026-10-08.csv`, and the product page https://www.logos.com/product/5196, `resourceId`, read 2026-10-17) | `Page.p_<page>`, the printed page a section starts on (`Page.p_26` in the scheme, `Page.p+26` in the https address) | the table of contents of the third edition (B&H, 2009, 258 pages) as Google Books lists it with pages (https://books.google.com/books/about/Learn_to_Read_New_Testament_Greek.html?id=41j7siCRS0QC, read 2026-10-17). Google prints the titles without commas; the lesson numbers are the order of the pages (Lessons 1-6 match the 1994 course list at https://saybro.com/aoal/Greek/ntgreekb/contents.html). Google lists twenty lessons to page 142 and then the appendix The Greek Accents (p. 216): the lessons between (pages 142-216) are not mapped |
| Biblical Hebrew Step by Step, Volume 1, Menahem Mansoor (`step-by-step`, Hebrew; PROVISIONAL, Governor to confirm) | `LLS:BIBHEBSBS` (his library list; Volume 2 `LLS:BIBHEBSBS2` and the two Keys `LLS:KYBIBHEBSBS1`, `LLS:KYBIBHEBSBS2` are in the catalogue with no table) | `Page.p_<page>`, as Black's | Google Books' contents of the Baker second edition (https://books.google.com/books/about/Biblical_Hebrew_Step_by_Step.html?id=-qeAAAAAIAAJ, read 2026-10-31) lists only 'The Hebrew Alphabet', page 14; **no other lesson is mapped yet** (no contents with pages could be fetched), so only the alphabet and final-forms ideas open a lesson. The page is UNVERIFIED in the Logos edition. |

**The page form (mw-5r3p30.618).** The Governor (2026-10-18): a tap on Black's Lesson 4 opened Logos at his open tab (Ps 19:13), not at the book. The resource ID was right; the reference was not. The first form, `logosres:LLS:LRNTOREADNTGRK;ref=Page.p+26`, used the `+` that means a space only in a web query string; in the `logosres:` scheme a space in a reference is written `_`, so the app read a plus it did not know and stayed where it was. The form now is `logosres:LLS:LRNTOREADNTGRK;ref=Page.p_26`; the https fallback keeps `?ref=Page.p+26`. Evidence, read 2026-10-18:

- ref.ly itself (curl): `https://ref.ly/logosres/LLS%3ALRNTOREADNTGRK?ref=Page.p+26` answers 301 to `https://app.logos.com/refly?uri=logosres%3ALLS%3ALRNTOREADNTGRK%3Bref%3DPage.p_26`; `?ref=Page.p26` is passed through unchanged, and `?ref=Page.p_26` is sent on as `Page.p%245F26` (a `_` typed in the query is escaped, so the https address must keep `+`). The resource ID reaches the book: the page for it is titled "Learn to Read New Testament Greek - Logos Bible Study".
- Logos Community forum, through a search engine's excerpts (the pages answer 403 to a script): the scheme form `logosres:jbl103;ref=Page.p_256` and `logosres:mtpserms17;ref=Page.pp_678-679;off=3177` (a range; `Page.p_` is Logos' own page milestone, `pp_` for several pages), and the web form `https://ref.ly/logosres/meetthepuritans?ref=Page.p+249`, which a commenter said worked. Logos' advice there: copy the location from the resource panel menu (Copy location as: URL) and adjust the `ref=`.

**UNVERIFIED on a device:** that `ref=Page.p_26` opens the Logos edition at printed page 26 in the Android app (the sources show the form, none tests it on this book; the cause above is inferred from ref.ly's own rewrite and the forum forms, not seen in the app); that the page numbers are the Logos edition's print pages (it is the 2009 print edition, but its Page milestones were not read); and that the Android app claims `logosres:` at all for a book (a lexicon `hw=` link does open there, the Governor's list). If this form still opens his tab, the fix is to make the tap use the ref.ly https link, which lands at the book (the 301 above). The library list gives the book its own reference type `ltrntg.1-187`, whose numbers are not known here, so it is not used. Which ideas each lesson teaches is read from the lesson's title, not from the book's pages (Lesson 1 maps the alphabet, the pairs of vowels and the breathings; Lesson 4 the noun, its cases, the masculine and neuter, number, stem and ending and the article). If a link opens the wrong place, the fix is that book's entry.

The other `ref=` links Lampas builds (swept in mw-5r3p30.618) name no space, so they are not this fault: the Bible links (`Bible.Ro8.31`, `src/resources/logosBible.ts`, `src/data/otBooks.ts`) and the Strong's links (`GreekStrongs.11`, `src/resources/logos.ts`) are a data type, a dot and a key. Their forms stay UNVERIFIED on a device as written elsewhere in this file.

**Adding a book** is one `ids` entry of the catalogue rules (`data/logos/catalogue-rules.json`, then `npm run logos:catalogue`; `GRAMMAR_BOOKS` is a view over the grammars that have a `sections` table) and nothing else: an `id` (kept in the store, never changed), `short`, `name`, the `resource` Logos lists, the `source`, and its `sections` `{title, ref, ideas}` (ladder ids; `tests/unit/grammar-books.test.ts` fails on an id the ladder lacks). For BDF, say:

```json
{"resource": "LLS:BDF", "kind": "grammar", "id": "bdf", "short": "BDF", "title": "A Greek Grammar of the New Testament (BDF)", "source": "…",
 "sections": [{"title": "§ 5. The aorist", "ref": "Page.p_5", "ideas": ["tense-aorist"]}]}
```

Add its row to the table above with its source.

## An Old Testament verse's actions and resources in this epic (mw-uqlxea.3)

The Verse view of an Old Testament verse (an 'hbo' chapter, read in English) has Listen, Read it aloud, Ask the tutor, Copy, Share and Memorize, and its Logos doors: **In Logos** is `verseLink` (`logosBible.ts`: his Bible, the book's Logos abbreviation and the verse appended, `Bible.Jon1.10`), and **In another book…** lists his Bibles, his commentaries whose catalogue `covers` name the book's code (`OT_KINDS` in `src/library/inLogos.ts`; a commentary covering 'jon' opens on Jonah 1:10 and one covering 'rom' does not) and his interlinears that cover it. The catalogue as built holds no commentary of an Old Testament book, so today only the Bible shows; the Hebrew epic adds the Hebrew lexicons. **Quiz me and Diagram are not offered**: they work on the Greek of the verse (the quiz asks about it, the diagram draws its words; docs/hebrew.md says what a Hebrew quiz would need), chosen by `actionsFor(ai, lang)` in `src/verse/action.ts`. Ask the tutor sends the Hebrew words with the English.

## The Septuagint in Logos (mw-u2w5klk.266)

The fourth part of the Bible in Logos is the **Septuagint** (`LogosPart` `septuagint`; the row `logosBibleSeptuagint`, shown under the Logos switch while Logos is On whatever Old Testament in Greek (Septuagint) says, so he can choose before turning it on).
No book of Lampas is of this part (`partOf` never gives it); it is the Bible a chapter of the Septuagint that Lampas has not shipped opens in. Its picker (`biblesFor('septuagint')`) lists the four Septuagints of his library that the catalogue rules name by id with
`"parts":["septuagint"]`: Swete's Greek (`LLS:OTGRKSWETETXT`, short name `LXX Swete`, first and the start), the Lexham Greek-English Interlinear Septuagint: Swete (`LLS:OTGRKSWETEINTTXT`), the Lexham English Septuagint (`LLS:LELXX`) and Brenton (`LLS:BRENTONLXXEN`);
a typed Resource ID is kept as typed. They are Bibles of the catalogue (kind `bible`), so Library > Bibles lists them and `PartChoice` offers 'Septuagint'.

While the Septuagint setting is On, an Old Testament chapter that `loadChapter` reads as the Hebrew because the Septuagint lacks it says so (`useNotReadyName`, mw-u2w5klk.298): by chapter ('The Septuagint of Genesis 7 is not ready yet; this is the Hebrew.')
where the book is in the index, by book ('The Septuagint of Isaiah is not ready yet; this is the Hebrew.') where it is not (`notReadyName` in `src/data/lxxChapter.ts`); and under it a 44 px door (`src/reader/SeptuagintDoor.tsx`) **Read it in Logos: LXX Swete**
(the short name of the Septuagint he chose): `septuagintLink(book, chapter, resourceId)` in `logosBible.ts`, `logosres:LLS:OTGRKSWETETXT;ref=Bible.Ge7` with the ref.ly fallback armed by `armFallback` (`data-fallback`), the Resource ID raw as a commentary's door has it.
The reference is Lampas's own numbering: Logos maps a Bible reference into a Septuagint resource by its own tables, UNVERIFIED on a device until the Governor taps the door. With Logos not linked the line stands and the door says `Link Logos in Settings`, as the Apocrypha's card does.

## Old Testament chapters in Logos (mw-5r3p30.71)

Lampas holds no Old Testament text, so the Reader's chapter picker (`src/ChapterPicker.tsx`) lists the 39 Old Testament books in canon order before
Matthew, each marked `Opens in Logos ↗` (`OT_BOOKS`, `src/data/otBooks.ts`: our three-letter code, the name, the book's Logos abbreviation and its chapter count). Picking
a book shows its chapters; a tap on one opens that chapter in the Reader (mw-5r3p30.496 once drew a panel under the grid, then mw-uqlxea.2 a group at the chapter's foot; since mw-5r3p30.1008 neither: the Verse view a verse, a passage or the chapter opens has **In Logos** in its Tools line and **Listen in Audible** under Listen, each only while its setting is on, with the line `In Audible: Chapters > Judges 3` and the credit, so a Word of Promise chapter of the Old Testament is a tap away). In Logos opens that chapter's verse in his Logos library, in the **Bible in Logos** of the Old Testament (Settings > Bible in Logos has a picker for each part of the canon, mw-5r3p30.841: `getLogosBibles` in `src/data/repositories/settings.ts` gives `{nt, ot, apocrypha, septuagint}`,
kept as the setting `logosBible` (the New Testament's, the one it always was) and the rows `logosBibleOt`, `logosBibleApocrypha` and `logosBibleSeptuagint` (rows of Settings, not settings the tutor reads); the Old Testament follows the New Testament's until picked, and the Apocrypha starts in his NRSV (`DEFAULT_APOCRYPHA_BIBLE`, `LLS:1.0.50`, PROVISIONAL, mw-5r3p30.889);
each Bible of the catalogue knows the `parts` it holds (nt, ot, apocrypha, septuagint: `partsOfSupersets` reads the library export's ReferenceSupersets, and a Bible named by id says it in `data/logos/catalogue-rules.json`, since a range across the Apocrypha reads the same with it and without), each part's picker lists only Bibles that hold it (`biblesFor(part)`), `getLogosBibles` reads a saved Apocrypha Bible without one as the NRSV and a store without a Septuagint as Swete's Greek (`DEFAULT_SEPTUAGINT_BIBLE`, `LLS:OTGRKSWETETXT`, PROVISIONAL, mw-u2w5klk.266), and `moveApocryphaBible` writes that move down once, with a line under the row (`logosBibleApocryphaMoved`); a typed Resource ID is kept as typed. The Lexham Hebrew Bible (`LLS:LHB`, a Hebrew text of the catalogue since mw-5r3p30.1134; `biblesFor` and `bibleHolds` read the Hebrew texts too) is in the Old Testament list; UNVERIFIED on a device that Logos opens it at an `Bible.<book><chapter>` reference;
`partOf(code)` and `bibleFor(code, bibles)` in `logosBible.ts` choose the part's Bible for a book, and every caller that builds a verse or chapter link goes through them; the Apocrypha's ten books are `src/data/apocrypha.ts` and a reference to one (`Sir 1:1`, `Wisdom of Solomon 3:1`, `1 Macc. 2:3`) is read by `parseCanonReference` as `testament: 'ap'` (mw-5r3p30.1034), so the tutor's answer links it and its card and chip open `logosres:<his Apocrypha Bible>;ref=Bible.Sir1.1`; Lampas holds no text of it, so the card says `Not in Lampas yet` and never has Open, and with Logos off says where to link Logos; a name that is also an English word (Sir, Bar, Wisdom) is a book only with a verse; Share's lists, saved verse lists and the chapter picker do not read the Apocrypha (`parseHeldReference`);
choosing a Bible on Library > Bibles asks which part (the New Testament, the Old Testament, the Apocrypha, the Septuagint, or all three of the canon's: `setBibleFor('all')` leaves the Septuagint's alone, and an import sets the three, never the fourth) and writes only that, through `setLogosBibleFor`, and the page marks each Bible with the parts the three keys name (mw-5r3p30.1135); the start is `LLS:LGCYSTNDRDBBLSB`, the Legacy Standard Bible; a short list of common Bibles, `COMMON_BIBLES` in `src/resources/logosBible.ts`,
or a typed Resource ID of the form `LLS:...`). The link is built by `chapterLink(book, chapter, resourceId)` in the same two forms as the lexicon links:

| | form | example (Genesis 1, the default) |
| --- | --- | --- |
| scheme, first | `logosres:<bible>;ref=Bible.<book><chapter>` | `logosres:lgcystndrdbblsb;ref=Bible.Ge1` |
| https, fallback | `https://ref.ly/logosres/<bible>?ref=Bible.<book><chapter>` | `https://ref.ly/logosres/lgcystndrdbblsb?ref=Bible.Ge1` |

`<bible>` is the Resource ID without `LLS:`, in lower case (the form the story gave: `lgcystndrdbblsb`). The scheme is the link's `href`; `openApp.ts armFallback` opens the
https address only when the page is still in front 1.5 s after the tap. Picking an Old Testament chapter opens no Lampas chapter and changes neither the address nor the
open chapter. With Logos off in Settings > Study resources the books still show; picking one says "Logos is off" and `Turn on Logos` switches it on in one tap (no app check, as
the link's own fallback covers a phone with no Logos). With Logos off and the Audio Bible on the grid shows and the panel has the Audible row only, under the same prompt; with both off the prompt adds one line naming Audio Bible in Settings and no grid is shown.

**Book abbreviations** (the `ref=Bible.<book><chapter>` part; `Bible.Ac6.3` is the form in the Logos forum post above). Each abbreviation is one on Logos' own list of Bible book
abbreviations (https://www.logos.com/bible-book-abbreviations, read 2026-10-08, which lists the spellings Logos accepts for each book), taking the two- or three-letter form where the list has one (also the form of the Logos COM API list,
https://community.logos.com/kb/articles/846, which answers 403 to a script): Ge, Ex, Le, Nu, De, Jos, Jdg, Ru, 1Sa, 2Sa, 1Ki, 2Ki, 1Ch, 2Ch, Ezr, Ne, Es, Job, Ps, Pr, Ec, So, Isa, Jer, La, Eze, Da, Ho, Joel, Am, Ob, Jon, Mic, Na, Hab, Zep, Hag, Zec, Mal.
`tests/unit/logos-bible.test.ts` holds the table and checks Genesis 1, Psalms 23 and Malachi 4. Joel is written `Joel`, as Logos lists it first (`Jl` is the other form); Judges is `Jdg`
(`Jud` is Jude).

**Not verified on a device.** Unverified: that the Logos app opens a Bible at a chapter from `logosres:<bible>;ref=Bible.Ge1` (the form is the story's, and the forum post's
`logosres:becnt65ac;ref=Bible.Ac6.3` has the same shape), that a Resource ID with digits such as `LLS:1.0.710` (ESV) becomes `1.0.710` in the scheme and not a short name such as
`esv` (the Resource IDs of the short list were read from the library listing, vault `plans/lampas-logos-library-2026-10-08.csv`; the LSB id is the Governor's own), and that every
abbreviation above is read by the Logos app's link handler as it is by its list. If a Bible does not open, its entry in `COMMON_BIBLES`, or the typed ID, is the thing to change.

## Devotionals: a Logos devotional at a date (mw-1fwagb.2, PROVISIONAL, Governor to confirm)

The Governor: "The Daily Devotional would open up to that logos resource for the current day". `devotionalLink(resourceId, date)` in `src/resources/logosDevotional.ts`
builds the link in the same two forms as the lexicon links, the Resource ID raw in the scheme and URI-encoded in the https path (no UI uses it yet):

| | form | example (`iv-tdg`, Oct 19) |
| --- | --- | --- |
| scheme, first | `logosres:<id>;ref=DayOfYear.<Mon>_<D>` | `logosres:iv-tdg;ref=DayOfYear.Oct_19` |
| https, fallback | `https://ref.ly/logosres/<id>?ref=DayOfYear.<Mon>+<D>` | `https://ref.ly/logosres/iv-tdg?ref=DayOfYear.Oct+19` |

`<Mon>` is the three-letter English month (Jan ... Dec) and `<D>` the day with no leading zero, both of the local date: Logos has no "today" keyword for a devotional, so Lampas
computes the date. The space of Logos' `DayOfYear.Nov 3` is `_` in the scheme and `+` in the https address, as for the page form above. Which devotional he owns is still being asked, so the id is a parameter.

**Not verified on a device.** Unverified: that the Logos app opens a calendar devotional at a day from `logosres:<id>;ref=DayOfYear.Oct_19` (the data type `DayOfYear` and the
`https://ref.ly/logosres/iv-tdg?ref=DayOfYear.Nov+3` form are the Mayor's, from mw-6ww.126), and that the https fallback is turned into the scheme form as the page link's is. This stays UNVERIFIED until the Governor taps one on his phone.

## Bible Word Study's lemma

Logos names a Greek lemma `lbs/el/<lemma>` (Hebrew `lbs/he/…`, English `lbs/en/…`), and in a link its slashes must be escaped as `%2F`
(a literal slash is silently rejected). With a bare `lemma=Ἰησοῦς` the Logos app opened Bible Word Study with a search `lemma.ιησουσ`
and empty Definition, Hebrew words and Greek words (the Governor's phone, 2026-10-08), so the link now names `lbs%2Fel%2F<lemma>`, the lemma
in NFC and percent-encoded. Source: the pull request "Fix UI navigation: use documented L4 link syntax for logos4:/logosref: URLs"
(https://github.com/robrawks/LogosBibleSoftwareMCP/pull/8), whose form was rewritten to match what Logos emits via Copy location and checked
in the Windows app: `logos4:Guide;t=Bible%20Word%20Study;lemma=lbs%2Fen%2Flove`. The `lbs/el/λόγος` Greek form is also Logos' search syntax
(`<Lemma = lbs/el/λόγος>`). The accents and the capital stay (`Ἰησοῦς`, `νόμος`, `ἐν`, in NFC).
The link has **no `;ref=`** (mw-5r3p30.67): the PR's working forms carry none, and the earlier `;ref=Bible.Ro8.1` was ours, never in a source; with the lemma named,
the guide needs no verse and the link names no one book or Bible. The Strong's number is not in the link (no source for a Strong's form in a Guide link was found).
Examples: Ἰησοῦς (G2424) `lemma=lbs%2Fel%2F%E1%BC%B8%CE%B7%CF%83%CE%BF%E1%BF%A6%CF%82`; νόμος (G3551) `lemma=lbs%2Fel%2F%CE%BD%CF%8C%CE%BC%CE%BF%CF%82`; ἐν (G1722) `lemma=lbs%2Fel%2F%E1%BC%90%CE%BD`.
**Still UNVERIFIED on a device** after the 2026-10-08 22:56Z screenshot (the lbs form landed 17:50 local, an hour before it; whether his phone had the new build is unknown).

## Works he holds in Logos (mw-5r3p30.675, PROVISIONAL, Governor to confirm)

Lampas cannot read which books are in his Logos library, so **Library > Commentaries** (Settings > Study resources > Works in your Logos library until mw-rfjjzd.5, which took the list out of Settings) lists the works the tutor may link, each volume a control named by
its full title with its author (`WORKS` in `src/resources/works.ts`; all off; the ticked ids are a JSON array in the store key `works`, `getWorks` / `setWorks`). The tutor's request
carries a digest of his shelf as `works` (mw-rfjjzd.10, below; left out when nothing of those kinds is on his shelf and in About) and its answer may carry `{kind: 'work', work: <id>, reference?}`
(`grinds/bible-talk.answer.schema.json`; the `work` enum is `WORK_LINK_IDS` (`src/resources/workIds.ts`: the ids of `WORKS` and the Resource ID of every other commentary, grammar, Greek text and interlinear of the catalogue), written by `npm run grind:build` and held by `tests/unit/works.test.ts`). `src/TutorLinks.tsx` draws one **Open in Logos** chip named for the title
(`workChip`); a link to a work he did not tick, a book that is not on his shelf, an unknown id, or a commentary with no reference or for a book it does not cover is dropped, not shown. A book of the catalogue that is no work of several volumes (a standalone commentary, a grammar, a Greek text, an interlinear) is named in a link by its Resource ID and, on his shelf, opens at the verse when it opens by verse (`opens` `verse`), else at its start.

**The digest (`worksForTutor(shelf, place, question)`, `src/resources/tutorLinks.ts`, at most `WORKS_BYTES` = 1,200 bytes).** Never the whole shelf: the pinned books first (a commentary or interlinear only where it covers the place), then at most 8 commentaries whose volume covers the book he is on (the newest state first, then the catalogue's order), then, for a question about a form or a reading, at most 4 grammars and 3 Greek texts, then the books with an index of their own (the Institutes) if there is room. Each line is `{id, t, k}`: `id` the work's id (Calvin's commentaries are one line, whatever the volume) or the Resource ID, `t` a short title (22 characters), `k` `c`, `g`, `t`, `i` or `b` (and `p: 1` for a book that takes a `place`); the closing `{more: {commentary: 11, interlinear: 44}}` counts the rest by kind so the tutor can send him to **In another book** and never say he has none. No lexicon is listed. `fitHistory` (`fitAsk` in the Verse view ask) cuts the digest from its end, each line counted into `more` (`trimWorks`), after the word list and before the passage's text and the history. The Verse view ask is sent the same digest (it links nothing). At 110 books On the sweep of the request is in the closing comment of mw-rfjjzd.10; `MAX_REQUEST_BYTES` went from 8,000 to 9,000 with the digest.

- A `commentary` opens at the passage: `logosres:<volume id>;ref=Bible.Jn3.16` (a chapter alone is `Bible.Ro8`), fallback `https://ref.ly/logosres/<volume id, the colon %3A>?ref=Bible.Jn3.16`. Calvin's commentaries are
  a volume for each book or group of books in Logos, so a work has `volumes`, each with the books it covers (our book codes), and `workLink` picks the volume that covers the passage's book.
- A `book` opens at its start: `logosres:LLS:ICRWJKC`, fallback `https://ref.ly/logosres/LLS%3AICRWJKC`, **unless the work has an `index` and the answer's `place` is one the book has** (mw-5r3p30.708, below).
- Every link is built by `src/resources/logosRes.ts` (`resourceLink`, `resourceStart`), the one place the scheme and its ref.ly fallback are put together; lexicons (`logos.ts`), Bible chapters and verses
  (`logosBible.ts`), devotionals, grammar books and works all use it. The Bible Word Study guide (`logos4:Guide...`) is another scheme and keeps its own builder.

### A place inside a book (mw-5r3p30.708, PROVISIONAL, UNVERIFIED on a device)

The Governor (2026-10-21): the tutor linked a book and it "just opened the book, not what was relevant". Until then a `book` link was `resourceStart` whatever the answer said. The form now:
`logosres:LLS:ICRWJKC;ref=CICR.3.24` (book 3, chapter 24 of the Institutes; `CICR.3.21.5` adds the section), fallback `https://ref.ly/logosres/LLS%3AICRWJKC?ref=CICR.3.24`. A work that has
this is one with `index` in `WORKS` (its data type `CICR`, the chapters of each of the four books: 18, 17, 25, 20); the answer's `work` link gains `place` (`3.24`, `3.21.5`), the request's `works`
entry gains `places` (a sentence telling the tutor how to write it), and `workLink(work, place, spot)` / `indexPlace` turn a valid place into the link. A `place` the book does not have (book 5, chapter 26
of book 3, any other shape) opens the book at its start, as before. A commentary ignores `place` and keeps the Bible reference.

Why this form (the evidence, read 2026-10-21; nothing here was opened in Logos on the Laptop, which has no Logos, or on a phone):
- His library listing (vault `plans/lampas-logos-library-2026-10-08.csv`, `ReferenceSupersets`) gives both Institutes the reference type `cicr.1-4.20.32` (book, chapter, section: books 1 to 4, last chapter 20, last section 32 of book 4), the way
  it gives a commentary `bible.66.1-66.16.27`. A Logos reference is `<data type>.<parts>` after `ref=` (`Bible.Ro8.28`, `GreekStrongs.11`, `Page.p_26`, `DayOfYear.Oct_19`), so `CICR.3.24` is that book's own address.
- A Logos employee on the Logos forum (a search engine's excerpt of the thread on the Institutes, the page itself answers 403 to a script) says the Institutes have milestones `n.n.n` (`4.2.1`), book.chapter.section.
- ref.ly accepts the form and passes it on unchanged: `curl https://ref.ly/logosres/LLS%3AICRWJKC?ref=CICR.3.21.5` answers 301 to `https://app.logos.com/refly?uri=logosres%3ALLS%3AICRWJKC%3Bref%3DCICR.3.21.5` (the target page then wants a Faithlife
  sign-in, so a script cannot see whether it opens the section).

Forms tried or weighed and not used:
- `ref=Bible.Ro8.28` on the Institutes: ref.ly passes it through, but a book opens at a Bible reference only if it is indexed to the Bible (the listing gives a commentary `bible.…` and the Institutes only `cicr.…`), and the Logos forum says a book that is not
  versified does not sync to the Bible text. It would open the start or stay at his open tab (the fault of `Page.p+26` above), so it is not used.
- `ref=Page.p_<n>`: the form works for Black's lessons (above) but needs the printed page, which neither the tutor nor Lampas knows for the Institutes; a guessed page is worse than a chapter.
- `art=`, a headword (`hw=`) and a Logos search link (`logos4:Search;...`) found no source naming them for a book of this kind, so none is used. The fallback if `CICR` does not open (the Governor's check): make the book's tile open a search for the topic
  in the book (a Logos search link is built from the question, not from a place), and change `WORKS[].index` to say so.

**UNVERIFIED on a device:** that the Logos app opens `logosres:LLS:ICRWJKC;ref=CICR.3.24` at that chapter (the data type name `CICR`, its case, and that a chapter without a section is accepted). If it opens the start or his open tab, the Governor says so on the bead.
The tutor names the place from what it knows of the Institutes; Lampas checks only that book and chapter exist, not that the chapter treats the question.

Sources. Every Resource ID and the books each commentary volume covers were read from his library listing of 2026-10-08 (vault `plans/lampas-logos-library-2026-10-08.csv`: the `ResourceId` and
`ReferenceSupersets` columns; Logos' book numbers 61 Matthew to 87 Revelation). An id that is not in a source is left out, never guessed.

| id | Title | Resource IDs |
| --- | --- | --- |
| `calvin-commentaries` | Calvin's Commentaries | `LLS:CALCOM61HRMEV` (Matthew, Mark, Luke: the Harmony), `LLS:CALCOM64JN` (John), `LLS:CALCOM65AC` (Acts), `LLS:CALCOM66RO` (Romans), `LLS:CALCOM67CO1` (1 and 2 Corinthians), `LLS:CALCOM69GA` (Galatians, Ephesians), `LLS:CALCOM71PHP` (Philippians, Colossians, 1 and 2 Thessalonians), `LLS:CALCOM75TI` (1 and 2 Timothy, Titus, Philemon), `LLS:CALCOM79HEB` (Hebrews), `LLS:CALCOM81CATHEP` (James, 1 and 2 Peter, 1 John, Jude) |
| `calvin-institutes-lcc` | Institutes of the Christian Religion (Library of Christian Classics) | `LLS:ICRWJKC` |
| `calvin-institutes-beveridge` | Institutes of the Christian Religion (Beveridge) | `LLS:ICRBEV` |

Left out: the Old Testament volumes of the commentaries (`CALCOM01GE` ... `CALCOM28HO`; Lampas holds the New Testament), the collection `LLS:CALCOMMHAR` (its listed ranges are patches, not one book), and `LLS:42.110.15`
(a third Institutes whose edition the listing does not name). **UNVERIFIED on a device:** that `logosres:LLS:...` opens a resource with no `ref`, and that a commentary volume opens at `Bible.<book><ch>.<v>`; the form
is the one the lexicon and Black links use. Adding a work is one `works` entry and its volumes' `ids` entries in the catalogue rules (and its id in the answer schema's `work` enum), the test fails until both agree; update this table.

## Greek or English: the dial and the lists (mw-5r3p30.710, PROVISIONAL, Governor to confirm)

His ask (2026-10-21): at Just English the Greek grammars and Greek Logos resources are things he "shouldn't really have to think about". Every `StudyResource`, `Work` and `GrammarBook` has a required
`lang` (`ResourceLang`, `src/resources/types.ts`), so the type refuses an entry that does not say which it is:

| `lang` | meaning | today |
|---|---|---|
| `'grc'` | a Greek resource: a Greek grammar or lexicon, the Greek number | Strong's, Black's grammar |
| `'he'` | a Hebrew lexicon (mw-5vvlay.2): opened for a Hebrew word only; hidden at Hebrew 0 and, between, after the English ones, by the Hebrew dial (mw-gdcyf98.3) | BDB, TWOT, Gesenius ... |
| `'en'` | an English resource | Calvin's commentaries and both Institutes |
| `'both'` | an app that opens Greek and English; the dial treats it as English | Logos, Accordance |

The one selector is `resourcesForLevel(list, level, langOf?, levels?)` (`src/resources/resourcesForLevel.ts`); no list filters or orders a resource on its own. **Each language has its own dial (mw-gdcyf98.3):** a `grc`
entry follows 'How much Greek?' and a `he` entry 'How much Hebrew?', so `levels` is `{grc, he}`; a caller that has not been taught the Hebrew dial passes the Greek `level` alone and the Hebrew dial is read as the bus
last told it (`setting-changed` of `hebrewInterest`, which the app tells at its start and at every move), else it equals `level`. **Just English (0) of an entry's own dial:** the entry is hidden, so a Greek one is hidden at Greek 0 and a Hebrew one at Hebrew 0, while `en` and `both` are always shown, in their own order.
**Curious to Reading in Greek or Hebrew (1 to 4):** `en` and `both` first, then `grc` and `he`, each side in its own order. **All in (5):** the list unchanged when every dial that shows a source entry stands there. An unplaced phone reads Greek 5 and Hebrew 0. The Mayor's cheap choice, not his word:
the Governor may change the rule in that one file. A resource the dial hides keeps its switch or tick (nothing is deleted): the lists draw fewer entries, and the stored ids are written over the whole list.

Who goes through it: Settings > Study resources (the switches: `orderResourceRows` in `src/settings/rows.ts` for the order, the row's `dependsOn` in `registry.ts` for hiding; the library row in
`src/settings/controls/resources.tsx`; Settings lists no book, so the dial's hiding of Greek books is a matter for the Library pages), the word sheet's Study row (`studyGroups` in `src/WordSheet.tsx`, given both dials from `useInterestLevels`), the idea sheet's Read more (`readMoreFor`'s
`level`), and the tutor (`resourcesForTutor`, `worksForTutor`, `wordChips`, `verseChips`, `workChip`, each given the level, the HIGHER of the two dials, `higherInterest` in `src/services/interestField.ts`, because a shelf belongs to both languages; `src/useTalk.ts` and `src/TutorLinks.tsx` pass it, and a Greek work the dial hides is not
offered to the tutor and its link is dropped). Not through it, because they ask for one named resource and Logos is `both`: the Today, chapter picker and reference card Logos links, the English dictionary row, the
tutor's Settings list (the tutor is told every setting, shown or not) and the tips' count of switches on. **When a Logos work is added to `WORKS`, say whether it is Greek or English in `lang`.**
Not yet marked: the lexicons ticked inside Logos (BDAG, Louw-Nida ...) are Greek but are choices of the one `both` app, so they show at every step.

## The catalogue (mw-rfjjzd.2, PROVISIONAL; docs/design/library-at-scale.md 3.1)

The catalogue is what Lampas knows how to open in a Logos library, and where: one typed table, shipped with the app and grown by the factory, held in `src/resources/catalogue/<kind>.json`, one
generated file for each of nine kinds (`lexicon`, `grammar`, `greek-text`, `hebrew-text`, `interlinear`, `commentary`, `bible`, `devotional`, `sermons`) and read through `src/resources/catalogue.ts` (`CATALOGUE`,
`entriesOf(kind)`, `WORK_GROUPS`, and `CATALOGUE_VERSION`, the one stamp in every file: a hash of all the entries, so a library kept on a phone can be re-matched when it changes).
An entry (`CatalogueEntry`) is a Logos resource by its true Resource ID, a kind, a `title` and `short`, where Lampas opens it (`opens`: a word, a parsing, a verse, a chapter, a day, its start, or a place in
its own index), one line of `value` (what it adds beyond Logos alone: an entry with none is not in the catalogue), `covers` (a commentary volume's or interlinear's books, read from the export's
ReferenceSupersets; absent means the whole New Testament), `within` (a commentary that holds only part of a book it covers: the book's code and its span, `pro: 1.8-9.18`; `npm run logos:catalogue` writes it), a grammar's `sections`, `starts` (`on` or `pinned`; Off is never a default) and `via` (`id`, `type` or `series`: how it joined).

**The rules** are `data/logos/catalogue-rules.json`, the factory's file: `values` (the value line a kind falls back on), `works` (the groups of volumes the tutor links to as one work), `ids` (a Resource ID, its kind
and every field the export cannot give, so an id is written from the rules alone and comes out the same whichever export is read), `types` (every row of the export of a Logos type joins: reverse interlinears
and English Bibles that cover some of the New Testament, calendar devotionals) and `series` (every volume of a series that covers some of the New Testament joins with its `covers`: Baker Exegetical, New International
Greek Testament, Pillar, Lenski's). **`npm run logos:catalogue -- <export.csv>`** (`scripts/logos-catalogue.ts`; a data tool, not in the gate, like `data:build`) writes the nine files from the rules and the export
(Library > Save as Spreadsheet; the vault's `plans/lampas-logos-library-2026-10-08.csv` to start; `--out <dir>` writes elsewhere); it is deterministic and a second run changes nothing. It prints a note for
each thing the rules and the export disagree on (a volume whose covers differ, and each rule that matches no row, by name: `id LLS:...`, `type ...`, `series ...`). The export is CRLF with RFC 4180 quoting and raw tabs, unquoted, inside the last cell; its parser
(`parseCsv`, `readExport`) keeps a cell whole until the next unquoted comma. The committed files are written from **his whole export** (mw-efwust; they were once written from the 60-row fixture, so the series rules produced nothing and Library > Commentaries held Calvin only; mw-vb8krt added a type rule `text.monograph.commentary.bible` with `"needs": "nt-only"` (mw-eup64h changed it to `"needs": "bible"`: every commentary of the export that covers some book of the Bible, 261 on the Old Testament alone and 23 on both Testaments added, 3 more on the Apocrypha alone left out; `covers` is then every book it names, Old Testament codes too, while the other kinds keep the New Testament's), which took every commentary that covers some New Testament book and no book before it, 372 volumes beyond the series rules' 24 and the ids' 12; a commentary keeps its `covers` even when they are all 27 (or 66) books, since `coversPlace` opens a commentary only where `covers` names the book):
run the tool on the whole export and commit all nine files together, as they share one version stamp. The export is his library, so it is not in the repo: the vault's copy is read by the tests that
need it (`LAMPAS_LOGOS_EXPORT` points elsewhere; they are skipped where there is none), and `tests/fixtures/logos-export-head.csv`, its first 60 rows (titles only), stands in for the rest. Whatever
the committed files hold must hold a volume for every series rule and every type rule (`tests/unit/catalogue.test.ts`). The search over a kind counts in the right plural (`pluralOf`, `src/ui/listFilter.ts`).
**`npm run logos:fit -- <export.csv>`** (`scripts/logos-fit.ts`) prints the rows of an export the rules do not take, by the kind each would be, with the Logos type and the data types of its
ReferenceSupersets (`ltrntg`, `bdf`: the names a section link could use, docs/research/logos-section-refs.md), and counts the rest by type: the Mayor's reading of a list a reader sent.

**Today's lists are views over it** and keep their shapes, so no screen changes: `LEXICONS` (`logos.ts`: the lexicons, the Greek ones and then the eight Hebrew ones, each with its `lang`), `GRAMMAR_BOOKS` (`grammarBooks.ts`: the grammars with a `sections` table; one without it is in the catalogue
for the tutor only, as it would open at its start), `WORKS` (`works.ts`: the `works` groups and the commentary entries that name them in `work`, the Institutes among them with their `index`), `COMMON_BIBLES` and
`DEFAULT_LOGOS_BIBLE` (`logosBible.ts`: the Bibles named by id, and the one that `starts` pinned) and `DEVOTIONALS` (`src/data/daily/devotionals.ts`: the devotionals named by id). An entry an export adds by a type or
series rule is in the catalogue and in none of these until the shelf (S2) and the Library screen (S3) read it. `tests/unit/catalogue.test.ts` fails on a duplicate Resource ID, an entry with no value, a `covers` code that is
no book, a grammar section idea that is not on the ladder, a rules file that lacks an id of the five lists, a committed file that is not what the tool makes, and on any of the five lists no longer equal to what it was
(`tests/fixtures/old-resource-exports.json`). Not in the catalogue, by the design's test of value over volume: the pronunciation datasets, the interactives (Morphology Charts among them, a research lead), and a book that opens only at its start.

## Share his Logos list to Lampas (mw-rfjjzd.7, PROVISIONAL, UNVERIFIED on a device; docs/design/library-at-scale.md 5.1)

Besides **Choose your Logos list** on Import your library, the list Logos saved as a spreadsheet can be shared to Lampas from Files, Drive or an email (the path for a phone with no computer to hand): the manifest's `share_target`
accepts `text/csv` and `.csv` as well as `image/*`, the worker parks the file as it parks a picture (`src/share/target.ts` `receiveShare`) and redirects to `#/library?import=<id>`, and Import your library reads the parked file
as if he had chosen it (the share is dropped when he taps Turn on N books). A shared picture still opens the talk chooser. A file counts as a CSV by its type (`text/csv`, `text/comma-separated-values`) or by a `.csv` name,
so Windows' `application/vnd.ms-excel` label still lands in the import. **UNVERIFIED on a device until he shares one:** that Chrome on his phone lists Lampas in the share sheet for a `.csv` file from Files or Drive (the
`accept` is the design's; Android may offer Lampas by extension only, or not for a type it does not know), and what type the shared file arrives with. A phone that installed Lampas before this version may need it removed and
installed again from Chrome before Lampas is offered for a CSV (the share sheet reads the manifest at install). The tests POST a form to the built worker; they do not prove what Android's share sheet offers.

## The Logos Atlas and the Lexham Geographic Commentary on the Maps sheet (mw-zbjgn3r.7, PROVISIONAL, UNVERIFIED on a device)

The Maps sheet (`docs/maps.md`) has a Logos Atlas block while Logos is On. Its rows are not `StudyResource`s: the maps module builds them (`src/maps/sources/logosatlas.ts`). Two link forms, both **UNVERIFIED on a device** until he taps them:

| Row | Form | Source |
| --- | --- | --- |
| the web atlas on a map | `https://app.logos.com/tools/atlas/<id>?zoom=<z>&style=terrain&lat=<lat>&lng=<lng>&layout=one` (the bare `.../atlas/<id>` where the verse has no place with a position), opened in the browser tab, behind his Faithlife sign-in | plan 0138: `curl -I` on `/tools/atlas/BIBLICALWORLDPREPATRIARCHALPERIOD-EN` answers 302 to `auth.faithlife.com/.../autosignin` with the path and query kept, and the form with `zoom=6.36&style=terrain&layout=one` is the one the atlas itself writes; the map ids are the list read from the signed-in atlas (`src/maps/data/logosatlas.json`). That the atlas centres on `lat` and `lng` and takes any map id of the list is NOT verified |
| the Lexham Geographic Commentary at a passage | `logosres:lxgeocommpent;ref=Bible.Ge10.19`, fallback `https://ref.ly/logosres/lxgeocommpent?ref=Bible.Ge10.19` | the form `src/library/inLogos.ts` builds for any commentary of his shelf (`resourceLink`, `bibleRef`); the volume ids are the catalogue's (`LLS:LXGEOCOMMPENT`, `LXGEOCOMMGOSP`, `LXGEOCOMMACT7`). A range opens at its first verse: `Bible.Lk2.1-7` is verified at ref.ly but is not in the scheme |

No `logos4:Atlas;ref=` form is built: none is known to open the atlas. The Lexham Geographic Commentary rows need the volume On or Pinned on his shelf (Your Logos library > Commentaries).

## How to add a resource

1. Add `src/resources/<name>.ts` exporting a `StudyResource` (`src/resources/types.ts`): an `id` (kept in the store, so never
   changed), a `lang` (`'grc'`, `'en'` or `'both'`; the dial's rule is above), a `name` (the switch's label), a `kind`, one line `describe`, an optional `option` (a text field: label, default,
   hint) and `linksFor(word, option)`, which returns `[{ label, url, fallback? }]` for a `StudyWord` `{ form, lemma, strongs, ref? }`; a resource with a list to tick gives `choices` instead of `option`.
2. Add it to `RESOURCES` in `src/resources/index.ts`. Settings and the word sheet draw from that list and need no change.
3. URLs are `https:` or the app's own scheme, with the lemma passed through `encodeURIComponent`; never put lexicon text in one. A scheme link may carry an https `fallback`.
4. Add its row to the table above and to the unit test's expected ids (`tests/unit/resources.test.ts`).

## The tutor's links (mw-5r3p30.75, PROVISIONAL, Governor to confirm)

A Bible talk answer may carry `links` (grinds/bible-talk.answer.schema.json): at most three, each a word (`{kind: 'word', lemma}`, the dictionary form) or a verse
(`{kind: 'verse', reference}`, such as `Romans 8:31`); the grind's instructions say when to add one, most of all in quiz mode and in the map. The app keeps them
with the turn (`links`, no table change) and draws them under the answer (`src/TutorLinks.tsx`) as a group of chips for each link, chosen **when the answer is
drawn**, so a resource he switches on later shows on an old answer:

| link | chips (`src/resources/tutorLinks.ts`) |
| --- | --- |
| word | the **first** link of each resource that is on, named for the lemma: Strong's `G26 for ἀγάπη`; Logos his first ticked lexicon, `Open in Logos: BDAG for ἀγάπη` (`logosres:LLS:46.30.18;hw=<lemma>`, its https fallback as on the word sheet); Accordance `Open in Accordance for ἀγάπη`. The Strong's number is the lexicon's (`src/data/lexicon.ts`), never the tutor's; a lemma the lexicon lacks gets no Strong's chip |
| verse | `Open Romans 8:31 in Lampas` (the Reader on the verse, the Talk sheet closes first; a Back step) and, with Logos on, `Open Romans 8:31 in Logos` in his Bible in Logos (`logosres:<bible>;ref=Bible.Ro8.31`, `verseLink` in `logosBible.ts`: the chapter link's form with the New Testament abbreviations of Logos' own list, UNVERIFIED on a device) |

A link to a resource that is off is not drawn and nothing says so; a link with no chip leaves no group, and an answer with no chip at all draws no list. A verse
the canon does not hold (an unknown book, a chapter or verse out of range) is dropped.
**An Old Testament verse** (`Isaiah 53:5`, `Genesis 15:6`; mw-5r3p30.99) is a verse link like any other: `placeOf` in `tutorLinks.ts` reads the reference against the one canon
list (`data/books.ts` and `data/otBooks.ts`, `parseCanonReference` in `nav/links.ts`), and the chips are those of the resources that are on and can show a Bible, in the Bible
he chose in Settings (`Open Genesis 15:6 in Logos`, `logosres:<bible>;ref=Bible.Ge15.6`), never a fixed one. It also has the `in Lampas` Reader chip (mw-5r3p30.840): `TutorPlace.reader` is `isHeld(book)` (`data/books.ts`, from `index.json`), so any book Lampas holds data for has the chip, either testament; Lampas reads the Old Testament in English (mw-uqlxea.3 gives its verses their Verse view, the commentaries whose `covers` name the book, links and lists). A chapter's last verse is not checked for the Old Testament (no counts). Accordance gives no verse chip: its field names a lexicon module, not a Bible.
More than three links in an answer: the app keeps the first three (the schema's limit is for the mill). A resource that can show a Bible gives `versesFor(place, bible)`;
one that cannot has none.

**What the tutor is told, and what a link in the text may be** (mw-5r3p30.123, PROVISIONAL, Governor to confirm). The bible-talk request carries `resources`
(`resourcesForTutor` in `tutorLinks.ts`): the study resources that are On in Settings, each `{id, name, words, verses}` (an empty list when none is; absent only in
a talk from About). The instructions say to link only what those can open, only when it truly helps the question, never as decoration, and only through `links`: a
web address the model writes is never trusted. In the text of an answer, `src/markdown/Markdown.tsx` draws a link only to a host in `src/resources/hosts.ts`
`RESOURCE_HOSTS` (the hosts the resources build links on; tests/unit/tutor-resources.test.ts holds the list against the builders) or at a credit's own address (About's talk
hands the tutor those, `src/tutor/credits.ts`), and shows any other address as text.

**A Bible reference named in the text** (`Hebrews 7:2`, `Heb 7:1-3`, `Romans 8:28`, `Romans 8`, `Ps. 110`; `src/markdown/verseLinks.ts`, mw-5r3p30.133) is a link, in the
form Lampas takes in (`#/?ref=Heb%207%3A1-3`, the reference as written). A tap opens a card under it (`src/markdown/ReferenceCard.tsx`, as the Logos verse pop-up does):
the reference as its heading (`Hebrews 7:1-3`; a whole chapter is headed by the chapter alone, `Romans 8`, and shows every verse of it (mw-fnvjof.17.372); a range ends at the chapter's last verse at most),
the verses as the Reader draws them now (English from the chapter file, the Majority Standard Bible, named on the card; the Weave with his weave settings; or Greek, named
Robinson-Pierpont Greek: mw-5r3p30.697) and **Open**, which closes the Talk sheet if it is the one showing and opens the Reader on the chapter with the first verse brought to the top
as a new Back step (`nav/readerRequest.ts` `openAtVerse`; never the one-verse Verse view). A tap outside the card, Close, Escape or Back (the card is a `useSheetBack` sheet)
closes it and nothing moves (and stops what Play was reading); its foot has **Play** (mw-9q8wp1.4: it says the reference first, in English, then reads the passage aloud in the Reader's language, `speech/passagePlayer.ts`, turning into Pause or Resume and Stop; a card for a place Lampas holds no data for says `<reference>: skipping, no Old Testament present`) beside Open; it stands below the words tapped, or above them when there is no room, and its text scrolls when it is longer than the room. A book of the
Old Testament has a card like the New Testament's when Lampas holds it (`books.ts` `isHeld`, read from the data in `public/data/index.json`, never from the testament; mw-5r3p30.840): a reference such as `Daniel 2:28-29` has its text, **Open** (the Reader at Daniel 2, verse 28 at the top) and, with Logos switched on, **Open in Logos** below it, a link (`logosBible.ts` `verseLink`, the verse, a whole chapter at its first verse, in his Bible in Logos). A book Lampas holds no data for (none the tutor can name today) has a card saying `Not in Lampas yet`, with no Open: with Logos on it has `Open in Logos`, and with Logos off the line `Not in Lampas yet. Link Logos in Settings to open it there.`, whose link opens `#/settings?section=resources` (Settings scrolled to Study resources; tests/unit/reference-card-unheld.test.tsx). The jumping-off chips stay under the answer, with a Reader chip for any held place. The book and numbers are
read by `nav/links.ts` and `resources/tutorLinks.ts` `placeOf` (no second parser). A name needs a capital letter (`a 7:2 ratio` is not a reference), and one that names no
book or a chapter or verse the book lacks is plain text. The instructions of both talk grinds say to answer a question about another passage there and then
and to name its verse this way, never to send him to ask elsewhere.

**A reference that leans on what the answer named before it** (mw-5r3p30.927) is a link too: `referencesIn(text, context)` carries a `ReferenceContext` (the nearest book, chapter and
kind, per answer: `remarkVerses` makes one per tree) so `Daniel, above all chapters 2, 7 and 10 to 12` links `2`, `7` and `10 to 12` (Daniel 2, 7, 10-12), `Ezekiel 10 ... verse 21 ...
and 22` links Ezekiel 10:21 and 10:22, and a bare number in a clause about the book links when a connector (in, see, from...) leads it and a word that goes on, or punctuation, follows
(never `3 times`, a year, or a list's `1.`). The link text stays as written; `FoundReference.as` is the whole reference the address carries. A name with a full stop is a reference only as an
abbreviation (`Rev. 1`): `Revelation. 1. Daniel` links nothing. `Daniel 10-12` is a range of chapters: the card is headed by it and opens chapter 10. Other finders (`nav/refsInText.ts`,
`share/findRefs.ts`) read a whole page of printed references and take no context.

## Audio Bible: Listen in Audible (mw-5r3p30.390, mw-5r3p30.451)

Settings > Study resources > Audio Bible is `Off` or `The Word of Promise (NKJV), in Audible` (the setting `audioBible`, `src/settings/definitions/audioBible.ts`;
the list of audio Bibles is `AUDIO_BIBLES` in `src/resources/audioBible.ts`, so a second one slots in later). With it on, the Verse view's Listen shows a
`Listen in Audible` link, the line `In Audible: Chapters > Luke 15` and the credit. No licence is needed.

**The link** is Audible's own smart link, made by `audibleLink` in [audible-kit](https://github.com/Jonathan-A-White/audible-kit) (pinned by commit in `package.json`):
`https://audible.smart.link/aexglzp2n?annotation_time_utc=<now ms>&asin=B003UC45I8&autoplay=true&content_delivery_type=MultiPartBook&device_id=device_id&marketplace_domain=.com&position_from_start=<ms>&site_id=1&source_code=Deep-link_Banner`.
It opens the Audible app and plays The Word of Promise from that position; a phone without the app is sent to the app's store page by Audible itself, so Lampas arms no
fallback page of its own for it. Audible wants `annotation_time_utc` to be the time of the tap, so `VerseView.tsx` makes the link again in the tap's `onClick`
(`audibleListen(bible, book, chapter, now)`). It was proved on the Governor's phone (Luke 14 at 4:07, mw-5r3p30.451), but it is Audible's own link shape, not a documented
API: if Audible changes it, `audible-kit` is the one place to change.

**The start times** are in `src/resources/audibleStarts.json`, keyed by Lampas's book code and chapter (`luk.15`), for all 1,189 chapters of the Bible (the Old Testament is
there for Psalm 23 and the rest, for when Lampas has the text). They are read from the live catalogue
`https://api.audible.com/1.0/content/B003UC45I8/metadata?response_groups=chapter_info` (no login; `start_offset_ms`, chapters nested) once, by `npm run audible:build`
(`scripts/audible-build.ts`, network, not in the gate; a second run changes nothing unless Audible changed its catalogue). The script reads the catalogue with audible-kit's
`fetchChapterStarts`, maps Audible's titles with `wordOfPromiseChapters`, and fails if any chapter has no start or if `audibleChapterLabel` is not a title Audible really has.
`tests/unit/audio-bible.test.ts` holds the file to audible-kit's own Word of Promise data for every chapter, to Luke 15 = 300423039 ms, and to a start for each of Lampas's 260
New Testament chapters.

**Why not the research's numbers.** `docs/research/audible-addon-seek.md` (mw-5r3p30.412) gave Luke 15 = 300,366,317 ms, 57 s early: it read the chapter list from the
Audnexus mirror (`api.audnex.us`), which still holds an older timing of the title (Genesis 1 at 16,970 ms where Audible's live catalogue says 17,040, brand intro 3,970 ms where
it says 4,040, the gap growing through the book). The Governor's phone played the live catalogue's number at the right place. Use Audible's own API, never the mirror.

**The label** (`audibleChapterLabel`) is Audible's own title for the chapter, since the line tells him where it is in Audible's list: `Luke 15`, but `Psalm 23`, `Revelations 22`
and, for the five one-chapter books, `The Book of Obadiah`, `The Epistle of Paul the Apostle to Philemon`, `The Second Epistle of John`, `The Third Epistle of John` and
`The Epistle of Jude`.

A chapter with no start known (none today) falls back to the older link: an Android intent (`MEDIA_PLAY_FROM_SEARCH`, package `com.audible.application`, query
`The Word of Promise Audio Bible`, `browser_fallback_url` the book's page `https://www.audible.com/pd/B003UC45I8`) with `openApp.ts` `armFallback` opening the book's page only
when the page stays in front 1.5 s after the tap. **A verse is not a place:** Audible is only timed per chapter, so a verse-level link would be an estimate within the chapter
(a later step).

## Hebrew texts (mw-5r3p30.1115)

The eighth kind, `hebrew-text` (Your Logos library > Hebrew texts, right after Greek texts; Off | On | Pin), holds the Hebrew Old Testaments of his own Logos export (mw-5r3p30.1134): `LLS:LHB` (the Lexham Hebrew Bible) and `LLS:1.0.199` (the Lexham Hebrew-English Interlinear Bible, LHI). Each id is the ResourceId of his export (vault plans/lampas-logos-library-2026-10-08.csv, rows of Type `text.monograph.bible` with Languages `he`; `bible+bhs.1.1.1-14.36.23`), named by id in the rules since no type rule takes a Hebrew Bible by its Logos type. mw-5r3p30.1115 first listed six Hebrew Bibles from Logos's topic page (BHS SESB, SESB Core, BHW, WIVU, BHQ, Andersen-Forbes) that his export does not hold; they were taken out, because the catalogue lists only books he owns (`tests/unit/match-export.test.ts` fails on an entry his export lacks). The Lexham Hebrew Bible moved here from the Bibles (a Resource ID is in one kind only), and the Old Testament's Bible-in-Logos picker still lists it (`logosBible.ts` reads the Bibles and the Hebrew texts); UNVERIFIED on a device that `logosres:1.0.199` opens at a verse. Each Hebrew text has `parts: ['ot']`, `lang: 'he'`, `opens: 'verse'`; at an Old Testament verse the chooser's `Hebrew texts (N)` group lists those that are On, each linked `logosres:<id>;ref=Bible.Ps23.1`, and a pinned one is in Pinned, first. Biblia Hebraica transcripta (`logosres:bht`) is a transliteration and is left out.

## Sermon archives (mw-qtu3zvz.3, PROVISIONAL, UNVERIFIED on a device)

The catalogue's ninth kind, `sermons`, holds the sermon books of his own Logos export. It is no kind of the Library since mw-qtu3zvz.92 (`src/library/kinds.ts LIBRARY_KINDS`): a book that is only sermons is switched Off | On, with no Pin, in Settings > Study resources > Sermons > Sermon sources (docs/sermons.md 'Choosing the sources') and opens only through the Sermons door; the old address `#/library?kind=sermons` opens that list. Two type rules in `data/logos/catalogue-rules.json` take them: `text.monograph.sermons` (61 books) and
`text.monograph.sermon-outlines` (17) take 78 rows, and 71 are entries in `src/resources/catalogue/sermons.json`, each `via: 'type'`, `lang: 'en'`, `opens: 'verse'`. The books are Greg Laurie's, J. D. Greear's, Skip Heitzig's, Wesley's, Edwards's, Moody's and the rest. Seven of the 78 are not there (mw-qtu3zvz.108): two books of
homiletics that Logos types as sermons (*How to Write Narrative Sermons*, *Transformational Preaching*) are named under `exclude` in the rules (`{resource, title, reason}`: no type rule or series rule takes them, here or on the phone's `matchExport`), and Chrysostom's five volumes of the Nicene and Post-Nicene Fathers (`LLS:6.60.10` to `14`, homilies on a book each) are commentaries named by id with the books they cover, as the Augustine volumes are. A sermons entry with no `covers` is a sermon archive indexed by passage; a volume of homilies that has books to cover goes to commentary. An entry has no `covers`: Logos indexes a sermon archive by the passage each sermon is preached on,
the export's ReferenceSupersets say so for seven of the 61 and nothing for the rest, and `docs/sources/sermon-index.md` section 2 concludes that Lampas cannot tell which books answer to a reference, so the honest rule is one entry per archive that opens at any verse. `src/library/inLogos.ts` therefore offers a sermon archive at every verse, New Testament or Old, and
`TUTOR_KINDS` (`src/resources/workIds.ts`) leaves the kind out, so **the tutor's digest of his shelf (`worksForTutor`) does not list a sermon archive and the tutor cannot link one**, for now.

Each link is `logosres:<Resource ID>;ref=Bible.Ro5.8` with the fallback `https://ref.ly/logosres/<Resource ID, URI-encoded>?ref=Bible.Ro5.8` (`resourceLink`, `bibleRef`), the form of every commentary. **Every one is UNVERIFIED on a device until his tap
(mw-5r3p30.1072):** whether Logos opens the archive at the passage, at its start, or not at all for an archive it does not index, is not known (ref.ly answers a 301 whatever the id, docs/sources/sermon-index.md section 2).
The kind is shown in one place: the **Sermons sheet** has an **In Logos** group of the books that are On (docs/sermons.md 'In Logos'). **In another book…** on the Verse view holds no sermon book. A book of another kind that also holds sermons is marked `alsoSermons` in the rules (`"alsoSermons": [{resource, title, reason}]`; `scripts/logos-catalogue.ts` writes the mark on its entry): it stays on its page of the Library and is also in the list of sermon sources. The export has no author column, so the preacher of a book a type rule takes is named in the rules under `"authors"` (`{"LLS:<id>": "John Wesley"}`, written once by hand, only where the book names him; mw-qtu3zvz.106): `scripts/logos-catalogue.ts` writes it as the entry's `author`, which the search and a row's second line use (60 of the 71 sermon books; the Standard Sermon Starters outlines and a few others name none). A book an id rule names (every lexicon and grammar) carries its own `"author"` in its rule instead (mw-qtu3zvz.158: 23 of the 29 lexicons and 14 of the 18 grammars name one; a book whose author could not be told from its title is left without).

## Enduring Word (mw-1l901so.1, PROVISIONAL, the Governor to confirm)

David Guzik's Enduring Word Bible Commentary (https://enduringword.com) is a web commentary for whoever has no DGCB volume of the book in Logos. `src/resources/enduringWord.ts` is the pure part: `ENDURING_WORD_SLUGS` (the 66 books, by our code; the site's own table, the `slugs` of the `EWXref` resolver it writes into every commentary page: Psalms is `psalm`, Song of Solomon `song-of-solomon`, a numbered book leads with its number), `enduringWordUrl(book, chapter, verse?)` (`https://enduringword.com/bible-commentary/john-3/`; a one-chapter book is chapter 1, `obadiah-1`; with a verse, `…/john-3/#section-6`, see below) and the row the chooser lists. Lampas links and opens the page; **none of its text is ever in the bundle** (its permissions page: "No permission is needed to link to resources"; what is quoted carries `(c)1996-present The Enduring Word Bible Commentary by David Guzik - enduringword.com`, unchanged).

- **In the chooser** (`withEnduringWord`, `src/library/inLogos.ts`): one row, "Enduring Word (David Guzik)", under "Commentaries on <book>" where his library holds no DGCB volume (a catalogue resource `LLS:GUZIKCOMM…`) that opens at the verse; it stands where the DGCB volume of the book would in the catalogue's order, so it is not folded away under "N more". It is not part of `inLogosRows` and opens no second door by itself (`hasAnotherBook`).
- **The Verse view's "Commentary" door** (`src/library/EnduringWordDoor.tsx`): drawn where the chooser is not reachable: Logos Off, or no library, or a library with no book that opens at the verse.
- **A tap** opens `openEnduringWord(place)`: Lampas's reader sheet (docs/sermons.md 'The reader'), which asks the sermon index service for the words (it serves none of this site's) and then opens the page in the browser; the sheet shows the site's credit line. The sheet can read the page itself only if the sermon index service one day serves it: the site sends no CORS header, so the phone cannot fetch it directly.
- **The section of the verse** (mw-1l901so.2, PROVISIONAL): a page's outline headings carry ids `section-1`, `section-2` ... in order and name their range in their text (`6. (16) ...`, `3. (5-8) ...`, a part of a verse as `(4-5a)`; the numbering starts again in a chapter's parts, the ids do not; the site has no anchor of a verse). A heading may name chapters (`(15:1-12)` on a page of several chapters; `(35-9:1)` on Mark 8, running into the next): only the page's chapter's verses count (`headingRange(heading, chapter)`), `35-` running to the chapter's end. `enduringWordUrl` with a verse opens at `#section-N` for the first section whose range holds it, and at the chapter's top where none does (the few verses the site explains on the chapter before's page, such as Isaiah 10:1-4, are among these). The ranges are kept as numbers only, never the headings' words, for **every chapter page that has an outline** (mw-1l901so.7), in `src/resources/enduringWordSections.json` (the page's slug to its ranges, comma-joined by section, an empty place for a heading that names no verses; under 200 KB), read into `ENDURING_WORD_SECTIONS`.
- **`npm run ew:sections`** (`scripts/enduring-word-sections.ts`) writes that table: the phone cannot read the pages (no CORS header), so they are read here, one at a time, `DELAY_MS` apart, under the plain client name `CLIENT_NAME`, waiting where the site says it is busy and leaving it alone after ten failures in a row. Of a page it keeps only each heading's leading number and bracket, any word blanked (`marksOfPage`), cached in `data/raw/enduring-word/` (git-ignored; delete it to read the pages again, else only the pages not yet read are asked for). A chapter whose address redirects to a page of several chapters that holds it (`joshua-15-16-17`, `joshua-18-19`, `1-chronicles-4-8`) takes that page's headings of its own chapter, under its own slug (the redirect keeps the `#section-N`). A page that fails, or redirects to any other page, keeps what the table had. It reports the chapters read, those with no outline (they open at the top), the pages that failed, and the headings with a bracket that names no range. Run it again when the site's outlines have changed; it takes about half an hour.
- **By voice** (mw-1l901so.3, PROVISIONAL): Hands-free's "Enduring Word" opens it for the chapter and verse on screen and the reader reads it aloud where the service serves the words; docs/sermons.md 'The reader', 'Enduring Word by voice'.
- Proof: `tests/unit/enduring-word.test.ts`, `tests/unit/enduring-word-sections.test.ts` (the fixture `tests/fixtures/enduring-word-john-3-headings.json`), `tests/unit/enduring-word-sections-script.test.ts`, `features/enduring-word.feature`, `tests/e2e/enduring-word.spec.ts` (shots `enduring-word-door`, `enduring-word-chooser`, `enduring-word-reader`).
