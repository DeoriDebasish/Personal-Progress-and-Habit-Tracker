/**
 * Puts the progress of this computer online, once, when the tracker moves to
 * the internet. It never replaces progress that is there already, and it
 * leaves the file on this computer as it is.
 *
 *   npm run online:move
 */
import {isDeepStrictEqual} from 'node:util';
import {NO_FILE, openDataFile, type Saved} from '../server/dataFile.ts';
import {readOnline} from './online.ts';

const {address, key} = readOnline();

async function ask(change: RequestInit = {}): Promise<Response> {
  const response = await fetch(`${address}/api/progress`, {
    ...change,
    headers: {Cookie: `__Host-progress=${key}`, 'Content-Type': 'application/json'},
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!response) throw new Error('No connection right now.');
  if (response.status === 401) throw new Error('This computer has no access to the tracker online.');
  return response;
}

const online = async (): Promise<Saved> => (await ask()).json();

async function move(): Promise<string> {
  const here = await openDataFile(process.env.PROGRESS_DATA_DIR ?? 'data').read();
  if (here.rev === NO_FILE) throw new Error('There is no progress on this computer yet.');
  if ((await online()).rev !== NO_FILE) throw new Error('There is progress online already.');
  const sent = await ask({method: 'PUT', body: JSON.stringify({rev: NO_FILE, data: here.data})});
  if (!sent.ok) throw new Error(`The tracker online did not take it (${sent.status}).`);
  if (!isDeepStrictEqual((await online()).data, here.data)) throw new Error('It arrived, but it is not the same as on this computer.');
  return 'Your progress is online now, and it is the same as on this computer.';
}

try {
  console.log(await move());
} catch (error) {
  console.log(`Not moved. ${(error as Error).message}`);
  process.exitCode = 1;
}
