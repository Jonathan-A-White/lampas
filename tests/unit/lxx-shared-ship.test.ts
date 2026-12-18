// @vitest-environment node
// tests/unit/lxx-shared-ship.test.ts: the helper that gives the Septuagint real-data tests one BASE build and one MODEL build a run (tests/support/lxx-shared-ship.ts, story mw-fnvjof.17.487), proved with a fake build:
// two askers at once cause one build; a build that fails fails every asker with its own error at once; a half-made build is never read; the directory is gone after teardown.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makeSharedRoot, shareBuild } from '../support/lxx-shared-ship';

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
