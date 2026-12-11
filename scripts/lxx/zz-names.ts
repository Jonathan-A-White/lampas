import { loadInput } from './derive';
import { sweteTokens, bareOf } from './swete';
const input = await loadInput();
const { words } = sweteTokens(input.versification, input.words);
const tally = new Map<string, number>();
for (const w of words) {
  if (/(ειου|ιου)$/.test(bareOf(w.form)) && /^\p{Lu}/u.test(w.form.normalize('NFC')) && /[́̀]/.test(w.form.normalize('NFD').slice(-4))) tally.set(w.form, (tally.get(w.form) ?? 0) + 1);
}
console.log([...tally].sort((a, b) => b[1] - a[1]).map(([f, n]) => `${f}:${n}`).join(' '));
