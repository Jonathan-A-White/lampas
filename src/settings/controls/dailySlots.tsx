// src/settings/controls/dailySlots.tsx — the controls of the Midday and Evening devotional slots (mw-r9xo1pj.21, slice 2 of 3 of mw-r9xo1pj.12): the same controls Morning has (daily.tsx), each over its own slot's record
// (src/data/daily/dailyStore.ts readKeptSlots) and each write through setSlot (src/settings/devotionalSlots.ts), so a slot's change leaves the others as they are. The rows are src/settings/extraRows/devotionalSlots.ts.
import { useLiveQuery } from 'dexie-react-hooks';
import { readKeptSlots, type KeptSlotId } from '../../data/daily/dailyStore';
import { DEVOTIONALS, tickedDevotionals, tickedText, type SlotSettings } from '../../data/daily/devotionals';
import { isOffered } from '../../data/owned';
import { ownedResources } from '../../data/repositories';
import { SearchableList } from '../../ui/SearchableList';
import { setSlot } from '../devotionalSlots';
import { slotKey } from '../extraRows/devotionalSlots';
import { OnOff, RowName, SettingRow } from './SettingRow';
import { DevotionalPicker } from './daily';
import { draws, type Control } from './types';

/** A kept slot, live; undefined until it has been read. */
const useKeptSlot = (id: KeptSlotId): SlotSettings | undefined => useLiveQuery(async () => (await readKeptSlots())[id], [id]);

/** The On | Off switch of a slot. */
const slotOn =
  (id: KeptSlotId): Control =>
  function SlotOn({ row }) {
    const slot = useKeptSlot(id);
    return (
      <SettingRow row={row}>
        <RowName row={row} />
        {slot ? <OnOff name={row.label} current={slot.on ? 'on' : 'off'} settingKey={`slot.${id}.on`} onChoose={(value) => void setSlot(id, { on: value === 'on' })} /> : null}
      </SettingRow>
    );
  };

/** Which devotional of a slot: the shared picker over the slot's own draw and choice. */
const slotChoice =
  (id: KeptSlotId): Control =>
  function SlotChoice({ row }) {
    const slot = useKeptSlot(id);
    if (!slot) return null;
    return <DevotionalPicker row={row} devotional={slot.choice} draw={slot.draw} tapKey={`slot:${id}:choice`} onPick={(choice) => void setSlot(id, { choice })} />;
  };

/** In the draw of a slot: the devotionals Random may show in this slot, each a tick of its own (the Morning slot's follows the shelf, daily.tsx DevotionalDrawControl). */
const slotDraw =
  (id: KeptSlotId): Control =>
  function SlotDraw({ row }) {
    const slot = useKeptSlot(id);
    const owned = useLiveQuery(ownedResources, []);
    if (!slot || owned === undefined) return null;
    const ticked = tickedDevotionals(slot.draw);
    const items = DEVOTIONALS.filter((d) => ticked.includes(d.id) || isOffered(d.id, owned)).map((d) => ({ id: d.id, name: d.title }));
    const toggle = (devotional: string): void => {
      const next = ticked.includes(devotional) ? ticked.filter((t) => t !== devotional) : [...ticked, devotional];
      void setSlot(id, { draw: tickedText(next) });
    };
    return (
      <SettingRow row={row}>
        <SearchableList
          label={row.label}
          noun="devotional"
          items={items}
          ticked={ticked}
          onToggle={toggle}
          status={ticked.length === 0 ? 'None ticked: Random shows Morning and Evening' : `${ticked.length} ticked`}
        />
      </SettingRow>
    );
  };

export const middayOnControlDraws = draws(slotOn('midday'), slotKey('midday', 'on'));
export const middayChoiceControlDraws = draws(slotChoice('midday'), slotKey('midday', 'choice'));
export const middayDrawControlDraws = draws(slotDraw('midday'), slotKey('midday', 'draw'));
export const eveningOnControlDraws = draws(slotOn('evening'), slotKey('evening', 'on'));
export const eveningChoiceControlDraws = draws(slotChoice('evening'), slotKey('evening', 'choice'));
export const eveningDrawControlDraws = draws(slotDraw('evening'), slotKey('evening', 'draw'));
