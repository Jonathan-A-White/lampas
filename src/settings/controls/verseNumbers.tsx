// The Verse numbers row of Settings > Reading (mw-fnvjof.17.375): Christian | Jewish chips.
import { useSetting } from '../store';
import { verseNumbersSetting } from '../definitions/verseNumbers';
import { ChipRow, RowName, SettingRow } from './SettingRow';
import { draws, type Control } from './types';

export const VerseNumbersControl: Control = ({ row }) => {
  const numbers = useSetting(verseNumbersSetting);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {numbers ? (
        <ChipRow
          name={row.label}
          current={numbers}
          options={[
            ['christian', 'Christian'],
            ['jewish', 'Jewish'],
          ]}
          settingKey="verseNumbers"
        />
      ) : null}
    </SettingRow>
  );
};

export const verseNumbersControlDraws = draws(VerseNumbersControl, 'verseNumbers');
