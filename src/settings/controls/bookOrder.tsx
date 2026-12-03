// The Book order row of Settings > Reading (mw-fnvjof.17.385): Christian | Jewish chips, and an (i) that opens the blurb on why the two orders differ (src/OtOrderInfo.tsx).
// The order is kept on this phone (src/data/canonOrder.ts), so the row follows it by the bus: a long press on the Reader's title changes it too.
import { useState } from 'react';
import { OtOrderInfo } from '../../OtOrderInfo';
import { useBookOrder } from '../useBookOrder';
import { ChipRow, RowName, SettingRow } from './SettingRow';
import { draws, type Control } from './types';

export const BookOrderControl: Control = ({ row }) => {
  const order = useBookOrder();
  const [info, setInfo] = useState(false);
  return (
    <SettingRow row={row}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <RowName row={row} />
        </div>
        <button
          type="button"
          data-ot-order-info
          aria-label="About the two orders"
          onClick={() => setInfo(true)}
          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center text-accent"
        >
          <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full border border-accent text-sm">
            i
          </span>
        </button>
      </div>
      <ChipRow
        name={row.label}
        current={order}
        options={[
          ['christian', 'Christian'],
          ['jewish', 'Jewish'],
        ]}
        settingKey="bookOrder"
      />
      {info ? <OtOrderInfo onClose={() => setInfo(false)} /> : null}
    </SettingRow>
  );
};

export const bookOrderControlDraws = draws(BookOrderControl, 'bookOrder');
