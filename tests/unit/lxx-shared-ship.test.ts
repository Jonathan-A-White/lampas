// @vitest-environment node
// tests/unit/lxx-shared-ship.test.ts: the helper that gives the Septuagint real-data tests one BASE build and one MODEL build a run (tests/support/lxx-shared-ship.ts, story mw-fnvjof.17.487), proved with a fake build:
// two askers at once cause one build; a build that fails fails every asker with its own error at once; a half-made build is never read; the directory is gone after teardown.
// A build is kept for the next run of the same inputs (mw-fnvjof.17.526): the gate's shards are runs of their own, so the second run reads what the first one made, byte for byte.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import { BUILD_INPUTS, inputsKey, keptShips, makeSharedRoot, shareBuild } from '../support/lxx-shared-ship';
import { HOOK_TIMEOUT_MS } from '../support/timeouts';

const roots: Array<() => void> = [];
const newRoot = (): string => {
  const made = makeSharedRoot();
  roots.push(made.cleanup);
  return made.root;
};
afterEach(() => roots.splice(0).forEach((cleanup) => cleanup()));

/** A gate a build waits at until the test opens it, so the test can ask again while the build is half made. */
const gate = (): { open: () => void; opened: Promise<void> } => {
  let open = (): void => undefined;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { open, opened };
};

describe('the shared Septuagint build', () => {
  it('makes one build for two askers at once, and both read the same directory and the same saved result', async () => {
    const root = newRoot();
    let builds = 0;
    const make = async (dir: string): Promise<{ log: string[] }> => {
      builds++;
      writeFileSync(join(dir, 'gen.json'), '{"ok":true}');
      return { log: ['line one', 'line two'] };
    };
    const [a, b] = await Promise.all([shareBuild(root, 'base', make, { pollMs: 5 }), shareBuild(root, 'base', make, { pollMs: 5 })]);
    expect(builds).toBe(1);
    expect(a.dir).toBe(b.dir);
    expect(a.value).toEqual({ log: ['line one', 'line two'] });
    expect(b.value).toEqual(a.value);
    expect(readFileSync(join(b.dir, 'gen.json'), 'utf8')).toBe('{"ok":true}');
    // a later asker reads it too, without a build
    const c = await shareBuild(root, 'base', make, { pollMs: 5 });
    expect(builds).toBe(1);
    expect(c.value).toEqual(a.value);
  });

  it('keeps the base and the model build apart, one build each', async () => {
    const root = newRoot();
    const made: string[] = [];
    const make = (name: string) => async (): Promise<string> => {
      made.push(name);
      return name;
    };
    const asked = await Promise.all([
      shareBuild(root, 'base', make('base'), { pollMs: 5 }),
      shareBuild(root, 'model', make('model'), { pollMs: 5 }),
      shareBuild(root, 'base', make('base'), { pollMs: 5 }),
      shareBuild(root, 'model', make('model'), { pollMs: 5 }),
    ]);
    expect(asked.map((a) => a.value)).toEqual(['base', 'model', 'base', 'model']);
    expect(made.sort()).toEqual(['base', 'model']);
  });

  it('fails both askers at once with the build\'s own error, and a later asker too, with no second build', async () => {
    const root = newRoot();
    let builds = 0;
    const make = async (): Promise<never> => {
      builds++;
      throw new Error('no book \'exo\' in Swete\'s file');
    };
    const results = await Promise.allSettled([shareBuild(root, 'model', make, { pollMs: 5 }), shareBuild(root, 'model', make, { pollMs: 5 })]);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    for (const r of results) expect((r as PromiseRejectedResult).reason.message).toBe('no book \'exo\' in Swete\'s file');
    await expect(shareBuild(root, 'model', make, { pollMs: 5 })).rejects.toThrow(/no book 'exo' in Swete's file/);
    expect(builds).toBe(1);
  });

  it('never reads a half-made build: the waiter gets nothing until the build is whole', async () => {
    const root = newRoot();
    const hold = gate();
    let began!: () => void;
    const hasBegun = new Promise<void>((resolve) => (began = resolve));
    const builder = shareBuild(
      root,
      'base',
      async (dir) => {
        writeFileSync(join(dir, 'a.json'), 'first half');
        began();
        await hold.opened;
        writeFileSync(join(dir, 'b.json'), 'second half');
        return 'whole';
      },
      { pollMs: 5 },
    );
    await hasBegun;
    // the directory is on the disk and half written, and there is no .done: a second asker waits
    expect(existsSync(join(root, 'base', 'a.json'))).toBe(true);
    expect(existsSync(join(root, 'base.done'))).toBe(false);
    let read: string | undefined;
    const waiter = shareBuild(root, 'base', async () => 'another build', { pollMs: 5 }).then((r) => {
      read = readFileSync(join(r.dir, 'b.json'), 'utf8');
      return r.value;
    });
    // a poll or two of the waiter pass while the build is held: it has read nothing
    await expect.poll(() => existsSync(join(root, 'base.lock'))).toBe(true);
    expect(read).toBeUndefined();
    hold.open();
    expect(await builder).toMatchObject({ value: 'whole' });
    expect(await waiter).toBe('whole');
    expect(read).toBe('second half');
  });

  it('gives a waiter an error at once when the builder\'s process ended with no result, not a hang to the timeout', async () => {
    const root = newRoot();
    // a lock left by a process that is gone: a pid that no process has
    mkdirSync(join(root, 'base.lock'));
    writeFileSync(join(root, 'base.lock', 'pid'), '2147483646');
    await expect(shareBuild(root, 'base', async () => 'never', { pollMs: 5 })).rejects.toThrow(/ended without finishing it/);
  });

  it.skipIf(process.getuid?.() === 0)('leaves the finished build read-only to the tests', async () => {
    const root = newRoot();
    const built = await shareBuild(root, 'base', async (dir) => {
      writeFileSync(join(dir, 'a.json'), 'x');
      return 1;
    });
    expect(() => writeFileSync(join(built.dir, 'a.json'), 'y')).toThrow(/EACCES/);
    expect(() => writeFileSync(join(built.dir, 'new.json'), 'y')).toThrow(/EACCES/);
  });

  it('removes the directory at teardown, a read-only build and a failed one with it', async () => {
    const made = makeSharedRoot();
    await shareBuild(made.root, 'base', async (dir) => {
      writeFileSync(join(dir, 'a.json'), 'x');
      return 1;
    });
    await shareBuild(made.root, 'model', async () => Promise.reject(new Error('boom'))).catch(() => undefined);
    expect(existsSync(made.root)).toBe(true);
    made.cleanup();
    expect(existsSync(made.root)).toBe(false);
  });
});

const scratches: string[] = [];
const scratch = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'lampas-lxx-kept-test-'));
  scratches.push(dir);
  return dir;
};
afterEach(() => scratches.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })), HOOK_TIMEOUT_MS);

const put = (root: string, path: string, text: string): void => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};

/** Every file under a directory: its path from it, and a hash of its bytes. */
const files = (dir: string, from: string = dir): string[] =>
  readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? files(join(dir, e.name), from) : [`${relative(from, join(dir, e.name))} ${createHash('sha256').update(readFileSync(join(dir, e.name))).digest('hex')}`]))
    .sort();

/** A stand-in for the ship: files in folders, as a shipped directory has, and a result. */
const fakeShip = (counter: { builds: number }) => async (dir: string): Promise<{ log: string[] }> => {
  counter.builds++;
  put(dir, 'index.json', '{"books":["gen"]}');
  put(dir, 'gen/1.json', `{"build":${counter.builds}}`);
  put(dir, 'gen/2.json', '[]');
  return { log: ['gen: shipped 1-2 of 2'] };
};

describe('a Septuagint build kept from one run to the next', () => {
  /** One vitest run: a shared root of its own, which its teardown removes. */
  const run = async (kept: string, name: string, make: (dir: string) => Promise<{ log: string[] }>): Promise<{ files: string[]; value: { log: string[] }; made: number; reused: number }> => {
    const root = makeSharedRoot();
    let made = 0;
    let reused = 0;
    try {
      const built = await shareBuild(root.root, name, make, { kept, pollMs: 5, made: () => made++, reused: () => reused++ });
      return { files: files(built.dir), value: built.value, made, reused };
    } finally {
      root.cleanup();
    }
  };

  it('is made by the first run alone, and the second reads the same bytes: one build each of BASE and MODEL', async () => {
    const kept = scratch();
    const counter = { builds: 0 };
    const first = [await run(kept, 'base', fakeShip(counter)), await run(kept, 'model', fakeShip(counter))];
    const second = [await run(kept, 'base', fakeShip(counter)), await run(kept, 'model', fakeShip(counter))];
    expect(counter.builds).toBe(2);
    expect(first.map((r) => [r.made, r.reused])).toEqual([[1, 0], [1, 0]]);
    expect(second.map((r) => [r.made, r.reused])).toEqual([[0, 1], [0, 1]]);
    expect(second.map((r) => r.files)).toEqual(first.map((r) => r.files));
    expect(second.map((r) => r.value)).toEqual(first.map((r) => r.value));
    expect(second[0].files).toHaveLength(3);
  });

  it.skipIf(process.getuid?.() === 0)('is read-only to a run that reads it from the first', async () => {
    const kept = scratch();
    const counter = { builds: 0 };
    await run(kept, 'base', fakeShip(counter));
    const root = makeSharedRoot();
    try {
      const built = await shareBuild(root.root, 'base', fakeShip(counter), { kept });
      expect(() => writeFileSync(join(built.dir, 'gen/1.json'), 'y')).toThrow(/EACCES/);
      expect(() => writeFileSync(join(built.dir, 'gen/new.json'), 'y')).toThrow(/EACCES/);
    } finally {
      root.cleanup();
    }
  });

  it('leaves no read-only folder behind it, so npm ci can remove node_modules', async () => {
    const kept = scratch();
    await run(kept, 'base', fakeShip({ builds: 0 }));
    const readOnly = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? [...((statSync(join(dir, e.name)).mode & 0o200) === 0 ? [join(dir, e.name)] : []), ...readOnly(join(dir, e.name))] : []));
    expect(readOnly(kept)).toEqual([]);
    expect(files(kept).length).toBeGreaterThan(0);
  });

  it('keeps nothing of a build that failed: the next run builds again', async () => {
    const kept = scratch();
    await expect(run(kept, 'base', async () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    const counter = { builds: 0 };
    await run(kept, 'base', fakeShip(counter));
    expect(counter.builds).toBe(1);
  });

  it('is not kept when an input changed while it was built', async () => {
    const kept = scratch();
    const counter = { builds: 0 };
    const root = makeSharedRoot();
    try {
      await shareBuild(root.root, 'base', fakeShip(counter), { kept, unchanged: () => false });
    } finally {
      root.cleanup();
    }
    await run(kept, 'base', fakeShip(counter));
    expect(counter.builds).toBe(2);
  });

  it('drops what was kept for other inputs when a run starts, and keeps what is for its own', () => {
    const base = scratch();
    put(base, 'oldkey/base/value.json', '{}');
    const sources = fakeInputs();
    const mine = keptShips(sources, sources.cwd, base);
    put(mine, 'base/value.json', '{}');
    expect(keptShips(sources, sources.cwd, base)).toBe(mine);
    expect(existsSync(join(mine, 'base/value.json'))).toBe(true);
    expect(existsSync(join(base, 'oldkey'))).toBe(false);
  });
});

/** A made-up checkout with one file in each input, and raw sources and a Morpheus cache beside it. */
function fakeInputs(): { cwd: string; rawDir: string; morpheusDir: string } {
  const cwd = scratch();
  for (const input of BUILD_INPUTS) put(cwd, /\.[a-z]+$/.test(input) ? input : `${input}/a.txt`, input);
  const rawDir = scratch();
  const morpheusDir = scratch();
  put(rawDir, 'lxx/words.csv', 'logos');
  put(morpheusDir, 'm12/gen.tsv', 'form');
  return { cwd, rawDir, morpheusDir };
}

describe('the name of a kept build: a hash of every input', () => {
  const keyOf = (s: ReturnType<typeof fakeInputs>): string => inputsKey(s, s.cwd);

  it('is the same for the same bytes, wherever the Morpheus snapshot was copied to', () => {
    const s = fakeInputs();
    const elsewhere = scratch();
    put(elsewhere, 'm12/gen.tsv', 'form');
    expect(keyOf({ ...s, morpheusDir: elsewhere })).toBe(keyOf(s));
  });

  it('changes when any input file changes, is added or is renamed', () => {
    const s = fakeInputs();
    const all = [...BUILD_INPUTS.map((input) => join(s.cwd, /\.[a-z]+$/.test(input) ? input : `${input}/a.txt`)), join(s.rawDir, 'lxx/words.csv'), join(s.morpheusDir, 'm12/gen.tsv')];
    const seen = new Set([keyOf(s)]);
    const differs = (what: string): void => {
      const key = keyOf(s);
      expect(seen.has(key), what).toBe(false);
      seen.add(key);
    };
    for (const path of all) {
      appendFileSync(path, ' changed');
      differs(`a change to ${path}`);
    }
    for (const dir of [join(s.cwd, 'scripts'), join(s.cwd, 'data/lxx'), s.rawDir, s.morpheusDir]) {
      put(dir, 'new.tsv', '');
      differs(`a new file in ${dir}`);
      renameSync(join(dir, 'new.tsv'), join(dir, 'other.tsv'));
      differs(`a renamed file in ${dir}`);
    }
  });

  it('leaves out the Morpheus cache under data/lxx, which the snapshot stands for', () => {
    const s = fakeInputs();
    const before = keyOf(s);
    put(s.cwd, 'data/lxx/morpheus/m1/gen.tsv', 'an old mapping');
    expect(keyOf(s)).toBe(before);
  });

  // the walk tests/unit/lxx-real-data-watched.test.ts makes, followed through src/ and JSON too: a new import of the ship's from somewhere else would make a stale build possible
  it('holds every file the ship imports, however far', () => {
    const seen = new Set<string>();
    const walk = (file: string): void => {
      if (seen.has(file)) return;
      seen.add(file);
      if (!/\.(?:ts|tsx|mjs|js)$/.test(file)) return;
      const source = readFileSync(file, 'utf8');
      const code = /\.tsx?$/.test(file) ? ts.transpileModule(source, { fileName: file, compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.Preserve } }).outputText : source;
      for (const { fileName: spec } of ts.preProcessFile(code, true, true).importedFiles) {
        if (!spec.startsWith('.')) continue;
        const base = resolve(dirname(file), spec.replace(/\?.*$/, ''));
        const found = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((p) => existsSync(p) && statSync(p).isFile());
        if (!found) throw new Error(`${file} imports ${spec}, which is no file`);
        walk(relative(process.cwd(), found));
      }
    };
    walk('scripts/lxx/ship.ts');
    walk('scripts/lxx/report.ts');
    expect([...seen]).toEqual(expect.arrayContaining(['scripts/data/tvtms.ts', 'src/data/lastVerse.ts']));
    expect([...seen].filter((f) => !BUILD_INPUTS.some((input) => f === input || f.startsWith(`${input}/`)))).toEqual([]);
  });
});
