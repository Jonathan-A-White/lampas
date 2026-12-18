import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { getGreekPronunciation, getReadSpan, getSpeechRates, getVoice, type PlayTo, type VoiceLanguage } from '../../data/repositories';
import { hasVoice, noVoiceHelp, speaksLanguage, testVoice, useSpeakingKey, useVoices, voiceInUse, voiceKey, VOICE_TEST_KEY, warmVoices } from '../../speech/greek';
import { DEFAULT_RATE, LANGUAGES, RATE_MAX, RATE_MIN, RATE_STEP, type SettableLanguage } from '../../speech/languages';
import { ACCENTS } from '../../speech/accents';
import { setHandsFree } from '../../handsFree/switch';
import { SEND_LOG_LABEL, SENT_ALOUD, sendWhatHandsFreeHeard } from '../../handsFree/sendLog';
import { connectionKind } from '../../speech/connection';
import { pronunciationOf, pronunciationsOf, type GreekPronunciation, type PronunciationLanguage } from '../../speech/pronunciation';
import { PLAY_TOS } from '../../speech/readSpan';
import { bibleVoiceSetting } from '../definitions/bibleVoice';
import { englishAccentSetting } from '../definitions/englishAccent';
import { handsFreeMicSetting } from '../definitions/handsFreeMic';
import { handsFreePauseSetting } from '../definitions/handsFreePause';
import { handsFreeSetting } from '../definitions/handsFree';
import { hebrewPronunciationSetting, pronunciationSeparateSetting, pronunciationSetting } from '../definitions/pronunciation';
import { ipaCourseSetting } from '../definitions/ipaCourse';
import { NO_WIFI_SENSE } from '../definitions/bibleVoice';
import { PRONUNCIATION_FAMILIES } from '../definitions/pronunciation';
import { PHONE_VOICE, writeSetting } from '../registry';
import { getSetting, useSetting } from '../store';
import { ChipRow, OnOff, RowName, SettingRow } from './SettingRow';
import { draws, type Control } from './types';

function ReadSpanChoice({ span }: { span: PlayTo }) {
  return (
    <div role="group" aria-label="Play to" className="inline-flex rounded-xl border border-line p-0.5">
      {PLAY_TOS.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={span === s.id}
          onClick={() => void writeSetting('readSpan', s.id)}
          className={`min-h-12 min-w-12 rounded-lg px-3 text-base font-medium ${span === s.id ? 'bg-accent text-accent-fg' : 'text-fg'}`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

const PHONE_DEFAULT = 'Phone default';

/** A picker of the phone's voices for one language, with the phone's own pick first. */
function VoicePicker({ language, label, lang, saved }: { language: VoiceLanguage; label: string; lang: string; saved: string | null }) {
  const voices = useVoices().filter((v) => speaksLanguage(v, lang));
  // A saved voice the phone no longer lists reads as the phone's default (it is what speak() falls back to).
  const shown = saved && voices.some((v) => voiceKey(v) === saved) ? saved : '';
  const change = (value: string) => writeSetting(`${language}Voice`, value === '' ? PHONE_VOICE : value);
  return (
    <label className="mt-3 block">
      <span className="block text-base font-medium">{label}</span>
      <select
        value={shown}
        onChange={(e) => void change(e.target.value)}
        className="mt-1 min-h-12 w-full rounded-lg border border-line bg-surface px-3 text-base text-fg"
      >
        <option value="">{PHONE_DEFAULT}</option>
        {voices.map((v) => (
          <option key={voiceKey(v)} value={voiceKey(v)}>
            {v.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Under the Greek and the Hebrew voice picker (mw-5r3p30.357, .909): the name of the voice the language is said in now (the one he picked, or the phone's own
 * pick) and Test, which says πατήρ then ἀγάπη in Greek, or שָׁלוֹם in Hebrew, as Tap to hear says a word, so he hears whether the stress falls where the
 * respelling puts it; a second tap stops it. */
function VoiceInUse({ language, saved }: { language: 'greek' | 'hebrew'; saved: string | null }) {
  const name = language === 'greek' ? 'Greek' : 'Hebrew';
  const listed = useVoices();
  const speaking = useSpeakingKey() === VOICE_TEST_KEY;
  const [help, setHelp] = useState<string | null>(null);
  useEffect(() => void warmVoices(), []);
  const voice = voiceInUse(listed, language, saved);
  const none = listed.length > 0 && !voice;
  const test = () => setHelp(testVoice(language) === 'no-voice' ? noVoiceHelp(language) : null);
  return (
    <div data-testid={`${language}-voice-in-use`} className="mt-2">
      <p role="status" className="text-base">
        {voice ? (
          <>
            In use: <span className="font-medium">{voice.name}</span>
          </>
        ) : none || hasVoice(language) === false ? (
          noVoiceHelp(language)
        ) : (
          `In use: the phone’s own ${name} voice`
        )}
      </p>
      {none ? null : (
        <button
          type="button"
          onClick={test}
          aria-label={speaking ? 'Stop the test' : `Test the ${name} voice`}
          className="mt-2 min-h-12 min-w-24 rounded-xl border border-line px-4 text-base font-medium text-fg"
        >
          {speaking ? 'Stop' : 'Test'}
        </button>
      )}
      {help ? <p className="mt-1 text-sm text-muted">{help}</p> : null}
    </div>
  );
}

/** How fast one language is read aloud: a slider from slower to faster, 1 in the middle. It keeps its own value while
 * it is dragged, so the thumb does not wait on the settings store.
 *
 * A touch moves a range input's thumb the moment the finger goes down, before the phone knows the touch is a scroll: a thumb that
 * scrolled Settings from the slider's right end saved 1.5 (mw-5r3p30.146). So while a pointer is on the slider the value is only
 * shown; it is saved when the finger lifts, and a touch that turns into a scroll (pointercancel) puts the speed back as it was. A key
 * press, with no pointer down, saves at once. */
function SpeedSlider({ language, label, saved }: { language: VoiceLanguage; label: string; saved: number }) {
  const [value, setValue] = useState(saved);
  // the speed when the pointer went down, and what the slider shows now: null while no pointer is down
  const touch = useRef<{ before: number; now: number } | null>(null);
  const keep = async (next: number) => {
    setValue(next);
    await writeSetting(`${language}Rate`, next);
  };
  const change = (next: number) => {
    if (touch.current) {
      touch.current.now = next;
      setValue(next);
    } else void keep(next);
  };
  const lift = () => {
    const held = touch.current;
    touch.current = null;
    if (held && held.now !== held.before) void keep(held.now);
  };
  const cancel = () => {
    const held = touch.current;
    touch.current = null;
    if (held) setValue(held.before);
  };
  return (
    <label className="mt-3 block">
      <span className="flex items-baseline justify-between text-base font-medium">
        {label}
        <span aria-hidden="true" className="text-muted">
          {value.toFixed(1)}×{value === DEFAULT_RATE ? ' normal' : ''}
        </span>
      </span>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={`${value.toFixed(1)} times normal`}
        min={RATE_MIN}
        max={RATE_MAX}
        step={RATE_STEP}
        value={value}
        onPointerDown={() => {
          touch.current = { before: value, now: value };
        }}
        onPointerUp={lift}
        onPointerCancel={cancel}
        onBlur={lift}
        onKeyDown={() => {
          touch.current = null;
        }}
        onChange={(e) => change(Number(e.target.value))}
        className="mt-1 block min-h-12 w-full accent-accent"
      />
    </label>
  );
}

/** A list of radio buttons, a label and a note each: the schemes of a language, or the families. */
function ChoiceList({ name, settingKey, chosen, items }: { name: string; settingKey: string; chosen: string; items: readonly { id: string; label: string; note: string }[] }) {
  return (
    <div role="radiogroup" aria-label={name} className="space-y-2">
      {items.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={chosen === p.id}
          aria-labelledby={`${settingKey}-${p.id}`}
          aria-describedby={`${settingKey}-${p.id}-note`}
          onClick={() => void writeSetting(settingKey, p.id)}
          className={`block min-h-12 w-full rounded-xl border px-4 py-2 text-left ${chosen === p.id ? 'border-accent bg-accent/15' : 'border-line'}`}
        >
          <span id={`${settingKey}-${p.id}`} className="block text-base font-medium">
            {p.label}
          </span>
          <span id={`${settingKey}-${p.id}-note`} className="block text-sm text-muted">
            {p.note}
          </span>
        </button>
      ))}
    </div>
  );
}

function PronunciationList({ language, name, chosen }: { language: PronunciationLanguage; name: string; chosen: GreekPronunciation }) {
  return <ChoiceList name={name} settingKey={language === 'he' ? 'hebrewPronunciation' : 'greekPronunciation'} chosen={chosen} items={pronunciationsOf(language)} />;
}

export const ReadSpanControl: Control = ({ row }) => {
  const readSpan = useLiveQuery(getReadSpan, []);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {readSpan ? <ReadSpanChoice span={readSpan} /> : null}
    </SettingRow>
  );
};

/** The language a voice or speed row is for, from its key ('hebrewVoice', 'greekRate'): the entry of LANGUAGES whose id starts it. */
const languageOfRow = (key: string): SettableLanguage => (LANGUAGES.find((l) => key.startsWith(l.id)) ?? LANGUAGES[0]).id;

export const VoiceControl: Control = ({ row }) => {
  const language = languageOfRow(row.key);
  const saved = useLiveQuery(() => getVoice(language), [language]);
  const pronunciation = useLiveQuery(getGreekPronunciation, []);
  // Greek's voices are those of the chosen scheme's language tag; the others' are their language's own
  const lang = language === 'greek' ? pronunciationOf(pronunciation).lang : (LANGUAGES.find((l) => l.id === language)?.lang ?? 'en');
  return (
    <SettingRow row={row}>
      {saved !== undefined ? <VoicePicker language={language} label={row.label} lang={lang} saved={saved} /> : null}
      {saved !== undefined && (language === 'greek' || language === 'hebrew') ? <VoiceInUse language={language} saved={saved} /> : null}
    </SettingRow>
  );
};

export const SpeedControl: Control = ({ row }) => {
  const language = languageOfRow(row.key);
  const rates = useLiveQuery(getSpeechRates, []);
  return (
    <SettingRow row={row}>
      {rates ? <SpeedSlider language={language} label={row.label} saved={rates[language]} /> : null}
      {language === 'english' ? <p className="mt-1 text-sm text-muted">David, the recorded Bible, plays at this speed too.</p> : null}
    </SettingRow>
  );
};

/** The Greek and the Hebrew pronunciation rows: a list of the schemes of the row's language. */
export const PronunciationControl: Control = ({ row }) => {
  const language: PronunciationLanguage = row.key === 'hebrewPronunciation' ? 'he' : 'grc';
  const chosen = useLiveQuery(() => (language === 'he' ? getSetting(hebrewPronunciationSetting) : getGreekPronunciation()), [language]);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {chosen ? <PronunciationList language={language} name={row.label} chosen={chosen} /> : null}
    </SettingRow>
  );
};

/** Pronunciation, the family that sets Greek and Hebrew together (mw-gdcyf98.6). */
export const FamilyControl: Control = ({ row }) => {
  const chosen = useSetting(pronunciationSetting);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {chosen ? <ChoiceList name={row.label} settingKey="pronunciation" chosen={chosen} items={PRONUNCIATION_FAMILIES} /> : null}
    </SettingRow>
  );
};

/** Set each language on its own: On shows the Greek and the Hebrew row, Off the family. */
export const PronunciationSeparateControl: Control = ({ row }) => {
  const current = useSetting(pronunciationSeparateSetting);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {current ? <OnOff name={row.label} current={current} settingKey="pronunciationSeparate" /> : null}
    </SettingRow>
  );
};

/** IPA lesson: whether the Goal screen offers the optional lesson on the IPA sounds, for Greek and for Hebrew (mw-gdcyf98.24). */
export const IpaLessonControl: Control = ({ row }) => {
  const current = useSetting(ipaCourseSetting);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {current ? <OnOff name={row.label} current={current} settingKey="ipaLesson" /> : null}
    </SettingRow>
  );
};

/** The accent the sound hints are said in: one 48 px button a line, so the longest name fits any width, upright or sideways. */
export const EnglishAccentControl: Control = ({ row }) => {
  const accent = useSetting(englishAccentSetting);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {accent ? (
        <div role="group" aria-label={row.label} className="flex flex-col gap-1 rounded-xl border border-line p-0.5">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={accent === a.id}
              onClick={() => void writeSetting('englishAccent', a.id)}
              className={`min-h-12 rounded-lg px-4 text-left text-base font-medium ${accent === a.id ? 'bg-accent text-accent-fg' : 'text-fg'}`}
            >
              {a.label}
            </button>
          ))}
        </div>
      ) : null}
    </SettingRow>
  );
};

/** The Bible voice (mw-82lb97i.6): the recording of David, the recording on Wi-Fi only, or the phone's voice, one 48 px button a line. On a phone that cannot tell Wi-Fi from
 * mobile data (connectionKind() is null) the Wi-Fi choice is not offered and the help ends with one more sentence saying so; a 'Recording on Wi-Fi only' saved all the same
 * (the tutor set it, a restored copy) is still shown as saved, with the other two beside it. */
export const BibleVoiceControl: Control = ({ row }) => {
  const voice = useSetting(bibleVoiceSetting);
  const cannotTell = connectionKind() === null;
  const choices = bibleVoiceSetting.allowed.kind === 'choice' ? bibleVoiceSetting.allowed.values : [];
  const offered = choices.filter((c) => !cannotTell || c.value !== 'msb-david-wifi' || voice === 'msb-david-wifi');
  return (
    <SettingRow row={cannotTell && row.help ? { ...row, help: `${row.help} ${NO_WIFI_SENSE}` } : row}>
      <RowName row={row} />
      {voice ? (
        <div role="group" aria-label={row.label} className="flex flex-col gap-1 rounded-xl border border-line p-0.5">
          {offered.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={voice === c.value}
              onClick={() => void writeSetting('bibleVoice', c.value)}
              className={`min-h-12 rounded-lg px-4 text-left text-base font-medium ${voice === c.value ? 'bg-accent text-accent-fg' : 'text-fg'}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      ) : null}
    </SettingRow>
  );
};

/** What the send of the wake log is doing: nothing yet, sending, sent, or the reason it was not. */
type LogSend = { state: 'idle' | 'sending' | 'sent' } | { state: 'failed'; message: string };

/** Send what Hands-free heard (mw-5r3p30.1231): the wake log of the last two minutes to the makers (src/handsFree/sendLog.ts), then 'Sent' or why not. */
function SendLogButton() {
  const [send, setSend] = useState<LogSend>({ state: 'idle' });
  const go = (): void => {
    setSend({ state: 'sending' });
    sendWhatHandsFreeHeard().then(
      () => setSend({ state: 'sent' }),
      (err: unknown) => setSend({ state: 'failed', message: err instanceof Error ? err.message : 'Something went wrong.' }),
    );
  };
  return (
    <div className="mt-2 flex flex-col gap-1">
      <button type="button" onClick={go} disabled={send.state === 'sending'} className="min-h-12 self-start rounded-lg border border-line px-4 text-base font-medium text-fg">
        {SEND_LOG_LABEL}
      </button>
      <p role="status" className="text-sm text-muted">
        {send.state === 'sending' ? 'Sending…' : send.state === 'sent' ? SENT_ALOUD : send.state === 'failed' ? send.message : ''}
      </p>
    </div>
  );
}

/** Hands-free (mw-rl10piw.5): On | Off, Off to start. A choice goes through src/handsFree/switch.ts, as the three-finger tap does, so it says 'Hands-free on' or 'Hands-free off' aloud.
 * Under it, Send what Hands-free heard (mw-5r3p30.1231). */
export const HandsFreeControl: Control = ({ row }) => {
  const handsFree = useSetting(handsFreeSetting);
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {handsFree ? <OnOff name={row.label} current={handsFree} settingKey="handsFree" onChoose={(value) => void setHandsFree(value === 'on')} /> : null}
      <SendLogButton />
    </SettingRow>
  );
};

/** Pause before it acts (mw-rl10piw.9): 1, 1.5, 2, 3 or 4 seconds of silence end a spoken command. Always drawn: he sets it with Hands-free Off. */
export const HandsFreePauseControl: Control = ({ row }) => {
  const pause = useSetting(handsFreePauseSetting);
  const choices = handsFreePauseSetting.allowed.kind === 'choice' ? handsFreePauseSetting.allowed.values : [];
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {pause ? <ChipRow name={row.label} current={pause} options={choices.map((c) => [c.value, c.label] as const)} settingKey="handsFreePause" /> : null}
    </SettingRow>
  );
};

/** Microphone (mw-fnvjof.17.479): Phone | Car, whose microphone Hands-free listens on. Always drawn: he sets it with Hands-free Off. */
export const HandsFreeMicControl: Control = ({ row }) => {
  const mic = useSetting(handsFreeMicSetting);
  const choices = handsFreeMicSetting.allowed.kind === 'choice' ? handsFreeMicSetting.allowed.values : [];
  return (
    <SettingRow row={row}>
      <RowName row={row} />
      {mic ? <ChipRow name={row.label} current={mic} options={choices.map((c) => [c.value, c.label] as const)} settingKey="handsFreeMic" /> : null}
    </SettingRow>
  );
};

/** The rows each control above draws (src/settings/controls/index.ts gathers them by glob): a new control names its rows here and no list is edited. */
export const readSpanControlDraws = draws(ReadSpanControl, 'readSpan');
export const handsFreeControlDraws = draws(HandsFreeControl, 'handsFree');
export const handsFreePauseControlDraws = draws(HandsFreePauseControl, 'handsFreePause');
export const handsFreeMicControlDraws = draws(HandsFreeMicControl, 'handsFreeMic');
export const bibleVoiceControlDraws = draws(BibleVoiceControl, 'bibleVoice');
export const voiceControlDraws = draws(VoiceControl, 'englishVoice', 'greekVoice', 'hebrewVoice');
export const speedControlDraws = draws(SpeedControl, 'englishRate', 'greekRate', 'hebrewRate');
export const familyControlDraws = draws(FamilyControl, 'pronunciation');
export const pronunciationSeparateControlDraws = draws(PronunciationSeparateControl, 'pronunciationSeparate');
export const pronunciationControlDraws = draws(PronunciationControl, 'greekPronunciation', 'hebrewPronunciation');
export const englishAccentControlDraws = draws(EnglishAccentControl, 'englishAccent');
export const ipaLessonControlDraws = draws(IpaLessonControl, 'ipaLesson');
