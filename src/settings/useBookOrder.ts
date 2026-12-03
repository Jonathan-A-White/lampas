// src/settings/useBookOrder.ts — the order the Old Testament is listed in, following every change (mw-fnvjof.17.385). The choice is kept on this phone (src/data/canonOrder.ts), so it is
// read at once; Settings and a long press on the Reader's title save it through setSetting, which tells the bus, and whoever draws the order follows.
import { useEffect, useState } from 'react';
import { getOtOrder, type OtOrder } from '../data/canonOrder';
import { bookOrderSetting } from './definitions/bookOrder';
import { onSetting } from './store';

export function useBookOrder(): OtOrder {
  const [order, setOrder] = useState<OtOrder>(getOtOrder);
  useEffect(() => onSetting(bookOrderSetting, setOrder), []);
  return order;
}
