// src/sermons/mljSeries.ts — the published series of Martyn Lloyd-Jones, by book and chapter (mw-qtu3zvz.280.22, docs/sermons.md 'The MLJ series table'): a hand-made table so the Sermons sheet's MLJ row can say
// 'Likely' on a chapter a published series covers. It comes from OUTSIDE the Trust's site: the Works section of Wikipedia's 'Martyn Lloyd-Jones' (CC BY-SA 4.0), and the Sermon on the Mount's own page for
// Matthew 5–7. Passage ranges are facts; each entry names the page that states its range. Nothing is read from mljtrust.org, at build, test or run time. An entry whose range no cited page states is not in it
// (docs/sermons.md lists the ones left out). To add a series: add a line here with its source, then run tests/unit/sermons-mlj-series.test.ts.
// Below it is a second, weaker list, MLJ_POSSIBLE (mw-qtu3zvz.280.25, docs/sermons.md 'The MLJ possible list'): chapters a model (Claude Fable 5.2, asked once, 2026-12-01) judges he preached, from what it
// knows of his series and books. It is a model's judgement, NOT a source: no page was read for it and an entry may be wrong, so the row says 'Possibly', never 'Likely'. To move an entry up, cite a page that
// states its range and write it as an MLJ_SERIES line (then delete it here: a chapter is in one list only).
import type { SermonPlace } from './types';

/** One published series: the book, the chapters it covers (inclusive), its title as the source gives it, and the https page that states the range. */
export interface MljSeries {
  book: string;
  from: number;
  to: number;
  title: string;
  source: string;
}

const WIKI = 'https://en.wikipedia.org/wiki/Martyn_Lloyd-Jones';
const SOTM = 'https://en.wikipedia.org/wiki/Sermon_on_the_Mount';

const e = (book: string, from: number, to: number, title: string, source = WIKI): MljSeries => ({ book, from, to, title, source });

/** His published series: Wikipedia's list of his Works, a title's own range for each (Romans 9 and 1 John are not in it, the list gives no range). */
export const MLJ_SERIES: readonly MljSeries[] = [
  e('rom', 1, 1, 'Romans 1: The Gospel of God'),
  e('rom', 2, 3, 'Romans 2:1–3:20: The Righteous Judgment of God'),
  e('rom', 3, 4, 'Romans 3:20–4:25: Atonement and Justification'),
  e('rom', 5, 5, 'Romans 5: Assurance'),
  e('rom', 6, 6, 'Romans 6: The New Man'),
  e('rom', 7, 8, 'Romans 7:1–8:4: The Law: Its Functions and Limits'),
  e('rom', 8, 8, 'Romans 8:5–17: The Sons of God'),
  e('rom', 8, 8, 'Romans 8:17–39: The Final Perseverance of the Saints'),
  e('rom', 10, 10, 'Romans 10: Saving Faith'),
  e('rom', 11, 11, 'Romans 11: To God\'s Glory'),
  e('rom', 12, 12, 'Romans 12: Christian Conduct'),
  e('rom', 13, 13, 'Romans 13: Life in Two Kingdoms'),
  e('rom', 14, 14, 'Romans 14:1–17: Liberty and Conscience'),
  e('eph', 1, 1, 'God\'s Ultimate Purpose (Ephesians 1)'),
  e('eph', 2, 2, 'God\'s Way of Reconciliation (Ephesians 2)'),
  e('eph', 3, 3, 'The Unsearchable Riches of Christ (Ephesians 3)'),
  e('eph', 4, 4, 'Christian Unity (Ephesians 4:1–16)'),
  e('eph', 4, 5, 'Darkness and Light (Ephesians 4:17–5:17)'),
  e('eph', 5, 6, 'Life in the Spirit in Marriage, Home and Work (Ephesians 5:18–6:9)'),
  e('eph', 6, 6, 'The Christian Warfare and The Christian Soldier (Ephesians 6:10–20)'),
  e('act', 1, 3, 'Authentic Christianity: Acts 1–3'),
  e('act', 4, 5, 'Authentic Christianity: Acts 4–5'),
  e('act', 5, 6, 'Authentic Christianity: Acts 5:17–6:8'),
  e('act', 7, 7, 'Authentic Christianity: Acts 7:1–29'),
  e('act', 7, 7, 'Authentic Christianity: Acts 7:30–60'),
  e('act', 8, 8, 'Authentic Christianity: Acts 8:1–35'),
  e('mat', 5, 7, 'Studies in the Sermon on the Mount', SOTM),
  e('jhn', 4, 4, 'Living Water: Studies in John 4'),
  e('jhn', 17, 17, 'The Assurance of Our Salvation: Studies in John 17'),
  e('php', 1, 4, 'The Life of Joy and Peace: An Exposition of Philippians'),
  e('2pe', 1, 3, 'Expository Sermons on 2 Peter'),
  e('hab', 1, 3, 'From Fear to Faith: Studies in the Book of Habakkuk'),
  e('isa', 1, 1, 'God\'s Way Not Ours: Sermons on Isaiah 1:1–18'),
  e('isa', 40, 40, 'The All-Sufficient God: Sermons on Isaiah 40'),
  e('psa', 1, 1, 'True Happiness: An Exposition of Psalm One'),
  e('psa', 51, 51, 'Out of the Depths: Psalm 51'),
  e('psa', 73, 73, 'Faith on Trial: Studies in Psalm 73'),
  e('psa', 107, 107, 'Let Everybody Praise the Lord: An Exposition of Psalm 107'),
];

/** The first published series that covers the chapter of `place` (a verse or a passage is looked up as its chapter), or undefined when none of the table does. */
export function mljSeriesFor(place: SermonPlace): MljSeries | undefined {
  return MLJ_SERIES.find((s) => s.book === place.book && place.chapter >= s.from && place.chapter <= s.to);
}

/** One 'possible' entry: the book, the chapters (inclusive) and a one-line basis, the model's own reason for judging he preached there. It has no source: that is what makes it 'possible'. */
export interface MljPossible {
  book: string;
  from: number;
  to: number;
  basis: string;
}

const p = (book: string, from: number, to: number, basis: string): MljPossible => ({ book, from, to, basis });

const DEPRESSION = 'his 1954 series Spiritual Depression';
const REVIVAL = 'his 1959 sermons on revival';
const DOCTRINES = 'his Friday night doctrine lectures on the last things';

/**
 * Chapters a model judges he preached, beyond the published series above: drafted by Claude Fable 5.2 from its own knowledge on 2026-12-01, nothing looked up, an entry it was not at least fairly sure of
 * left out (docs/sermons.md names the ten it was least sure of and the ones it left out). No chapter here is in MLJ_SERIES (tests/unit/sermons-mlj-series.test.ts).
 */
export const MLJ_POSSIBLE: readonly MljPossible[] = [
  // the Old Testament
  p('gen', 3, 3, 'his evangelistic sermons on Genesis 3 to 12, printed as The Gospel in Genesis'),
  p('gen', 11, 12, 'his evangelistic sermons on Genesis 3 to 12, printed as The Gospel in Genesis'),
  p('gen', 26, 26, `${REVIVAL}, on Isaac digging again the wells (Genesis 26:17–18)`),
  p('exo', 33, 33, `${REVIVAL}, on the prayers of Moses in Exodus 33`),
  p('jos', 4, 4, `${REVIVAL}, on the memorial stones (Joshua 4:21–24)`),
  p('psa', 14, 14, 'his sermons on the Psalms, printed as Seeking the Face of God'),
  p('psa', 27, 27, 'his sermons on the Psalms, printed as Seeking the Face of God'),
  p('psa', 42, 42, `${DEPRESSION}, its first sermon (Psalm 42:5)`),
  p('psa', 84, 84, 'his sermons on the Psalms, printed as Seeking the Face of God'),
  p('isa', 5, 5, 'his sermons on Isaiah 5, printed as A Nation Under Wrath'),
  p('isa', 62, 64, `${REVIVAL}, on the prayers of Isaiah 62 to 64`),
  p('ezk', 36, 36, 'a Sunday evening series on Ezekiel 36, the new heart'),
  p('dan', 9, 9, `${DOCTRINES}, on Daniel 9:24–27`),
  // the New Testament
  p('mat', 11, 11, 'his sermons on Matthew 11, printed as The Heart of the Gospel'),
  p('mat', 14, 14, `${DEPRESSION}, on Peter looking at the waves (Matthew 14:22–33)`),
  p('mat', 20, 20, `${DEPRESSION}, on the labourers in the vineyard (Matthew 20:1–16)`),
  p('mrk', 1, 1, 'his sermons on Mark 1:14–15, printed as The Kingdom of God'),
  p('mrk', 8, 8, `${DEPRESSION}, on men as trees, walking (Mark 8:22–26)`),
  p('mrk', 9, 9, `${REVIVAL}, the first of them (Mark 9:28–29)`),
  p('luk', 1, 1, 'his Christmas sermons on the Magnificat (Luke 1:46–55)'),
  p('luk', 8, 8, `${DEPRESSION}, on 'Where is your faith?' (Luke 8:22–25)`),
  p('jhn', 1, 3, 'his Sunday morning series on John, 1962 to 1968 (John 1 to 4)'),
  p('jhn', 14, 14, 'his sermons on John 14:1–12, printed as Let Not Your Heart Be Troubled'),
  p('rom', 9, 9, 'his Friday night series on Romans, printed as Romans 9: God\'s Sovereign Purpose'),
  p('1co', 2, 2, 'his first sermon at Sandfields, Aberavon, on 1 Corinthians 2:2'),
  p('1co', 15, 15, `${DEPRESSION}, on vain regrets (1 Corinthians 15:8–10)`),
  p('2co', 4, 4, 'his sermon The Acid Test, on 2 Corinthians 4:17–18'),
  p('gal', 4, 4, `${DEPRESSION}, on false teaching (Galatians 4:15)`),
  p('gal', 6, 6, 'his sermons on Galatians 6:14, printed as The Cross'),
  p('col', 1, 1, 'his sermons on Colossians 1, printed as Love So Amazing'),
  p('1ti', 1, 1, `${DEPRESSION}, on 'that one sin' (1 Timothy 1:16)`),
  p('2ti', 1, 1, 'his sermons on 2 Timothy 1:12, printed as I Am Not Ashamed'),
  p('heb', 1, 2, 'his evangelistic sermons from Hebrews, printed as A Merciful and Faithful High Priest'),
  p('heb', 11, 11, 'Saving Faith and Noah Believed God take Hebrews 11 (seen by hand, 2026-12-01)'),
  p('heb', 12, 12, `${DEPRESSION}, on chastening (Hebrews 12:5–11)`),
  p('1pe', 1, 1, `${DEPRESSION}, on trials (1 Peter 1:6–7)`),
  p('1jn', 1, 5, 'his series on 1 John, 1948 to 1950, printed as Life in Christ'),
  p('rev', 20, 20, `${DOCTRINES}, on Revelation 20`),
];

/** The 'possible' entry for the chapter of `place` (a verse or a passage is looked up as its chapter), or undefined when the list has none or a published series covers the chapter: 'Likely' stands over 'Possibly'. */
export function mljPossibleFor(place: SermonPlace): MljPossible | undefined {
  if (mljSeriesFor(place)) return undefined;
  return MLJ_POSSIBLE.find((s) => s.book === place.book && place.chapter >= s.from && place.chapter <= s.to);
}
