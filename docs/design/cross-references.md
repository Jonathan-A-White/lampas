# Cross-references

The design of mw-fnvjof.17.425 (Fable at extra high, the Governor's choice), written before any code. Design only: no product code here.
His words (Postern general, 2026-12-11, dictated, with a Logos picture of the Legacy Standard Bible at Ezra 3:11-13):

> the Legacy Standard Bible has links like interconnection links is there a good open source one that we could use where we could enable it kind of like we
> enable variance on lampus and then ideally you could have a similar concept where you could click on you know the footnote or whatever you want to call the
> cross reference you can click on it you could see the other options you could click on the one it would pop up so you could read it and if you wanted to go
> to it you could and like I said there would need to be some elegant so it would be a setting first of all and then some sort of an elegant way to turn it on
> and off quickly

In one sentence: **small raised letters stand in the text where another passage bears on a phrase; a tap on one lists the passages, a tap on a passage
reads it in a card without leaving the page, Open goes there, and Back comes home to the list.**

Everything here is **PROVISIONAL** (decided in this doc, the Governor is shown what was chosen) except the three choices under
[For the Governor](#for-the-governor). The mockups are the ASCII below (30 characters wide, to be read whole on his phone) and, drawn as the app would draw
them, the page `docs/design/cross-references.html`, which opens on a phone. Read with the rig's own rules: one hand on a phone, large clear type, the page
never scrolls, every gesture has a button, and "make this app easy to use correctly and hard to use incorrectly".

<!-- toc -->

- [What he does](#what-he-does)
- [The source](#the-source)
  - [What exists](#what-exists)
  - [The one chosen, and why](#the-one-chosen-and-why)
  - [How it maps onto the text Lampas shows](#how-it-maps-onto-the-text-lampas-shows)
- [A verse, or a phrase](#a-verse-or-a-phrase)
- [Too many](#too-many)
- [The letters in the text](#the-letters-in-the-text)
- [Beside what is already on a verse](#beside-what-is-already-on-a-verse)
- [The list](#the-list)
- [The peek](#the-peek)
- [Go there, and the way back](#go-there-and-the-way-back)
- [The setting, and the quick switch](#the-setting-and-the-quick-switch)
- [Offline and data size](#offline-and-data-size)
  - [The data's shape and its build](#the-datas-shape-and-its-build)
- [Later](#later)
- [The alternatives weighed](#the-alternatives-weighed)
- [Lego pieces](#lego-pieces)
  - [Sweep](#sweep)
- [For the Governor](#for-the-governor)
  - [G1 Whose references](#g1-whose-references)
  - [G2 A letter at each phrase, or one mark a verse](#g2-a-letter-at-each-phrase-or-one-mark-a-verse)
  - [G3 When the chip is in the row](#g3-when-the-chip-is-in-the-row)
- [How this was measured](#how-this-was-measured)
- [The build stories](#the-build-stories)

<!-- /toc -->

## What he does

1. **Turns it on.** Settings > Reading > Cross-references: On. A chip, `ᵃ Refs`, joins the Reader's row of chips.
2. **Reads.** Small raised letters in the accent colour stand before the phrases other passages bear on: `ᵃsang responsively`, `ᵇHe is good`.
3. **Taps a letter.** A sheet comes up from the bottom with that phrase and its passages; the phrase is washed in the text above.
4. **Taps a passage.** The card every reference in Lampas already opens shows it, in his view and weave, with Play and Open.
5. **Opens it, or not.** Open goes to the passage. Back (the phone's, or the chip `‹ Ezra 3:11`) comes home to the verse with the list open as he left it.
6. **Hides the letters** with one tap on the chip when he wants the plain page, and brings them back with another.

## The source

### What exists

Each row was read at its own page on 2026-12-11; the sizes and the fit with Lampas's text were measured on this host from the files themselves
([How this was measured](#how-this-was-measured)).

| Source | Licence, in its own words | Size | Numbering | Anchored to | Fit with what Lampas shows |
| --- | --- | --- | --- | --- | --- |
| **[CrossReferences.org](https://crossreferences.org/project/), the Berean Standard Bible edition**, tag v2.3 of [its data](https://github.com/CrossReferences-org/bible-cross-references): the Treasury of Scripture Knowledge with every catchword found again in the Berean Standard Bible's own words | "The cross-reference data in this repository is licensed under CC BY 4.0." (the repository's README); "The cross-reference data is released under CC BY 4.0 — use it freely, just credit the project." ([its data page](https://crossreferences.org/project/data/)) | 63,667 phrases on 29,056 verses, 305,932 references (336,895 passages, once a reference of two parts counts as two); `tsv/crossreferences_bsb.tsv` 5,181,358 bytes; the tag's zip 15,770,209 bytes (it carries three Bible texts too) | the Berean Standard Bible's own | **a phrase of the verse**, in the Berean Standard Bible's words | **The best.** The Old Testament's English in Lampas is the Berean Standard Bible: 99.4% of its phrases are found word for word. The New Testament's is the Majority Standard Bible: 96.5% (below) |
| **[OpenBible.info's cross-references](https://www.openbible.info/labs/cross-references/)** | "Unless otherwise indicated, all content is licensed under a Creative Commons Attribution License." (the page's foot, linking CC BY 4.0); the file's first line ends `#www.openbible.info CC-BY 2026-12-07`; "This data draws primarily from public-domain sources, especially the Treasury of Scripture Knowledge, which provides most of the data." | 344,799 rows from 29,364 verses; `cross-references.zip` 1,984,227 bytes, 8,303,855 unpacked (the file dated 2026-12-07; the address now serves the one dated 2026-12-14, which the build pins: [How this was measured](#how-this-was-measured)) | the English Standard Version's kind (Romans 16:25-27, 3 John 15) | **a verse**, to a verse or a range (88,150 ranges), each row with a count of votes | Good, and whole: 94.4% of Lampas's 31,097 verses have a row and only five verses it starts from are not Lampas's. But one list a verse, of 10 at the median and up to 97, with nothing to say which words each hangs on |
| **The Treasury of Scripture Knowledge itself**, [CrossWire's SWORD module `TSK`](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=TSK) | "Distribution License: Public Domain"; "five-hundred thousand scripture references and parallel passages by Canne, Browne, Blayney, Scott, and others about 1880" | version 1.4 (2001-12-15), install size 2.73 MB | the King James Version's | a catchword in the King James Version's words ("By whom", "and rejoice") | Poor as it stands: the catchwords are not the words Lampas shows, and the module is ThML in SWORD's packing. It is the root of both rows above, and they have done that work |
| **The World English Bible's own notes**, [eBible.org](https://ebible.org/find/details.php?id=engwebp) | "The World English Bible is in the Public Domain. That means that it is not copyrighted." (the copyright page inside `eng-web_usfm.zip`) | 363 `\x` notes in the whole Bible (zip 3,249,780 bytes) | the World English Bible's | a verse | Too few: almost all are the New Testament naming the verse it quotes (`\xo 1:23 \xt Isaiah 7:14`) |
| **The Berean Standard Bible's own tables**, [berean.bible](https://berean.bible/terms.htm), which Lampas already reads | "All files offered for download via BereanBible.com, OpenBible.com, ... and MajorityBible.com are dedicated to the public domain." | no set of verse cross-references in the tables Lampas reads (`scripts/data/bereanTable.ts`: a heading column and a footnote column, neither a list of references) | Lampas's own | none | Nothing to use |
| Not open, for the record: the references in his picture are the Legacy Standard Bible's own (the Lockman Foundation's system), and the English Standard Version's are Crossway's. The enlarged Treasuries sold with Bible software carry their editors' copyright | n/a | n/a | n/a | n/a | Cannot be used; none was fetched |

Two of these were weighed before for another purpose (`docs/sources/sermon-index.md`, `docs/sources/public-domain-works.md`): the figures here are new, from
today's files.

### The one chosen, and why

**CrossReferences.org's Berean Standard Bible edition is the base, and OpenBible.info's votes say which references of a long list show first.**

- **It is the only open set that hangs a reference on the words.** His picture shows letters at phrases (11a, 11b), not one mark a verse. For Ezra 3:11 the
  data gives four phrases, and the second, "He is good; for His loving devotion to Israel endures forever", lists 1 Chr 16:34, 41; 2 Chr 7:3; Ps 103:17;
  106:1; 107:1; 135:3; 136:1-26; 145:1-11; Jer 33:11; Luke 1:50. His picture's 11b lists 1 Chr 16:34; 2 Chr 5:13; Ps 100:5; 106:1; 107:1; 118:1; Jer 33:11.
- **The phrases are already in the English Lampas shows.** Nobody has to carry King James catchwords across: the maintainers did, verse by verse, and their
  own report counts 14 phrases of 63,667 that do not match their verse.
- **It groups for us.** A verse's 10 passages (the median) come as 2 phrases of 4 or 5 each. That is the answer to "too many" the reader can see the reason
  of.
- **OpenBible.info adds the one thing it lacks, a rank.** 98.3% of its references (300,740 of 305,932) are a row of OpenBible's file with a count of votes,
  because both come from the Treasury.
- **Both licences ask only for credit**, which Lampas gives every source. It is alive: "Complete and in active use across all four translations. Refinement
  is ongoing and released in rolling updates." So the build pins the tag (v2.3) and a later story moves the pin.

**What allows the download.** CrossReferences.org: the licence file in the repository is Creative Commons Attribution 4.0, whose Section 2(a)(1) grants the
right to "reproduce and Share the Licensed Material, in whole or in part; and produce, reproduce, and Share Adapted Material", and the data page offers the
zip of each tag by name. OpenBible.info: the page offers it itself, "Download all the cross-reference data (2 MB .zip)", under the Creative Commons
Attribution License quoted above. What each asks in return (Section 3(a)(1): the creator's name, a notice of the licence, a link, and a word that it was
changed) is the entry each gets in `ATTRIBUTION.md`, shown on About.

### How it maps onto the text Lampas shows

| Lampas's text | What was measured | What the build does |
| --- | --- | --- |
| Old Testament English (the Berean Standard Bible) | 45,220 phrases: 44,931 found word for word in the verse as Lampas holds it (99.36%); 283 are empty in the source (0.63%); 5 differ by a capital or a mark; 1 is on a verse Lampas does not have | found: a letter at the phrase. The rest: the verse's one letter (below) |
| New Testament English (the Majority Standard Bible, the Berean text set on the Byzantine Greek) | 18,447 phrases: 17,804 found word for word (96.51%); 473 not found (2.56%), where the Byzantine text reads otherwise (Matthew 6:12 "as we also have forgiven" against Lampas's "as we also forgive"); 115 empty; 37 differ by a capital or a mark; 18 on verses the Byzantine text lacks | the same. No reference is lost: a phrase not found keeps its list and moves to the verse's one letter |
| Greek and Hebrew | Every phrase that was found has a Greek or Hebrew word under it (100%), because each run of Lampas's English names the words it translates (`e[].g`) | the letter stands before the first Greek or Hebrew word under the phrase. This is Lampas's own step, not the source's |
| The Weave | the Weave is the English run by run | as English |
| The Septuagint (Swete's Greek, Brenton's English) | another text, with its own verses | by the Lampas verse each Septuagint verse answers (`ref`): the verse's one letter, the phrases shown in the list |
| Verse numbers | Of about 595,000 verses referred to, 210 are not in Lampas: Romans 16:25-27 (130; the Byzantine text has the doxology at 14:24-26), Acts 8:37 (46), Acts 24:7 (21), Luke 17:36 (5), Nehemiah 7:68 (4), Acts 15:34 (2), Revelation 12:18 (2; the build's report names no dropped reference to it, and the BSB edition at v2.3 never names it, so these two were counted from OpenBible's rows, which the build reads only for votes; not rechecked). Seven verses with phrases of their own are not in Lampas (Romans 16:25-27, Acts 8:37, 15:34 and 24:7, Nehemiah 7:68) | Romans 16:25-27 becomes 14:24-26, both as a place referred to and as a verse with letters. The others are verses the texts Lampas reads do not have: dropped, and counted in the build's report |
| Jewish verse numbers (Settings > Reading > Verse numbers) | the data is in the English numbering, as Lampas's files are | the list prints a reference through the Reader's own numbering, as the copy row does |
| A reference of two parts | 26,364 references name verses that do not touch ("Ps 33:6,9"), 36 name two chapters ("Rev 12:17; Rev 13:1") | the build makes each run of verses a passage of its own (`Ps 33:6` and `Ps 33:9`), printed in full and read by itself: 336,895 passages in all |

A phrase that stands twice in its verse (961 of them) is taken at its first place, and the second of two like phrases at the next. The source lists a verse's phrases in the King James
Version's order, which is not always the Berean one (Ezra 3:12), so the build puts them in the order they stand.

## A verse, or a phrase

**A phrase, as Logos does, because the chosen data has it.** Each phrase of a verse gets a letter, a, b, c, in the order the phrases stand, starting again
at each verse (his picture: 11a, 11b, 12a). A verse has 2 at the median, 4 or more on one verse in ten, 12 at the most.

**The verse's one letter.** References that cannot be put at a phrase (the source's empty phrases, the phrases the Majority Standard Bible words otherwise,
every reference in a Septuagint chapter) are gathered under one letter that stands straight after the verse number; standing first, it is the a. In the list
they are still their own groups, each with its phrase when it has one.

## Too many

- A verse has 10 passages at the median, 23 on one verse in ten and 101 at the most (OpenBible.info's file: 10, 23 and 97).
- **Grouped by phrase**, they are small: a phrase has 4 at the median and 10 on one in ten. Only 5.0% of phrases have more than 12, and 37 have more than
  30 (Genesis 1:1 "God" has 56).
- **A group shows 12 at most.** For a longer one the 12 with the most votes at OpenBible.info show, and a last chip, `+ 44 more`, opens the rest in place.
- **The order is the source's**, never the votes': the book's own passages first, then the Bible's order, as the Treasury has always printed them. A reader
  finds a psalm where he expects it.
- Nothing is thrown away for a low vote. The votes only choose what stands before `+ more`. (1.0% of OpenBible's rows are at zero or below.)
- No split into Old and New Testament: the phrase is the grouping, and the Bible's order already puts the Old first.

## The letters in the text

```text
 Ezra 3       En|He   ▶  ≡
 Today  New 2  ⁑ 3  [ᵃRefs]
 ----------------------------
 10 When the builders had
 ᵃlaid the foundation of
 the temple of the LORD,
 the ᵇpriests in their
 apparel with ᶜtrumpets,
 and the Levites (the
 ᵈsons of Asaph) with
 cymbals, took their
 positions...
 11 And they ᵃsang
 responsively with praise
 and thanksgiving to the
 LORD: “For ᵇHe is good;
 for His loving devotion
 to Israel endures
 forever.” Then all the
 people gave a ᶜgreat
 shout of praise...
```

- **The look.** A lowercase letter, raised, in the accent colour, in the sans face at about 0.7 of the text's size, semibold. No box, no underline, no
  brackets. It is the one new mark; the phrase itself is not marked until its letter is tapped.
- **Where.** Straight before the first word of its phrase. Lampas's English is drawn in runs of a word or three ("And they sang responsively" is one run);
  where a phrase begins inside a run (it does in about half the Old Testament's and a third of the New's) the run is drawn in two parts with the letter
  between them, and both parts stay the one tappable run they were.
- **It moves no line apart.** A raised letter adds width, never height: the distance from one line to the next is the same with the letters on and off.
  Turning them on or off does re-wrap the text, so the Reader holds the top verse where it is, as it does when the type size changes (`useKeepTopVerse`).
- **Its touch box** is 44 px tall and at least 32 px wide, reaching over the gaps beside it as a raised verse number's does (`src/reader/raisedNumber.ts`),
  and it never reaches into a verse number's own box.
- **Tapped**, the letter is filled (accent behind, the letter in the accent's foreground) and its phrase gets a soft wash, for as long as its group is open
  in the list. The wash is paint behind the words, as the copy mark is (`::highlight`), so nothing moves.
- **A mistap is cheap.** Any letter of a verse opens the same sheet, with all the verse's groups; only which one is open differs.
- **In Greek and in Hebrew** the letter stands before the first word, in that text's order, under the phrase. In a right-to-left line the letter keeps its
  own direction.
- **Where there are none.** The split's dock, the reference card, the Verse view's own text, Memorize and every copy show no letters. They are the
  passage's alone, as the Weave and the variants are.
- **Letters, not numbers,** on purpose: a raised numeral is a footnote in every printed Bible and in his picture. Lampas has no footnote marks today; if it
  gets them, the numerals are free.

## Beside what is already on a verse

| Already there | What it does today | With the letters on |
| --- | --- | --- |
| A word (`src/reader/Tap.tsx`) | a tap opens its sheet; a hold says it | unchanged. A letter is its own button between two words; it takes no tap meant for a word, and a run drawn in two parts opens the same sheet from either |
| A verse number | a tap opens the Verse view; a hold copies; a drag copies a range | unchanged. A hold begins only on a number. The letters are not copied: every copy is made from the data, not from the page. The copy mark washes over them. The tap that ends a hold opens nothing, as today |
| Variants (the dotted underline, the brace `{ … B NA }`, the chip `⁑ 3`) | a tap on a witness opens the variant's sheet; the chip turns Variants on and off | both can be on. A letter stands before its phrase and outside a variant's underline; a brace comes after its words as ever. The two chips stand side by side, `⁑ 3` then `ᵃ Refs` |
| Footnotes | none in the Reader (the Majority Standard Bible's notes feed the variants) | nothing to sit beside; numerals stay free for them |
| A section heading | a hold copies its pericope | no letters in a heading |
| Read aloud | the chips row is hidden; the verse being read is marked | the letters stay as he set them and are never spoken (what is read comes from the data) |
| The Immersive reader | the bars and the chips slide away | the letters stay; the chip comes back with the bars (a scroll up, or two fingers) |
| Turn pages | the text is cut into pages | the letters are part of the line, so turning them on re-pages, as a new type size does |
| The split | a second text or a map in the dock | the passage has letters, the dock has none; the list's sheet opens over both |
| A screen reader | reads a verse word by word | a letter says `Cross-references: He is good…, 11 passages`; the chip hides them all; the Verse view's door (below) reaches the same list with no letters in the text |

## The list

```text
 LORD: “For[b]#He is good;#
 #for His loving devotion##
 #to Israel endures########
 #forever.”# Then all the
+----------------------------+
|            ════            |
| Ezra 3:11            Close |
| b “He is good; for His     |
|   loving devotion to       |
|   Israel endures forever”  |
| (1 Chr 16:34)              |
| (1 Chr 16:41)  (2 Chr 7:3) |
| (Ps 103:17)  (Ps 106:1)    |
| (Ps 107:1)  (Ps 135:3)     |
| (Ps 136:1-26)              |
| (Ps 145:1-11) (Jer 33:11)  |
| (Luke 1:50)                |
| a “sang responsively”   5  |
| c “great shout of pr…”  8  |
| d “foundation of the…”  2  |
| Treasury of Scripture      |
| Knowledge · CrossRefere…   |
+----------------------------+
```

`[b]` is the filled letter, `#` the wash, `( )` a chip.

- **A sheet from the bottom**, as every reference thing in Lampas is: the pill, the verse as its title, `Close` at the right; Back, Escape, a drag down and
  a tap outside close it (`useSheetBack`, `useSheetDrag`). It is as tall as its words, at most six tenths of the screen, and scrolls inside.
- **The verse stays in sight.** If the sheet would cover the tapped phrase the Reader moves the text just enough to show it above the sheet.
- **All the verse's groups are in it**, in the verse's order. The tapped one is open: its phrase in full, then its passages as chips that wrap. The others
  are one line each: the letter, the phrase cut short, how many. A tap opens one and closes the one that was open, and the wash and the filled letter move
  with it.
- **A chip is a passage**, 44 px tall, in short book names (`1 Chr`, `Ps`, `Matt`; the source's own abbreviations), numbered as the Reader numbers.
- **The fold**: `+ 44 more` as the last chip of a group over 12.
- **The credit** at the sheet's foot, one quiet line: `Treasury of Scripture Knowledge · CrossReferences.org`.
- **A second way in, with no letter:** the Verse view's Tools line gains `References · 26` while the setting is On, whether the letters are shown or
  hidden. It opens the same sheet with the first group open. This is also the way for a keyboard and for TalkBack.

## The peek

```text
+----------------------------+
| Psalm 106:1          Close |
| Hallelujah! Give thanks to |
| the LORD, for He is good;  |
| His loving devotion        |
| endures forever.           |
| Berean Standard Bible      |
| [▶ Play]          [Open ›] |
+----------------------------+
| (Ps 106:1)•  (Ps 107:1)    |
| (Ps 135:3)  (Ps 136:1-26)  |
```

**The peek is the card Lampas already has** (`src/markdown/ReferenceCard.tsx`): the one a reference in a tutor's answer, a shared list or a Review
question opens. A chip is its `ReferenceLink`. Nothing new to learn, and nothing new to build for the reading itself:

- the reference in full as the heading (`Psalm 106:1`), `Close`;
- the passage as the Reader would draw it now: his view (English, Weave, Greek or Hebrew), his weave, his type;
- whose text it is (`Berean Standard Bible`), `Play` to hear it, and `Open ›`;
- for an Old Testament passage, `Open in Logos` when Logos is linked; with a licence, the `?` that asks the tutor about it;
- offline, with the chapter not on the phone: 'This passage is not on this phone yet, and you are offline.' and the link to Keep on this phone.

It opens over the sheet, above the chip when there is room (`cardSpot.ts` places it). `Close`, Back, Escape or a tap outside closes the card and leaves the
list, so the next passage is one tap away.

**More than one verse.** A range is shown whole and scrolls inside the card (Psalm 136:1-26). To read around a verse he opens it: the Reader lands with the
verse at the top and the chapter above and below it, and Back brings the list home again.

**Why not the split.** The dock is for something read beside the passage for a while; a cross-reference is a glance, ten times a chapter. On a phone the
dock would halve the page for it and stay after. (A door from the card into the dock is named under [Later](#later).)

## Go there, and the way back

```text
 Psalm 106    En|He   ▶  ≡
 [‹ Ezra 3:11] Today [ᵃRefs]
 ----------------------------
   Give Thanks to the LORD,
   for He Is Good
 1 ᵃHallelujah! ᵇGive thanks
 to the LORD, for ᶜHe is
 good; His loving devotion
 endures forever.
 2 Who can ᵃdescribe the
 mighty acts of the LORD...
```

- **`Open ›`** on the card closes the card and the sheet and opens the Reader on the passage, its first verse at the top (`openAtVerse`, one step of
  history, as the card does everywhere).
- **Back comes home to the list.** The phone's Back returns to Ezra 3 at the place he left, with the sheet open on the group he was in. One more Back closes
  the sheet. This is the Talk sheet's own way of coming back from a place the tutor named (`leaveSheetForTutor` in `src/ui/sheetBack.ts`), used a second
  time, so a study of ten passages is tap, read, Back, tap.
- **The same step, on the screen.** While there is a verse to come home to, the first chip of the row is `‹ Ezra 3:11`. A tap is Back to that verse, however
  far he has read on since (the next chapter, a scroll): it steps history back to the very entry Back would reach, never to a new copy of the page. So the
  chip and Back cannot disagree.
- **A chain unwinds.** From Psalm 106 he may follow a letter there and open again. The chip names the nearest place left behind; each return shows the one
  before it.
- **It goes** when he is home, and with a reload (the trail is the page's memory, like the split's parted place; Back itself still works after a reload).
- **For a keyboard and TalkBack:** `Back to Ezra 3:11` joins the Reader's buttons that show on focus (`src/ReaderControls.tsx`).

## The setting, and the quick switch

```text
 Settings › Reading
 ...
 Variants
   Variants           Off ›
 Cross-references
   Cross-references
   Small letters where
   other passages bear on
   a phrase.
   ( Off )  (•On )
```

```text
 On, shown:    [ᵃRefs] filled
 On, hidden:   [ᵃRefs] dim
 Off:          no chip
```

- **The setting.** Settings > Reading gains a section after Variants, `Cross-references`, with one row of the same name: `Off` (as it starts) and `On`. Its
  hint: 'Small letters where other passages bear on a phrase.' Its help says what a tap does and that the chip hides them.
- **The quick switch is a chip**, as it is for Variants, in the same row and next to it: a raised `a` and `Refs`. One tap hides the letters, one tap shows
  them; filled while they show, dim while they are hidden (`aria-pressed`). A hold opens Settings at the section. It is hidden with the other chips while a
  chapter is read aloud.
- **Two levels, each plain.** The setting says whether Lampas has cross-references at all for this reader; the chip says whether the letters are on the
  page now. With the setting Off there is no chip, no letter, no door, and nothing is fetched. Turning the setting On always shows the letters, whatever
  the chip was left at.
- **Why a chip and not a gesture or the Menu.** A gesture is invisible and the Reader's are spent (two fingers are the Immersive bars, a hold on the title is
  the book order). The Menu is two taps and its rows are places to go. A chip is one tap, shows its own state, and is where he already turns Variants on
  and off.
- **The tutor is told** the setting, as it is told Variants (`src/tutor/knows.ts`, 'screen'): he may ask what the little letters are.

## Offline and data size

- **Shipped with the app, a file a book**: `public/xrefs/<book>.json` for the 66 books and a small `public/xrefs/index.json` (the source, its tag, a
  fingerprint a book), as the sermon index ships (`public/sermons/`). Generated by the build and committed; the downloads stay out of git.
- **Size**, from a trial packing of the real data: 5.7 MB in all (1.8 MB as the server sends it, gzipped), of which the Old Testament is 3.8 MB and the New
  1.8 MB. The largest book is Psalms, 495 KB (152 KB sent); the smallest 2 John, 2.6 KB. The bound the data story holds: under 7.5 MB in all, no book over
  650 KB.
- **Fetched only when it is on.** Opening a chapter with the setting On fetches that book's file once, by its fingerprint; the worker keeps it in the data
  cache beside the chapters (`serveChapter`, a matcher beside `isVersionedSermons` in `src/dataCache.ts`). A reader with the setting Off never pays a byte.
  Nothing is precached at install.
- **Keep on this phone** (Settings > Reading) takes each scope's books' files with its chapters, whatever the setting, as it takes the sermon files: so the
  letters work the first time he turns them on in a plane. The sizes its chips show grow by 1.8 MB (New Testament) and 3.8 MB (Old Testament), and
  `npm run offline:sizes` holds them.
- **Offline**, a list always opens once its book's file is kept. A passage whose chapter is not on the phone says so in the card, as today.
- **Not downloaded on turning it on**, and not one file for the whole Bible: a reader in Ezra should not wait for Psalms, and the chapters themselves come
  book by book.
- No Dexie table and no server: the files are static and the worker's cache is their store.

### The data's shape and its build

`npm run xrefs:build` (`scripts/xrefs-build.ts`), run by hand like the other data builds, not in the gate:

1. fetches the tag's zip and OpenBible.info's zip into `data/raw/xrefs/` unless they are there, and checks each against a pinned sha256
   (`scripts/data/pins.ts`; today's bytes are under [How this was measured](#how-this-was-measured)). OpenBible's file has no versioned address, so a changed
   file stops the build until a Builder moves the pin;
2. reads `tsv/crossreferences_bsb.tsv`, finds each phrase in the verse as `public/data` holds it, and keeps where it starts and ends;
3. maps Romans 16:25-27, drops what Lampas's texts do not have, makes each run of a reference of two parts a passage of its own, and puts a verse's groups
   in the order their phrases stand;
4. joins the votes and marks, in each group over 12, which stand after the fold;
5. writes the 67 files, the same bytes on every run, and prints its counts (phrases found, not found, references dropped).

One book's file, in sketch (the Builder may pack it tighter):

```text
{ "3": { "11": [
  { "p": "sang responsively",
    "at": [0, 9, 17],
    "r": [[1,15,"21"],
          [15,12,"24"],
          [15,12,"40"]] },
  { "p": "He is good; …",
    "at": [5, 0, 61],
    "r": [...],
    "more": [3,7] }
] } }
```

`p` is the phrase; `at` is the run it starts in, the letter's place in that run and the phrase's length (absent for the verse's one letter); `r` the
passages as book, chapter and verses; `more` the passages that stand after the fold.

## Later

Named only, not designed:

- **His own references**: a passage he ties to a verse, kept on the phone, shown as one more group.
- **A note on a reference**: why this passage bears on that one, his or the tutor's.
- **Other sets** beside the Treasury: the Old Testament passages the New quotes, a harmony of the Gospels, and a second set chosen in Settings.
- **The first words of each passage in the list**, so some need no tap.
- **A door from the card into the split**, for a wide screen: the passage beside the passage.
- **Wider in the card**: its paragraph or its pericope, by the copy row's own ends (`src/copy/holdEnds.ts`).
- **The other direction**: which verses point here.
- **Play all** a group aloud, as a shared list has it.

## The alternatives weighed

One mark a verse instead of a letter a phrase lost because the data knows the phrase and his picture shows it, though it survives as the verse's one letter
and as the Verse view's door. OpenBible.info alone lost for the same reason, and because one list of 10 to 97 needs a ranking to be read at all. The
Treasury's own module lost because its catchwords are King James words. A panel under the verse, as Logos draws it, lost to the sheet because it pushes the
text apart under his eyes and Lampas already has one way reference matter arrives. Reading the passage inside the list, by opening a row, lost to the card
because the card is already how a reference is read everywhere else in Lampas, with Play and the tutor on it. The split as the place to peek lost because
it halves a phone's page for a glance. A chip that is always in the row, as the variants chip is, lost to one that the setting brings, because a reader who
wants only English should see nothing new (it is the third of his choices below). A gesture and a Menu row lost to the chip, above. One file for the whole
Bible, or a download on turning it on, lost to a file a book. A new way back of its own lost to history's: the chip and Back are one step.

## Lego pieces

**Partly generic.** The passage part is Lampas's and stays: what a reference is, fetching a chapter, drawing verses in his view and weave, Play, Logos and
the tutor are all inside `ReferenceCard.tsx`, and the letters are inside `VerseText`. Four smaller things under it know nothing of verses and another app
would want them. They are built in a folder of their own, `src/kit/peek/`, which imports nothing from Lampas and no package but React, with its own tests
and a test that fails if a file in it reaches outside (as `pwa-kit/drag-select` began, in `src/kit/drag-select/`). A later story lifts it to pwa-kit.

| Piece | File | What it is | Needs |
| --- | --- | --- | --- |
| `foldByRank` | `fold.ts` | which items of a long list show first: the `limit` with the highest rank, kept in the list's own order | nothing |
| `PeekList` | `PeekList.tsx` | groups, one open at a time, each a wrap of items with a fold; the app draws an item and what a tap on it opens | React |
| `createTrail` | `trail.ts` | the places left behind and how many steps back each is: leave, nearest, arrive; pure | nothing |
| `TrailChip` | `react.tsx` | the chip `‹ label` over a trail | React |

```ts
function foldByRank<T>(items: readonly T[],
  rank: (item: T) => number, limit: number,
): { shown: T[]; folded: T[] };

interface PeekGroup<T> {
  key: string; label: string; items: readonly T[];
  folded?: readonly T[];
}
function PeekList<T>(props: {
  groups: readonly PeekGroup<T>[];
  open: string | null;
  onOpen: (key: string) => void;
  keyOf: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  moreLabel?: (n: number) => string;
}): ReactNode;

interface Trail<P> {
  leave(place: P, at: number): void;  // at: this history entry's number
  nearest(now: number): { place: P; steps: number } | null;
  arrive(now: number): void;          // drops what is not behind any more
}
function createTrail<P>(): Trail<P>;
```

The examples in its README pick rows of a table, not verses. Already a piece, and left where it is until the lift: `src/markdown/cardSpot.ts` (where a card
sits beside what was tapped, 43 lines, no imports).

### Sweep

- **SpellForge** (now Kestrel): no. Its word lists and tests are flat; nothing on a screen names another thing by a short reference.
- **Legend**: not as passages, but the generic half would serve a coin's "see also" (its series, its design: a list, a peek of one coin, go, back) if
  `PeekList` and the trail keep free of the word verse. No such list is on a screen today.
- **sermon-index**: yes, later. A sermon carries one passage today (`ref`, role `text`); when the planned `cited` passages land they are this list, and the
  Sermons sheet's row could peek a sermon's text with the same card now.

## For the Governor

Three choices are his. Each has a recommendation, and the build stories are written for the recommended one.

### G1 Whose references

- **A:** CrossReferences.org's edition on the Berean Standard Bible (the Treasury, phrase by phrase, CC BY 4.0), with OpenBible.info's votes to fold a long
  list (CC BY). Letters at phrases, as in his picture. Two credits on About. A living project by a small team, pinned at a tag.
- **B:** OpenBible.info alone (the Treasury, verse to verse, CC BY). One mark a verse and one list of about ten, ranked by votes. One credit. A site that has
  published this file since 2010.
- **Recommended: A.**

### G2 A letter at each phrase, or one mark a verse

- **A:** a letter at each phrase: he sees which words a list hangs on before he taps. Two letters a verse at the median, four or more on one verse in ten.
- **B:** one mark after each verse number: a quieter page; the phrases show only in the list.
- **Recommended: A,** since the chip takes them all away in one tap and the Verse view's door serves a reader who never wants them in the text.

### G3 When the chip is in the row

- **A:** only once Cross-references is On in Settings; the chip then hides and shows the letters. A reader who never asked sees nothing new.
- **B:** always, dim until tapped, as the variants chip is today: found without a visit to Settings, and one switch instead of two levels, but one more chip
  on every chapter for every reader.
- **Recommended: A.**

## How this was measured

On cloud2, 2026-12-11, with scratch scripts that are not committed. The downloads:

- `https://github.com/CrossReferences-org/bible-cross-references/archive/refs/tags/v2.3.zip`, 15,770,209 bytes, sha256
  `dcde7625a62618aed3f0f068beabeb884b624ba2588eaba5c9076079a70f4f9c`;
- `https://a.openbible.info/data/cross-references.zip`, 1,984,227 bytes, sha256 `ec8144fd34f09d0f4790f1ea13f38a61d3e9d2ac98852343a9f2647c9781d85f` (the file dated 2026-12-07). The address is redated as OpenBible refreshes it: on 2026-12-15 it served the file dated 2026-12-14, 1,983,954 bytes, sha256 `ab02b3c0...40decd8`, which is the build's pin now (`OPENBIBLE_XREFS_SHA256`; docs/data.md 'Cross-references', 'OpenBible's pin'). The figures below were measured on the 2026-12-07 file and on the tag's rows before the build dropped any; the build's own printed counts (docs/data.md 'What the build printed') are the ones to trust: 63,667 rows read of which 7 dropped for verses Lampas lacks, so the New Testament's 18,447 phrases are 18,441 there and the Old Testament's 45,220 are 45,219, and the New Testament's 17,816 placed (96.61%) are more than the 17,804 here, the build leaving the spaces beside a dash out (docs/data.md 'The build', step 5);
- `https://ebible.org/Scriptures/eng-web_usfm.zip`, 3,249,780 bytes (its `\x` notes were counted).

Each phrase of `tsv/crossreferences_bsb.tsv` was looked for in its verse's English as `public/data/<book>/<chapter>.json` holds it (the runs joined by a
space, curly and straight marks counted the same, whole words only). Each reference's first verse was looked up in OpenBible's rows. The sizes are of a
trial packing, one JSON file a book, gzip at level 9. Not measured: the Septuagint chapters (built at deploy, not on this host), and the letters on a real
phone, which no design can: the letters' size and the touch boxes are the first things the demo should judge.

## The build stories

Written as `docs/design/cross-references.plan.json` (`mw file --check` passes it); each story's acceptance criteria name the command that proves them.
Nothing bumps the version by hand: `mw next` raises it at each landing.

| Order | Story | Size | Needs |
| --- | --- | --- | --- |
| 1 | `x1-data`: the build, the 67 files under `public/xrefs/`, `foldByRank`, the credits and the licence rows | L | none |
| 2 | `x2-setting`: the setting, its Settings section, the chip, what the tutor is told, the Help line | L | none |
| 3 | `x3-letters`: the letters in the Reader in every view, the worker's route, the top verse held | L | 1, 2 |
| 4 | `x4-list`: the sheet, `PeekList`, the chips that open the card, the Verse view's door | L | 3 |
| 5 | `x5-back`: Open, Back to the list, the trail and its chip | L | 4 |
| 6 | `x6-offline`: Keep on this phone takes the files; its sizes | S | 1, 3 |
| 7 | `x7-tutor`: the card opened from the list tells the tutor which verse and phrase it came from | S | 4 |
| 8 | `x-demo`: the demo on his phone, with HOW TO CHECK IT | XS | all |

**The licence-table rows** the data story adds to `docs/data.md` 'Sources and licences' (the table the app's Credits rest on; `ATTRIBUTION.md`, shown on
About, gets an entry for each, and `tests/support/credits.ts` gets the rule that every file under `public/xrefs/` is credited to CrossReferences.org):

| Source | Licence | Used for |
| --- | --- | --- |
| CrossReferences.org cross-references, Berean Standard Bible edition, https://github.com/CrossReferences-org/bible-cross-references tag `v2.3`, `tsv/crossreferences_bsb.tsv` | CC BY 4.0, credit CrossReferences.org; derived from the Treasury of Scripture Knowledge (public domain) | every file of `public/xrefs/`: the phrases and their references |
| OpenBible.info cross-references, https://a.openbible.info/data/cross-references.zip (the file dated 2026-12-07) | CC BY 4.0, credit OpenBible.info | the votes that say which references of a group over 12 stand before the fold (`more` in `public/xrefs/<book>.json`); no vote is shipped |

**Lego pieces, a story:** x1 `foldByRank`; x4 `PeekList`; x5 `createTrail` and `TrailChip`; x2, x3, x6 and x7 are app-only (the setting, the letters in
`VerseText`, the offline list and the tutor's facts are Lampas's own).
