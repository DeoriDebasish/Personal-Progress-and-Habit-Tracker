import {createHash} from 'node:crypto';
import {copyFile, mkdir, readdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {toDay} from '../src/data/days.ts';
import {type AppData, emptyData, isAppData} from '../src/data/types.ts';

/** The data plus a fingerprint of the file it came from. */
export interface Saved {
  rev: string;
  data: AppData;
}

export type WriteResult = {ok: true; rev: string} | ({ok: false} & Saved);

/** The fingerprint of a file that does not exist yet. */
export const NO_FILE = 'none';

const BACKUPS_KEPT = 30;

/** The file is there, but it does not hold progress data. */
export class UnreadableFile extends Error {}

export function openDataFile(folder: string, now: () => Date = () => new Date()) {
  const file = path.resolve(folder, 'progress.json');
  const backups = path.resolve(folder, 'backups');

  async function read(): Promise<Saved> {
    let text: string;
    try {
      text = await readFile(file, 'utf8');
    } catch (error) {
      if (isMissing(error)) return {rev: NO_FILE, data: emptyData};
      throw error;
    }
    return {rev: fingerprint(text), data: parse(text)};
  }

  /**
   * Saves only when the file is still the one the caller last saw. If it has
   * changed since, nothing is written and the caller gets the newer version.
   * An unreadable file throws before anything is touched.
   */
  async function write(basedOn: string, data: AppData): Promise<WriteResult> {
    const current = await read();
    if (current.rev !== NO_FILE && current.rev !== basedOn) return {ok: false, ...current};
    await mkdir(folder, {recursive: true});
    if (current.rev !== NO_FILE) await backUp();
    const text = `${JSON.stringify(data, null, 2)}\n`;
    // Writing beside the file and renaming means a crash never leaves half a file.
    await writeFile(`${file}.tmp`, text, 'utf8');
    await replace(`${file}.tmp`, file);
    return {ok: true, rev: fingerprint(text)};
  }

  /** Keeps a copy of how the file looked before the first change of each day. */
  async function backUp(): Promise<void> {
    await mkdir(backups, {recursive: true});
    const existing = (await readdir(backups)).filter(name => /^progress-\d{4}-\d\d-\d\d\.json$/.test(name)).sort();
    const todays = `progress-${toDay(now())}.json`;
    if (existing.includes(todays)) return;
    await copyFile(file, path.join(backups, todays));
    const tooOld = [...existing, todays].slice(0, -BACKUPS_KEPT);
    await Promise.all(tooOld.map(name => rm(path.join(backups, name))));
  }

  // One job at a time, so two tabs saving together cannot interleave.
  let queue: Promise<unknown> = Promise.resolve();
  function inTurn<T>(job: () => Promise<T>): Promise<T> {
    const result = queue.then(job);
    queue = result.catch(() => {});
    return result;
  }

  return {
    file,
    backups,
    read: () => inTurn(read),
    write: (basedOn: string, data: AppData) => inTurn(() => write(basedOn, data)),
  };
}

function parse(text: string): AppData {
  let value: unknown;
  try {
    // Notepad can add an invisible mark at the start of a file it saves.
    value = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new UnreadableFile('The file is not valid JSON.');
  }
  if (!isAppData(value)) throw new UnreadableFile('The file does not look like progress data.');
  return value;
}

const fingerprint = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 16);

const isMissing = (error: unknown): boolean => (error as NodeJS.ErrnoException).code === 'ENOENT';

/** Antivirus and sync tools can hold a file for a moment on Windows, so a refusal is retried. */
async function replace(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await rename(from, to);
    } catch (error) {
      const isBusy = ['EPERM', 'EACCES', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '');
      if (!isBusy || attempt === 6) throw error;
      await wait(attempt * 40);
    }
  }
}
