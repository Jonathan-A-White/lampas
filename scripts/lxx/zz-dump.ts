import { readdirSync, writeFileSync } from 'node:fs';
import { loadInput, deriveBook, supportOf, train } from './derive';
import { readMorpheusCache, morpheusCacheFile } from './morpheus';
const out = process.argv[2];
const books = process.argv.slice(3);
const input = await loadInput();
const lines: string[] = [];
const trained = train(input);
for (const book of books) {
  const m = readMorpheusCache('data/lxx/morpheus', book);
  const r = deriveBook(input, book, undefined, trained, undefined, m);
  const form = new Map(r.words.map((w) => [w.ref, w.form]));
  for (const w of r.pending) lines.push(`${w.ref} ${form.get(w.ref)}: ` + w.candidates.filter((c) => !c.hidden).map((c) => `${c.lemma} ${c.morph} (${supportOf(c)})`).join(' | '));
}
writeFileSync(out, lines.join('\n') + '\n');
console.log(lines.length);
