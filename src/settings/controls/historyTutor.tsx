// The Tutor may see History row (Settings > The tutor > History, mw-fi2wq9i.11): Off | On, drawn as the other switches are.
import { historyTutorSetting } from '../definitions/historyTutor';
import { useSetting } from '../store';
import { OnOff, RowName, SettingRow } from './SettingRow';
import { draws, type Control } from './types';

export const HistoryTutorControl: Control = ({ row }) => {
  const seen = useSetting(historyTutorSetting);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {seen ? <OnOff name={row.label} current={seen} settingKey="historyTutor" /> : null}
    </SettingRow>
  );
};

export const historyTutorControlDraws = draws(HistoryTutorControl, 'historyTutor');
