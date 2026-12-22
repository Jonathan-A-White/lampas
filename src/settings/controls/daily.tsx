import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { RANDOM, canDrawAnother, devotionalOf, pickableDevotionals, tickedDevotionals } from '../../data/daily/devotionals';
import { useDrawSources } from '../devotionalSources';
import { ownedResources } from '../../data/repositories';
import { openLibrary } from '../../nav/route';
import { oneTap } from '../../ui/settle';
import { SearchableList } from '../../ui/SearchableList';
import { dailyDevotionalSetting, dailyMemorizeSetting, dailyPlanSetting, dailyPsalmsSetting, dailyReviewSetting, dailyTicksSetting, devotionalDrawSetting, devotionalLogosSetting, devotionalSetting, todaysDevotionalSetting, ANOTHER } from '../definitions/daily';
import { settingOf, writeSetting } from '../registry';
import { useSetting } from '../store';
import { OnOff, RowName, SettingRow } from './SettingRow';
import { draws, type Control } from './types';
import type { SettingsRow } from '../rows';

/** One On | Off switch of Settings > Daily: a piece of Today, or its Tick boxes. */
function dailySwitch(def: typeof dailyReviewSetting | typeof devotionalLogosSetting, settingKey: 'dailyReview' | 'dailyMemorize' | 'dailyPlan' | 'dailyPsalms' | 'dailyDevotional' | 'devotionalLogos' | 'dailyTicks', more?: (current: 'on' | 'off') => ReactNode): Control {
  return function DailySwitch({ row }) {
    const current = useSetting(def);
    return (
      <SettingRow row={row}>
        <RowName row={row} />
        {current ? <OnOff name={row.label} current={current} settingKey={settingKey} /> : null}
        {current && more ? more(current) : null}
      </SettingRow>
    );
  };
}

export const DailyReviewControl = dailySwitch(dailyReviewSetting, 'dailyReview');
export const DailyMemorizeControl = dailySwitch(dailyMemorizeSetting, 'dailyMemorize');
export const DailyPlanControl = dailySwitch(dailyPlanSetting, 'dailyPlan');
export const DailyPsalmsControl = dailySwitch(dailyPsalmsSetting, 'dailyPsalms');
export const DailyDevotionalControl = dailySwitch(dailyDevotionalSetting, 'dailyDevotional');
/** Devotional sources (mw-r9xo1pj.4): 'Logos devotionals' On/Off, with how many of Your Logos library are in the draw. */
function LogosDevotionalsCount({ current }: { current: 'on' | 'off' }) {
  const draw = useSetting(devotionalDrawSetting);
  if (draw === undefined) return null;
  const n = tickedDevotionals(draw).length;
  return (
    <p className="pt-1 text-base">
      {current === 'off' ? `${n} ${n === 1 ? 'devotional is' : 'devotionals are'} in Your Logos library, but none is listed or drawn.` : `${n} ${n === 1 ? 'devotional' : 'devotionals'}, the ones that are on in Your Logos library.`}
    </p>
  );
}

export const DevotionalLogosControl = dailySwitch(devotionalLogosSetting, 'devotionalLogos', (current) => <LogosDevotionalsCount current={current} />);
export const DailyTicksControl = dailySwitch(dailyTicksSetting, 'dailyTicks');

/** The picker of one devotional (Which devotional of a slot): Random, or one of the devotionals that are On in Your Logos library (the shelf, mw-rfjjzd.5), in the shared searchable list as a choice of one. The one chosen now is always
 *  listed, though it has been turned Off in the library since, so the picker never hides what Today shows. `draw` is the draw the list is of (the slot's own), `onPick` keeps the choice. */
export function DevotionalPicker({ row, devotional, draw, onPick, tapKey }: { row: SettingsRow; devotional: string; draw: string; onPick: (id: string) => void; tapKey: string }) {
  const owned = useLiveQuery(ownedResources, []);
  const sources = useDrawSources();
  if (owned === undefined || sources === undefined) return null;
  // with Logos Off, or 'Logos devotionals' Off, a Logos book opens nothing: the list is what is chosen now (mw-r9xo1pj.2, mw-r9xo1pj.4)
  const items = [...(sources.logos || devotional === RANDOM ? [{ id: RANDOM, name: 'Random' }] : []), ...pickableDevotionals(tickedDevotionals(draw), devotional, owned, sources).map((d) => ({ id: d.id, name: d.title }))];
  return (
    <SettingRow row={row}>
      <SearchableList
        label={row.label}
        noun="devotional"
        items={items}
        status={devotional === RANDOM ? 'Random: a different one each day' : (devotionalOf(devotional)?.title ?? devotional)}
        rankOf={(id) => (id === devotional ? 0 : id === RANDOM ? 1 : 2)}
        row={(item) => (
          <button
            type="button"
            role="radio"
            aria-checked={item.id === devotional}
            onClick={() => oneTap(`${tapKey}:${item.id}`, () => onPick(item.id))}
            className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left text-base"
          >
            <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line ${item.id === devotional ? 'bg-accent text-accent-fg' : ''}`}>
              {item.id === devotional ? '✓' : ''}
            </span>
            <span className="title-wrap min-w-0 flex-1">{item.name}</span>
          </button>
        )}
      />
    </SettingRow>
  );
}

/** Which devotional (Morning's): the picker over the Morning slot's own settings. */
export const DevotionalControl: Control = ({ row }) => {
  const devotional = useSetting(devotionalSetting);
  const draw = useSetting(devotionalDrawSetting);
  if (devotional === undefined || draw === undefined) return null;
  return <DevotionalPicker row={row} devotional={devotional} draw={draw} tapKey="devotional" onPick={(id) => void writeSetting(devotionalSetting.key, id)} />;
};

/** In the draw: the devotionals Random may show are the ones that are On in Your Logos library, so this says how many and opens the Library's Devotionals page, where they are turned On and Off
 *  (shown only while Random is chosen). */
export const DevotionalDrawControl: Control = ({ row }) => {
  const draw = useSetting(devotionalDrawSetting);
  const sources = useDrawSources();
  if (draw === undefined || sources === undefined) return null;
  const n = tickedDevotionals(draw).length;
  return (
    <SettingRow row={row}>
      <div role="group" aria-label={row.label}>
        <span className="block text-base font-medium">{row.label}</span>
        <p className="pb-1 text-base">
          {n === 0 ? 'No devotional is on, so Random shows Morning and Evening.' : `${n} ${n === 1 ? 'devotional is' : 'devotionals are'} in the draw: the ones that are on in Your Logos library.`}
        </p>
        <button
          type="button"
          onClick={() => openLibrary({ kind: 'devotional' })}
          className="flex min-h-12 items-center rounded-lg border border-line px-4 text-base font-medium text-accent"
        >
          Choose them in Your Logos library
        </button>
      </div>
    </SettingRow>
  );
};

/** Today's devotional: the one Today shows now and Another, which draws a different one for today and leaves Which devotional on Random (the row shows only while it is Random). */
export const TodaysDevotionalControl: Control = ({ row }) => {
  const id = useLiveQuery(async () => String(await settingOf(todaysDevotionalSetting.key)?.read()), []);
  const draw = useSetting(devotionalDrawSetting);
  const sources = useDrawSources();
  if (id === undefined || draw === undefined || sources === undefined) return null;
  const another = canDrawAnother(id, tickedDevotionals(draw), sources);
  return (
    <SettingRow row={row}>
      <div role="group" aria-label={row.label}>
        <span className="block text-base font-medium">{row.label}</span>
        <span className="block pb-1 text-base text-muted">{devotionalOf(id)?.title ?? id}</span>
        {another ? (
          <button
            type="button"
            aria-label="Another devotional for today"
            onClick={() => oneTap('todays-devotional-another', () => void writeSetting(todaysDevotionalSetting.key, ANOTHER))}
            className="flex min-h-12 items-center rounded-lg bg-surface px-3 text-base font-medium text-accent active:bg-line"
          >
            Another
          </button>
        ) : null}
      </div>
    </SettingRow>
  );
};

/** The rows each control above draws (src/settings/controls/index.ts gathers them by glob): a new control names its rows here and no list is edited. */
export const dailyReviewControlDraws = draws(DailyReviewControl, 'dailyReview');
export const dailyMemorizeControlDraws = draws(DailyMemorizeControl, 'dailyMemorize');
export const dailyPlanControlDraws = draws(DailyPlanControl, 'dailyPlan');
export const dailyPsalmsControlDraws = draws(DailyPsalmsControl, 'dailyPsalms');
export const dailyDevotionalControlDraws = draws(DailyDevotionalControl, 'dailyDevotional');
export const devotionalControlDraws = draws(DevotionalControl, 'devotional');
export const devotionalDrawControlDraws = draws(DevotionalDrawControl, 'devotionalDraw');
export const devotionalLogosControlDraws = draws(DevotionalLogosControl, 'devotionalLogos');
export const todaysDevotionalControlDraws = draws(TodaysDevotionalControl, 'todaysDevotional');
export const dailyTicksControlDraws = draws(DailyTicksControl, 'dailyTicks');
