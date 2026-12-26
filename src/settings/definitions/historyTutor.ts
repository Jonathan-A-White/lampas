// Tutor may see History (Settings > The tutor > History, mw-fi2wq9i.11; the vault's plans/lampas-history-2026-12-23/design.md 'The tutor may see it, with a switch'): whether the tutor may read History
// when a question needs it (the fact `visited`, src/history/tutorFact.ts). Off, it is told only that his history is off. It is the Governor's choice that it starts On ('A: Yes, with a switch').
import { HISTORY_TUTOR_KEY } from '../../data/toldTurns';
import { defineSetting } from '../define';

export type HistoryTutor = 'on' | 'off';

export const historyTutorSetting = defineSetting<HistoryTutor>({
  ai: true,
  key: HISTORY_TUTOR_KEY,
  default: 'on',
  allowed: {
    kind: 'choice',
    values: [
      { value: 'on', label: 'On' },
      { value: 'off', label: 'Off' },
    ],
  },
  section: 'tutorHistory',
  page: 'tutor',
  sectionTitle: 'History',
  label: 'Tutor may see History',
  hint: 'When you ask, it can look up where you read, when and how long.',
  help: 'On: when you ask, the tutor can look up places in History: each place, its heading, when you were there and how long. Off: it is told only that your history is off. What it has already said in your talks stays in them.',
});
