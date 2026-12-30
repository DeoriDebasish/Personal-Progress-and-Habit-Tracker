import {mkdir, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {saveHabit} from '../src/data/changes.ts';
import {emptyData} from '../src/data/types.ts';
import {NO_FILE, openDataFile, UnreadableFile} from './dataFile.ts';
import {isFromThisSite} from './dataPlugin.ts';

const withHabit = (name: string) => saveHabit({id: name, name, days: [1]})(emptyData);

let folder: string;
beforeEach(async () => void (folder = await mkdtemp(path.join(tmpdir(), 'progress-'))));
afterEach(() => rm(folder, {recursive: true, force: true}));

describe('data file', () => {
  it('starts empty without creating anything', async () => {
    expect(await openDataFile(folder).read()).toEqual({rev: NO_FILE, data: emptyData});
    expect(await readdir(folder)).toEqual([]);
  });

  it('gives back what was saved, in a folder it makes itself', async () => {
    const file = openDataFile(path.join(folder, 'data'));
    const result = await file.write(NO_FILE, withHabit('Stretch'));
    expect(await openDataFile(path.join(folder, 'data')).read()).toEqual({rev: result.rev, data: withHabit('Stretch')});
    expect(await readdir(path.join(folder, 'data'))).toEqual(['progress.json']);
  });

  it('refuses to save over a newer version', async () => {
    const file = openDataFile(folder);
    const first = await file.write(NO_FILE, withHabit('a'));
    await file.write(first.rev, withHabit('b'));
    expect(await file.write(first.rev, withHabit('c'))).toMatchObject({ok: false, data: withHabit('b')});
    expect((await file.read()).data).toEqual(withHabit('b'));
  });

  it('lets only one of two saves at the same moment through', async () => {
    const file = openDataFile(folder);
    const {rev} = await file.write(NO_FILE, withHabit('a'));
    const results = await Promise.all([file.write(rev, withHabit('b')), file.write(rev, withHabit('c'))]);
    expect(results.map(result => result.ok)).toEqual([true, false]);
  });

  it.each(['{"version": 1, "habits": [', '[]', '{"version": 2}', ''])('never touches a file it cannot read: %s', async text => {
    await writeFile(path.join(folder, 'progress.json'), text);
    const file = openDataFile(folder);
    await expect(file.read()).rejects.toThrow(UnreadableFile);
    await expect(file.write(NO_FILE, withHabit('a'))).rejects.toThrow(UnreadableFile);
    expect(await readFile(path.join(folder, 'progress.json'), 'utf8')).toBe(text);
  });

  it('reads a file that Notepad saved', async () => {
    await writeFile(path.join(folder, 'progress.json'), `\uFEFF${JSON.stringify(withHabit('a'))}`);
    expect((await openDataFile(folder).read()).data).toEqual(withHabit('a'));
  });

  it('keeps one backup a day, from before the first change', async () => {
    let now = new Date(2026, 11, 28, 9);
    const file = openDataFile(folder, () => now);
    let {rev} = await file.write(NO_FILE, withHabit('a'));
    now = new Date(2026, 11, 29, 9);
    ({rev} = await file.write(rev, withHabit('b')));
    await file.write(rev, withHabit('c'));
    expect(await readdir(file.backups)).toEqual(['progress-2026-12-29.json']);
    expect(JSON.parse(await readFile(path.join(file.backups, 'progress-2026-12-29.json'), 'utf8'))).toEqual(withHabit('a'));
  });

  it('keeps the newest 30 backups and leaves other files alone', async () => {
    const backups = path.join(folder, 'backups');
    await mkdir(backups);
    for (let day = 1; day <= 30; day += 1) {
      await writeFile(path.join(backups, `progress-2026-11-${String(day).padStart(2, '0')}.json`), '{}');
    }
    await writeFile(path.join(backups, 'my own copy.json'), '{}');
    const file = openDataFile(folder, () => new Date(2026, 11, 29));
    const {rev} = await file.write(NO_FILE, withHabit('a'));
    await file.write(rev, withHabit('b'));
    const names = await readdir(backups);
    expect(names).toHaveLength(31);
    expect(names).toContain('my own copy.json');
    expect(names).toContain('progress-2026-12-29.json');
    expect(names).not.toContain('progress-2026-11-01.json');
  });
});

describe('who may use the data address', () => {
  const from = (host: string, origin?: string) => isFromThisSite({headers: {host, origin}});

  it('is the tracker itself', () => {
    expect(from('localhost:5210')).toBe(true);
    expect(from('localhost:5210', 'http://localhost:5210')).toBe(true);
    expect(from('[::1]:5210')).toBe(true);
  });

  it('is not another website', () => {
    expect(from('localhost:5210', 'https://example.com')).toBe(false);
    expect(from('localhost:5210', 'http://localhost:3000')).toBe(false);
    expect(from('localhost:5210', 'null')).toBe(false);
    expect(from('evil.example:5210')).toBe(false);
    expect(from('localhost.evil.example')).toBe(false);
  });
});
