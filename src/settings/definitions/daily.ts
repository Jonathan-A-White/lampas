// Daily (Settings > Daily): which pieces Today holds (Review, Memorize, Plan chapter, Psalms and Proverbs, Devotional; all On to start), which devotional it shows (one of the
// 37 in src/data/daily/devotionals.ts that are On in Your Logos library, or Random among those), and whether each piece has a box he ticks himself (On to start, PROVISIONAL). Today itself
// is a later story (mw-1fwagb.5); these are the settings it reads.
import { readKeptSlots } from '../../data/daily/dailyStore';
import type { DevotionalSlots, SlotSettings } from '../../data/daily/devotionals';
import { ALL_TICKED, DEFAULT_DEVOTIONAL, DEVOTIONALS, NONE_TICKED, RANDOM, tickedDevotionals, tickedText } from '../../data/daily/devotionals';
import { devotionalDraw, setDevotionalDraw } from '../../data/repositories/library';
import { useLiveQuery } from 'dexie-react-hooks';
import { defineSetting, type Allowed, type Dependency, type SectionId } from '../define';
import { derivedValue } from '../row';
import { getSetting } from '../store';

export type DailySwitch = 'on' | 'off';

const ON_OFF = {
  kind: 'choice',
  values: [
    { value: 'on', label: 'On' },
    { value: 'off', label: 'Off' },
  ],
} as const;

const piece = (place: { order: number; slot: number }, key: string, label: string, hint: string, help: string, dependsOn?: Dependency) =>
  defineSetting<DailySwitch>({ ...place, key, default: 'on', allowed: ON_OFF, section: 'daily', label, hint, help, dependsOn });

export const dailyReviewSetting = piece(
  { order: 260, slot: 590 },
  'dailyReview',
  'Review',
  'Today holds your due cards.',
  'Whether Today holds your due words and ideas.',
);

export const dailyMemorizeSetting = piece(
  { order: 270, slot: 600 },
  'dailyMemorize',
  'Memorize',
  'Today holds verses due to recall.',
  'Whether Today holds the verses due to recall.',
);

export const dailyPlanSetting = piece(
  { order: 280, slot: 610 },
  'dailyPlan',
  'Plan chapter',
  "Today holds the plan's chapter.",
  "Whether Today holds the reading plan's chapter, to read in Lampas or listen to in Audible.",
);

export const dailyPsalmsSetting = piece(
  { order: 290, slot: 620 },
  'dailyPsalms',
  'Psalms and Proverbs',
  "Today holds the day's Psalms and Proverbs.",
  "Whether Today holds the day's Psalms and Proverbs.",
);

export const dailyDevotionalSetting = piece(
  { order: 300, slot: 630 },
  'dailyDevotional',
  'Morning devotional',
  'Today holds one.',
  'Whether Today holds a devotional, a book of your Logos library.',
);

export const devotionalSetting = defineSetting<string>({
  order: 310,
  slot: 640,
  key: 'devotional',
  default: DEFAULT_DEVOTIONAL,
  allowed: {
    kind: 'choice',
    values: [{ value: RANDOM, label: 'Random' }, ...DEVOTIONALS.map((d) => ({ value: d.id, label: d.title }))],
  },
  section: 'daily',
  label: 'Which devotional',
  hint: 'The one Today shows, or Random.',
  dependsOn: { key: 'dailyDevotional', shown: (value) => value === 'on' },
  help: `The devotional Today shows, one of the ${DEVOTIONALS.length} in your Logos library; Morning and Evening (${DEFAULT_DEVOTIONAL}) to start.`,
});

/** The key of the dependency the Logos draw hangs from (its value is derived below, row.ts derivedValue): 'on' while Which devotional is Random and the Logos switch is On, since a Logos draw does nothing with Logos Off. */
export const LOGOS_RANDOM_KEY = 'devotional.logosRandom';
export const logosRandom: Dependency = { key: LOGOS_RANDOM_KEY, shown: (value) => value === 'on' };
/** Its value: On while Morning is On, Which devotional is Random, the Logos switch is On and 'Logos devotionals' is On (gathered by src/settings/gather.ts derivedOf, mw-6ww.175.112). */
export const logosRandomValue = derivedValue(LOGOS_RANDOM_KEY, async (_key, setting) => {
  const [morning, which, logos, source] = await Promise.all([setting('dailyDevotional'), setting('devotional'), setting('resource.logos'), setting('devotionalLogos')]);
  return morning !== 'off' && which === RANDOM && logos === 'on' && source !== 'off' ? 'on' : 'off';
});

export const devotionalDrawSetting = defineSetting<string>({
  order: 320,
  slot: 650,
  key: 'devotionalDraw',
  default: ALL_TICKED,
  allowed: {
    kind: 'text',
    valid: (value) => value === ALL_TICKED || value === NONE_TICKED || value.split(',').every((id) => tickedDevotionals(id).length === 1),
    example: `${DEFAULT_DEVOTIONAL},LLS:20.10.2`,
    note: `'${ALL_TICKED}', '${NONE_TICKED}' or Logos ids joined by commas`,
  },
  parse: (raw) => (typeof raw === 'string' && raw !== '' ? tickedText(tickedDevotionals(raw)) : ALL_TICKED),
  // the draw is the devotionals on his shelf (library.ts)
  store: { read: devotionalDraw, write: setDevotionalDraw },
  section: 'daily',
  label: 'In the draw',
  hint: 'The devotionals Random draws from.',
  help: 'Random draws from the devotionals On in Your Logos library; none On shows Morning and Evening.',
  dependsOn: logosRandom,
});

/** Devotional sources (mw-r9xo1pj.4): one On/Off per source of devotionals. Which devotional lists, and Random and Another draw, only from the sources that are On (src/data/daily/devotionals.ts drawPool).
 *  'Logos devotionals' shows only while Logos is On: with Logos Off no Logos devotional is drawn at all. */
export const devotionalLogosSetting = defineSetting<DailySwitch>({
  order: 360,
  slot: 660,
  key: 'devotionalLogos',
  default: 'on',
  allowed: ON_OFF,
  section: 'devotionalSources',
  label: 'Logos devotionals',
  hint: 'Those in Logos.',
  help: 'Whether Which devotional lists, and Random and Another draw, the devotionals that are On in Your Logos library. Off: none of them is listed or drawn. It shows only while Logos is On; with Logos Off none is drawn.',
  dependsOn: { key: 'resource.logos', shown: (value) => value === 'on' },
});

export const dailyTicksSetting = piece(
  { order: 350, slot: 710 },
  'dailyTicks',
  'Tick boxes',
  'Each piece has a tick box.',
  'Whether each Today piece has a box you tick yourself. Off: plain links.',
);

/** The value of Today's devotional that draws another one for the day (any devotional's Logos id names that one). */
export const ANOTHER = 'another';

/**
 * Today's devotional (mw-5r3p30.680): the devotional Today shows on the day, while Which devotional is Random. Not saved as a setting: its value is the day's
 * pick kept by src/data/daily/dailyStore.ts (setDevotionalPick, and pickAnotherDevotional for 'another', the ONE function the Another tap also uses), so it is
 * declared here as the metadata its registry entry and its row are made from, not through defineSetting.
 */
export const todaysDevotionalSetting: {
  key: string;
  section: SectionId;
  label: string;
  hint: string;
  help: string;
  allowed: Allowed;
  dependsOn: Dependency;
} = {
  key: 'todaysDevotional',
  section: 'daily',
  label: "Today's devotional",
  hint: "Today only.",
  help: `The devotional Today shows for the rest of today, while Which devotional is Random: "${ANOTHER}" draws a different one for today (the Another button on Today does the same), and a devotional's Logos resource id shows that one today. It shows only while Which devotional is Random and Logos is On.`,
  allowed: { kind: 'choice', values: [{ value: ANOTHER, label: 'Another' }, ...DEVOTIONALS.map((d) => ({ value: d.id, label: d.title }))] },
  dependsOn: logosRandom,
};

/** THE reader of the Morning slot: today's single devotional as a slot. */
export async function getMorningSlot(): Promise<SlotSettings> {
  const [on, choice, draw] = await Promise.all([getSetting(dailyDevotionalSetting), getSetting(devotionalSetting), getSetting(devotionalDrawSetting)]);
  return { on: on === 'on', choice, draw };
}

/** The Morning slot, live; undefined until it has been read. */
export function useMorningSlot(): SlotSettings | undefined {
  return useLiveQuery(getMorningSlot, []);
}

/** All three slots as they stand: Morning is today's single devotional, Midday and Evening are the kept record (src/data/daily/dailyStore.ts readKeptSlots). */
export async function getSlots(): Promise<DevotionalSlots> {
  const [morning, kept] = await Promise.all([getMorningSlot(), readKeptSlots()]);
  return { morning, ...kept };
}

/** All three slots, live; undefined until they have been read. */
export function useSlots(): DevotionalSlots | undefined {
  return useLiveQuery(getSlots, []);
}
