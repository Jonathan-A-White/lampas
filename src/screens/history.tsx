import { defineScreen } from '../nav/screen';
import { HistoryScreen } from '../history/HistoryScreen';

declare module '../nav/screen' {
  interface ScreenNames {
    history: true;
  }
}

export const historyScreen = defineScreen({ name: 'history', render: () => <HistoryScreen /> });
