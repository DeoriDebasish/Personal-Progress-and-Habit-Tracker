import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

/** Where the tracker is on the internet, and the key with which this computer gets its copy. */
export interface Online {
  address: string;
  key: string;
}

/** This file decides what Start Progress Tracker opens, so the test database has one of its own. */
const place = process.argv.includes('--local') ? '../.wrangler/online.json' : '../online.json';
const file = process.env.PROGRESS_ONLINE_FILE ?? fileURLToPath(new URL(place, import.meta.url));

export const readOnline = (): Online => JSON.parse(readFileSync(file, 'utf8'));
export const saveOnline = (online: Online): void => writeFileSync(file, `${JSON.stringify(online, null, 2)}\n`);

/** What the database keeps in place of a key or a code. */
export const fingerprint = (text: string): string => createHash('sha256').update(text).digest('hex');

export function openInBrowser(address: string): void {
  if (process.env.PROGRESS_NO_BROWSER) return console.log(address);
  spawn('cmd', ['/c', 'start', '', address], {detached: true, stdio: 'ignore'}).unref();
}
