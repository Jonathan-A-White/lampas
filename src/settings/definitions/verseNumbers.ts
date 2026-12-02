// Verse numbers (Settings > Reading, mw-fnvjof.17.375): how an Old Testament verse is numbered. Christian, the default, is Lampas's own (the English Bible's); Jewish is the Hebrew Bible's (the Masoretic
// numbering, src/data/hebrewVerse.ts): Malachi 4:1-6 reads 3:19-24, a Psalm's title counts as verses, Joel 3 is 4. The New Testament and the Septuagint are never renumbered. PROVISIONAL: the Governor confirms the choices.
import { defineSetting } from '../define';

export type VerseNumbers = 'christian' | 'jewish';

export const verseNumbersSetting = defineSetting<VerseNumbers>({
  order: 175,
  slot: 125,
  key: 'verseNumbers',
  default: 'christian',
  allowed: {
    kind: 'choice',
    values: [
      { value: 'christian', label: 'Christian' },
      { value: 'jewish', label: 'Jewish' },
    ],
  },
  section: 'reading',
  label: 'Verse numbers',
  hint: 'Old Testament verses numbered as the English Bible does, or as the Hebrew Bible does.',
  help: 'How an Old Testament verse is numbered:\n\n- **Christian**: the default, the English Bible\'s numbers.\n- **Jewish**: the Hebrew Bible\'s numbers. Where they differ a verse shows its Hebrew number: Malachi 4:1 reads 3:19, Psalm 51:1 reads 3 (the Psalm\'s title is counted), Joel 3 is Joel 4. A chapter keeps its name (Malachi 4) and says "Hebrew numbers" on its place line. Choose a book finds a place you type in these numbers, and Copy and Share name a verse by them; links and the address keep the English numbers. The New Testament is never changed.',
});
