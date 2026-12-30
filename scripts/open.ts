/**
 * What Start Progress Tracker does once the tracker is online: it opens the
 * page and brings the copy in the data folder up to date. The copy goes one
 * way only. What is online is never changed from here.
 */
import {isDeepStrictEqual} from 'node:util';
import {openDataFile, type Saved} from '../server/dataFile.ts';
import {isAppData} from '../src/data/types.ts';
import {openInBrowser, readOnline} from './online.ts';

const {address, key} = readOnline();

async function copyToThisComputer(): Promise<string> {
  const response = await fetch(`${address}/api/progress`, {
    headers: {Cookie: `__Host-progress=${key}`},
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!response) return 'No connection right now, so the copy on this computer stays as it was. The tracker still opens.';
  if (response.status === 401) return 'This computer has no access to your progress any more. Ask Claude for a new password.';
  if (!response.ok) return `The copy on this computer could not be updated (${response.status}). The tracker still opens.`;

  const online: Saved = await response.json();
  // An empty tracker never replaces a copy that has something in it.
  if (online.rev === 'none' || !isAppData(online.data)) return '';
  const copy = openDataFile(process.env.PROGRESS_DATA_DIR ?? 'data');
  const {rev, data} = await copy.read();
  if (!isDeepStrictEqual(data, online.data)) await copy.write(rev, online.data);
  return '';
}

console.log('Opening your tracker.');
openInBrowser(address);
console.log('Saving a copy of your progress on this computer.');
const problem = await copyToThisComputer().catch((error: Error) => `The copy could not be saved: ${error.message}`);
if (problem) {
  console.log(`\n${problem}\n`);
  process.exitCode = 1;
}
