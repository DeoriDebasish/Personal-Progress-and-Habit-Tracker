/**
 * Opens a page on which a new password can be chosen, for the first time or
 * when it was forgotten. Every device then has to type the new one. What is
 * tracked stays as it is.
 *
 *   npm run online:password
 *   npm run online:password -- https://progress-tracker.<name>.workers.dev    the first time
 *   npm run online:password -- http://localhost:5298 --local                  the test database
 */
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fingerprint, openInBrowser, readOnline, saveOnline} from './online.ts';

const [address = readOnline().address, ...options] = process.argv.slice(2);
const code = randomBytes(24).toString('base64url');
const key = randomBytes(32).toString('hex');

const sql = [
  'DELETE FROM password',
  'DELETE FROM wrong_tries',
  'DELETE FROM devices',
  'DELETE FROM invitation',
  `INSERT INTO invitation (id, code_hash) VALUES (1, '${fingerprint(code)}')`,
  // This computer, for the copy it keeps.
  `INSERT INTO devices (token_hash, added_on) VALUES ('${fingerprint(key)}', date())`,
].join('; ');

const wrangler = ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'progress-tracker', '--yes', '--command', sql];
execFileSync(process.execPath, [...wrangler, ...(options.length ? options : ['--remote'])], {stdio: ['ignore', 'ignore', 'inherit']});
saveOnline({address, key});
openInBrowser(`${address}/#code=${code}`);
console.log('Choose the new password on the page that just opened.');
