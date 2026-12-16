// The Cross-references row (Settings > Reading > Cross-references, mw-fnvjof.17.428): Off | On. Turning it On also shows the letters, whatever the Reader's Refs chip was left at (setCrossRefs).
import { setCrossRefs } from '../crossRefs';
import { Chips } from '../../ui/Chips';
import { crossRefsSetting, type CrossRefs } from '../definitions/crossRefs';
import { useSetting } from '../store';
import { RowName, SettingRow } from './SettingRow';
import { draws, type Control } from './types';

export const CrossRefsControl: Control = ({ row }) => {
  const crossRefs = useSetting(crossRefsSetting);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {crossRefs ? <Chips name={row.label} current={crossRefs} options={[['off', 'Off'], ['on', 'On']]} onChoose={(value) => void setCrossRefs(value as CrossRefs)} /> : null}
    </SettingRow>
  );
};

export const crossRefsControlDraws = draws(CrossRefsControl, 'crossRefs');
