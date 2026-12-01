// src/sermons/mljSeries.ts — the published series of Martyn Lloyd-Jones, by book and chapter (mw-qtu3zvz.280.22, docs/sermons.md 'The MLJ series table'): a hand-made table so the Sermons sheet's MLJ row can say
// 'Likely' on a chapter a published series covers. It comes from OUTSIDE the Trust's site: the Works section of Wikipedia's 'Martyn Lloyd-Jones' (CC BY-SA 4.0), and the Sermon on the Mount's own page for
// Matthew 5–7. Passage ranges are facts; each entry names the page that states its range. Nothing is read from mljtrust.org, at build, test or run time. An entry whose range no cited page states is not in it
// (docs/sermons.md lists the ones left out). To add a series: add a line here with its source, then run tests/unit/sermons-mlj-series.test.ts.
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
