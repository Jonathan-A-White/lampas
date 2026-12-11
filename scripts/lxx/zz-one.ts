import { loadInput, deriveBook, train, supportOf } from './derive';
import { readMorpheusCache } from './morpheus';
import { applyChoices } from './choices';
import { readChoiceDir } from './choices';
const input = await loadInput();
const trained = train(input);
for (const book of process.argv.slice(2)) {
  const m = readMorpheusCache('data/lxx/morpheus', book);
  const r = deriveBook(input, book, undefined, trained, undefined, m);
  const { choices } = readChoiceDir('data/lxx/choices', `${book}-`);
  const res = applyChoices(r.pending, choices);
  const chosen = new Set(res.chosen.map((w) => w.ref));
  const left = r.pending.filter((w) => choices.has(w.ref) && !chosen.has(w.ref));
  console.log(book, 'choice rows unmatched:', left.length);
  for (const w of left) console.log(w.ref, JSON.stringify(choices.get(w.ref)), w.candidates.slice(0, 3).map((c) => `${c.lemma} ${c.morph} ${supportOf(c)}`));
}
