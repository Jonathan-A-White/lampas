import { defineScreen } from '../nav/screen';
import { HistoryScreen } from '../history/HistoryScreen';

declare module '../nav/screen' {
  interface ScreenNames {
    conversations: true;
  }
}

/** The address Conversations had, which Settings and the links keep: History on Talks (mw-fi2wq9i.9). The same element as History's, so both sides stay as he left them. */
export const conversationsScreen = defineScreen({ name: 'conversations', render: () => <HistoryScreen /> });
