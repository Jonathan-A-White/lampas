# The Septuagint derivation: where every book stands

Written by `npm run lxx:report` (scripts/lxx/report.ts) between the markers below; a second run on the same inputs changes nothing. Method, bar and files:
[lxx-derivation.md](lxx-derivation.md). A book falls short on one or more lines of the bar, and the last column names them. The other 21 books of Swete's file
(the Apocrypha, the Psalms of Solomon, the Odes, 1 Enoch) are not assessed.

<!-- lxx-report:start -->

Derived without a Morpheus cache: none.

Build 507. The bar (`scripts/lxx/bar.ts`): known-answer lemma at least 99% and full parsing at least 98% on each chapter below; no word pending; guesses at most 3% of the book's words; agreement breaks at most 5 per 1,000 words.

The chapter is what ships: a Greek chapter with no word pending and breaks at most 5 per 1,000 of its words, under the known-answer lines and the book's guess line, goes into the annotation file and the app (`npm run lxx:ship`). Shipped chapters shows which.

### The known-answer chapters of this build

second chapter Luk.15: no choices file; Rom.8 used (the known-answer lines are held against the chapters that have a choices file in `data/lxx/known`).

| Chapter | Book hidden | Words | Lemma right | Full parsing right | Pending, no choice | Choices |
| --- | --- | --- | --- | --- | --- | --- |
| Jhn.1 | jhn | 829 | 99.8% | 99.3% | 0 | `lxx/known/jhn-1.tsv`: 154 |
| Rom.8 | rom | 652 | 99.7% | 98.9% | 0 | `lxx/known/rom-8.tsv`: 143 |

### The books

| Book | Words | Layer 1 | Layer 2 | Layer 2a | Layer 3 | Pending | Guesses | Breaks per 1,000 | Second pass differs | Morpheus agreed / differed / unknown | Shipped chapters | Bar |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Genesis (Gen) | 32,635 | 66.3% | 3.1% | 5.1% | 25.5% | 0 | 0.4% | 0.5 | 2.2% of 415 | 6 / 35 / 97 | all | SHIPPABLE |
| Exodus (Exo) | 24,647 | 62.7% | 5.5% | 5.1% | 26.7% | 0 | 0.6% | 0.6 | 3.0% of 329 | 65 / 21 / 72 | all | SHIPPABLE |
| Leviticus (Lev) | 19,042 | 62.2% | 4.6% | 6.7% | 26.5% | 0 | 0.4% | 0.3 | 0.8% of 253 | 37 / 7 / 33 | all | SHIPPABLE |
| Numbers (Num) | 24,973 | 62.5% | 5.3% | 5.4% | 26.9% | 0 | 0.3% | 0.2 | 3.9% of 337 | 22 / 9 / 40 | all | SHIPPABLE |
| Deuteronomy (Deu) | 22,501 | 69.6% | 3.8% | 5.1% | 21.5% | 0 | 0.7% | 0.5 | 3.3% of 242 | 79 / 22 / 62 | all | SHIPPABLE |
| Joshua (Jos) | 14,815 | 64.8% | 4.2% | 5.8% | 25.2% | 0 | 1.3% | 0.3 | 7.0% of 186 | 119 / 15 / 52 | all | SHIPPABLE |
| Judges (Jdg) | 15,570 | 67.8% | 3.7% | 4.5% | 24.0% | 0 | 0.4% | 0.1 | 8.6% of 187 | 7 / 2 / 49 | all | SHIPPABLE |
| Ruth (Rut) | 2,066 | 67.4% | 4.2% | 4.1% | 24.3% | 0 | 0.4% | 1.0 | 0.0% of 25 | 2 / 2 / 5 | all | SHIPPABLE |
| 1 Samuel (1Sa) | 20,044 | 66.6% | 3.5% | 4.7% | 25.2% | 0 | 0.3% | 0.4 | 7.9% of 253 | 1 / 4 / 54 | all | SHIPPABLE |
| 2 Samuel (2Sa) | 17,906 | 66.9% | 3.4% | 5.2% | 24.5% | 0 | 0.2% | 0.2 | 4.1% of 219 | 1 / 5 / 25 | all | SHIPPABLE |
| 1 Kings (1Ki) | 20,436 | 65.3% | 3.3% | 6.0% | 25.3% | 0 | 0.3% | 0.3 | 3.5% of 259 | 3 / 2 / 47 | all | SHIPPABLE |
| 2 Kings (2Ki) | 18,618 | 65.7% | 3.6% | 5.9% | 24.8% | 0 | 0.4% | 0.1 | 6.5% of 231 | 0 / 6 / 64 | 1, 3-25 of 25 | SHIPPABLE |
| 1 Chronicles (1Ch) | 15,967 | 57.7% | 3.2% | 6.2% | 32.8% | 0 | 0.5% | 0.2 | 2.7% of 262 | 0 / 10 / 62 | 1-15, 17-29 of 29 | SHIPPABLE |
| 2 Chronicles (2Ch) | 21,059 | 65.3% | 3.8% | 6.6% | 24.2% | 0 | 0.3% | 0.5 | 3.1% of 255 | 3 / 5 / 62 | all | SHIPPABLE |
| Ezra (Ezr) | 5,332 | 61.3% | 3.2% | 6.9% | 28.6% | 0 | 0.5% | 0.0 | 3.9% of 76 | 0 / 3 / 26 | all | SHIPPABLE |
| Nehemiah (Neh) | 7,336 | 64.3% | 4.2% | 5.7% | 25.8% | 1 | 0.5% | 0.0 | 4.2% of 95 | 5 / 6 / 29 | 1-4, 6-7, 9-11, 13 of 13 | NOT: pending: 1 |
| Esther (Est) | 5,830 | 62.7% | 4.9% | 6.4% | 26.0% | 0 | 0.3% | 0.2 | 3.9% of 76 | 1 / 1 / 15 | all | SHIPPABLE |
| Job (Job) | 13,509 | 63.7% | 5.5% | 2.2% | 28.6% | 0 | 0.5% | 0.4 | 2.6% of 193 | 8 / 7 / 51 | all | SHIPPABLE |
| Psalms (Psa) | 34,615 | 65.2% | 4.8% | 5.4% | 24.6% | 1 | 0.8% | 0.4 | 3.5% of 426 | 101 / 38 / 132 | 1-104, 106-151 of 151 | NOT: pending: 1 |
| Proverbs (Pro) | 11,091 | 61.1% | 6.9% | 2.5% | 29.5% | 0 | 0.2% | 0.3 | 1.2% of 163 | 3 / 1 / 15 | all | SHIPPABLE |
| Ecclesiastes (Ecc) | 4,518 | 64.9% | 3.7% | 4.6% | 26.8% | 0 | 0.1% | 0.0 | 4.9% of 61 | 0 / 0 / 5 | all | SHIPPABLE |
| Song of Solomon (Sol) | 1,994 | 60.5% | 8.9% | 4.0% | 26.6% | 0 | 0.4% | 1.0 | 3.7% of 27 | 0 / 0 / 7 | all | SHIPPABLE |
| Isaiah (Isa) | 26,953 | 66.8% | 4.4% | 4.1% | 24.7% | 0 | 0.6% | 0.6 | 7.5% of 333 | 83 / 13 / 66 | all | SHIPPABLE |
| Jeremiah (Jer) | 28,775 | 68.7% | 4.2% | 4.5% | 22.6% | 0 | 0.2% | 0.3 | 1.8% of 325 | 0 / 3 / 65 | all | SHIPPABLE |
| Lamentations (Lam) | 2,463 | 62.7% | 6.5% | 2.4% | 28.4% | 0 | 0.2% | 0.0 | 2.9% of 35 | 0 / 0 / 4 | all | SHIPPABLE |
| Ezekiel (Eze) | 29,364 | 65.2% | 4.8% | 5.2% | 24.8% | 0 | 0.2% | 0.0 | 4.4% of 365 | 0 / 1 / 59 | all | SHIPPABLE |
| Daniel (Dan) | 10,952 | 65.3% | 4.0% | 6.9% | 23.7% | 0 | 0.3% | 0.0 | 3.1% of 130 | 10 / 2 / 24 | all | SHIPPABLE |
| Hosea (Hos) | 3,915 | 64.3% | 5.3% | 3.9% | 26.5% | 0 | 0.2% | 0.0 | 3.8% of 52 | 1 / 0 / 7 | all | SHIPPABLE |
| Joel (Joe) | 1,573 | 64.4% | 4.8% | 5.7% | 25.1% | 0 | 1.5% | 0.0 | 10.0% of 20 | 19 / 2 / 3 | all | SHIPPABLE |
| Amos (Amo) | 3,200 | 66.6% | 5.7% | 4.5% | 23.3% | 0 | 1.7% | 0.3 | 2.7% of 37 | 46 / 5 / 3 | all | SHIPPABLE |
| Obadiah (Oba) | 456 | 64.0% | 3.1% | 4.6% | 28.3% | 0 | 2.0% | 0.0 | 0.0% of 6 | 6 / 1 / 2 | all | SHIPPABLE |
| Jonah (Jon) | 1,080 | 73.2% | 3.1% | 5.0% | 18.7% | 0 | 0.3% | 0.0 | 10.0% of 10 | 2 / 0 / 1 | all | SHIPPABLE |
| Micah (Mic) | 2,342 | 63.5% | 4.9% | 3.9% | 27.8% | 0 | 2.0% | 0.4 | 6.1% of 33 | 36 / 8 / 3 | all | SHIPPABLE |
| Nahum (Nah) | 931 | 60.6% | 7.8% | 4.6% | 0.0% | 251 | 0.0% | 1.1 | — | 0 / 0 / 0 | none | NOT: pending: 251 |
| Habakkuk (Hab) | 1,090 | 59.9% | 6.6% | 3.7% | 0.0% | 325 | 0.0% | 1.8 | — | 0 / 0 / 0 | none | NOT: pending: 325 |
| Zephaniah (Zep) | 1,223 | 66.6% | 5.0% | 5.6% | 0.0% | 279 | 0.0% | 0.0 | — | 0 / 0 / 0 | none | NOT: pending: 279 |
| Haggai (Hag) | 948 | 65.7% | 3.7% | 7.5% | 0.0% | 219 | 0.0% | 0.0 | — | 0 / 0 / 0 | none | NOT: pending: 219 |
| Zechariah (Zec) | 4,952 | 67.0% | 3.9% | 4.9% | 0.0% | 1,203 | 0.0% | 0.0 | — | 0 / 0 / 0 | none | NOT: pending: 1203 |
| Malachi (Mal) | 1,408 | 68.0% | 4.1% | 3.7% | 0.0% | 340 | 0.0% | 0.0 | — | 0 / 0 / 0 | none | NOT: pending: 340 |

476,129 words in 39 books; 31 SHIPPABLE, 33 with at least one chapter that ships. A book is SHIPPABLE when it fails none of the bar's lines, as a whole; `npm run lxx:release -- --book <code>` writes the rows of its shippable chapters.

<!-- lxx-report:end -->
