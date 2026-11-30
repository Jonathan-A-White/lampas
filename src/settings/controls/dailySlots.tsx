// src/settings/controls/dailySlots.tsx — the controls of the Midday and Evening devotional slots (mw-r9xo1pj.21, slice 2 of 3 of mw-r9xo1pj.12): the same controls Morning has (daily.tsx), each over its own slot's record
// (src/data/daily/dailyStore.ts readKeptSlots) and each write through setSlot (src/settings/devotionalSlots.ts), so a slot's change leaves the others as they are. The rows are src/settings/extraRows/devotionalSlots.ts.
import { useLiveQuery } from 'dexie-react-hooks';
import { readKeptSlots, type KeptSlotId } from '../../data/daily/dailyStore';
import { DEVOTIONALS, MORNING_REPHIL_ID, RANDOM, tickedDevotionals, tickedText, type SlotSettings } from '../../data/daily/devotionals';
import { isOffered } from '../../data/owned';
import { ownedResources } from '../../data/repositories';
import { SearchableList } from '../../ui/SearchableList';
import { getSlots, setSlot } from '../devotionalSlots';
import { KEPT_SLOT_IDS, slotKey } from '../extraRows/devotionalSlots';
import { OnOff, RowName, SettingRow } from './SettingRow';
import { BackupPicker, DevotionalPicker, ImportYoutubeHistory, OrderChips } from './daily';
import { draws, type Control } from './types';

/** A kept slot, live; undefined until it has been read. */
const useKeptSlot = (id: KeptSlotId): SlotSettings | undefined => useLiveQuery(async () => (await readKeptSlots())[id], [id]);

/** The slots whose order row is drawn now, Morning's too: only the first of them carries Import YouTube history, since the episodes seen are one list every slot reads. */
const useImportHere = (id: KeptSlotId): boolean => {
  const first = useLiveQuery(async () => {
    const slots = await getSlots();
    return (['morning', ...KEPT_SLOT_IDS] as const).find((at) => slots[at].on && (slots[at].choice === RANDOM || slots[at].choice === MORNING_REPHIL_ID));
  }, []);
  return first === id;
};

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

/** Morning RePhil order of a slot. */
const slotOrder =
  (id: KeptSlotId): Control =>
  function SlotOrder({ row }) {
    const slot = useKeptSlot(id);
    const importHere = useImportHere(id);
    return (
      <SettingRow row={row} details={importHere ? <ImportYoutubeHistory /> : undefined}>
        <RowName row={row} />
        {slot ? <OrderChips name={row.label} current={slot.order} onChoose={(order) => void setSlot(id, { order })} /> : null}
      </SettingRow>
    );
  };

/** When all Morning RePhil are seen, of a slot. */
const slotBackup =
  (id: KeptSlotId): Control =>
  function SlotBackup({ row }) {
    const slot = useKeptSlot(id);
    if (!slot) return null;
    return <BackupPicker row={row} backup={slot.backup} tapKey={`slot:${id}:backup`} onPick={(backup) => void setSlot(id, { backup })} />;
  };

export const middayOnControlDraws = draws(slotOn('midday'), slotKey('midday', 'on'));
export const middayChoiceControlDraws = draws(slotChoice('midday'), slotKey('midday', 'choice'));
export const middayDrawControlDraws = draws(slotDraw('midday'), slotKey('midday', 'draw'));
export const middayOrderControlDraws = draws(slotOrder('midday'), slotKey('midday', 'order'));
export const middayBackupControlDraws = draws(slotBackup('midday'), slotKey('midday', 'backup'));
export const eveningOnControlDraws = draws(slotOn('evening'), slotKey('evening', 'on'));
export const eveningChoiceControlDraws = draws(slotChoice('evening'), slotKey('evening', 'choice'));
export const eveningDrawControlDraws = draws(slotDraw('evening'), slotKey('evening', 'draw'));
export const eveningOrderControlDraws = draws(slotOrder('evening'), slotKey('evening', 'order'));
export const eveningBackupControlDraws = draws(slotBackup('evening'), slotKey('evening', 'backup'));
