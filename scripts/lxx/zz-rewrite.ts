import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadInput } from './derive';
import { readTbesgNames } from './tbesg';
import { sweteTokens, bareOf } from './swete';
const write = process.argv[2] === 'write';
const input = await loadInput();
const mark = (s: string) => /[̀́͂]/.test(s.normalize('NFD'));
const lemmas = new Set(readTbesgNames(input.tbesg).filter((n) => !mark(n.lemma)).map((n) => n.lemma.normalize('NFC')));
const forms = new Map(sweteTokens(input.versification, input.words).words.map((w) => [w.ref, w.form]));
let n = 0;
for (const dir of ['data/lxx/choices', 'data/lxx/recheck']) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.tsv'))) {
    const path = `${dir}/${f}`;
    const lines = readFileSync(path, 'utf8').split('\n');
    let changed = false;
    const out = lines.map((line) => {
      const c = line.split('\t');
      const form = forms.get(c[0]);
      if (!form || !lemmas.has((c[2] ?? '').normalize('NFC')) || !c[2] || !mark(form) || bareOf(form) !== bareOf(c[2]) || !/^\p{Lu}/u.test(form.normalize('NFC'))) return line;
      c[2] = form.normalize('NFD').replaceAll('̀', '́').normalize('NFC');
      n++; changed = true;
      console.log(path, c[0], line.split('\t')[2], '->', c[2]);
      return c.join('\t');
    });
    if (changed && write) writeFileSync(path, out.join('\n'));
  }
}
console.log(n);
