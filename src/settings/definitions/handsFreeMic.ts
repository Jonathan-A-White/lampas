// Microphone (Settings > Listening > Reading voices, under Hands-free; mw-fnvjof.17.479): whose microphone Hands-free listens on, for the wake word and for the command. His words:
// "for the hands-free mode in Lampas can we just use the phone microphone I think the issue is it's trying to use the car microphone and it's not hearing anything". Phone to start;
// Car keeps the old way (the car's Bluetooth or hands-free input first). Either way the sound plays to the car. The row is always drawn: he sets it with Hands-free Off. The session
// (src/handsFree/session.ts) reads it each time it lists the inputs, so a change takes effect when the wake next opens.
import { defineSetting } from '../define';

export type HandsFreeMicValue = 'phone' | 'car';

export const handsFreeMicSetting = defineSetting<HandsFreeMicValue>({
  order: 105,
  key: 'handsFreeMic',
  default: 'phone',
  allowed: {
    kind: 'choice',
    values: [
      { value: 'phone', label: 'Phone' },
      { value: 'car', label: 'Car' },
    ],
  },
  section: 'voices',
  label: 'Microphone',
  hint: "Whose microphone Hands-free listens on.",
  help: "Hands-free listens for 'Hey Lampas' and for your command on one microphone:\n\n- **Phone**: the phone's own microphone, even with the car connected. The sound still plays to the car.\n- **Car**: the car's Bluetooth or hands-free microphone, when the phone lists one, as it did before. Choose it if the phone's microphone does not hear you.\n\nA change takes effect when Hands-free next opens its microphone: turn Hands-free off and on.",
});
