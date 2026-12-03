// Book order (Settings > Reading, mw-fnvjof.17.385): the order Choose a book lists the Old Testament in. Christian, the default, is Genesis to Malachi as every English Bible has it; Jewish is the
// Tanakh's: Torah, Nevi'im, Ketuvim. It sits beside Verse numbers, and a long press on the Reader's title switches it. The choice is kept where it always was, on this phone (localStorage
// `lampas.otOrder`, src/data/canonOrder.ts), so Choose a book and the seam notes read it without waiting for the settings store: `store` is that place.
import { getOtOrder, setOtOrder, type OtOrder } from '../../data/canonOrder';
import { defineSetting } from '../define';

export const bookOrderSetting = defineSetting<OtOrder>({
  order: 177,
  slot: 127,
  key: 'bookOrder',
  default: 'christian',
  allowed: {
    kind: 'choice',
    values: [
      { value: 'christian', label: 'Christian' },
      { value: 'jewish', label: 'Jewish' },
    ],
  },
  section: 'reading',
  label: 'Book order',
  hint: 'Old Testament in Christian or Jewish order.',
  help: 'The order Choose a book lists the Old Testament in:\n\n- **Christian**: the default, Genesis to Malachi as your Bible has it.\n- **Jewish**: the Hebrew Bible\'s order, in three parts under their headings: the Torah, the Nevi\'im (Prophets) and the Ketuvim (Writings), ending with Chronicles. Choose a book also marks where the parts are stitched together.\n\nThe same 39 books either way; only the order of the list changes. A long press on the book name at the top of the Reader switches it. Verse numbers is a setting of its own.',
  store: { read: async () => getOtOrder(), write: async (value) => setOtOrder(value === 'jewish' ? 'jewish' : 'christian') },
});
