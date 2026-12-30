/**
 * How a device proves that it knows the password. The password never leaves
 * the device: it is worked through so many rounds that every guess takes a
 * while, and only the result is sent.
 */
const ROUNDS = 600_000;

const SHORTEST = 10;
const EASY = /^\d+$|^(.)\1+$|password|qwerty|12345|abcde|progress.?tracker/i;

/** The message is for the person who typed the password. */
export class Refused extends Error {}

/** What to change about a new password, or nothing when it is fine. */
export function weakness(password: string): string {
  const typed = password.trim();
  if (typed.length < SHORTEST) return `It needs at least ${SHORTEST} characters. Try a few words in a row.`;
  if (EASY.test(typed)) return 'That one is easy to guess. Try a few words in a row.';
  return '';
}

/** The code in a link from Claude. It lets you choose a password, once. */
export const codeInAddress = (): string => new URLSearchParams(window.location.hash.slice(1)).get('code') ?? '';

async function ask(path: string, body?: unknown): Promise<Response> {
  const post = {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)};
  try {
    return await fetch(`/api/${path}`, {...(body !== undefined && post), signal: AbortSignal.timeout(15_000)});
  } catch {
    throw new Refused('No connection right now. Check your internet and try again.');
  }
}

/** Everything that can be wrong besides the password itself. */
function check(response: Response, forbidden: string): void {
  if (response.ok) return;
  if (response.status === 403) throw new Refused(forbidden);
  if (response.status === 429) throw new Refused('Too many wrong tries. Wait 15 minutes, then try again.');
  throw new Refused('That did not work. Try again in a moment.');
}

/** What the password is mixed with, or null while nobody has chosen one yet. */
export async function findSalt(): Promise<string | null> {
  const response = await ask('lock');
  check(response, '');
  return ((await response.json()) as {salt: string | null}).salt;
}

export async function choosePassword(password: string, code: string): Promise<void> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const response = await ask('password', {code, salt, proof: await proofOf(password, salt)});
  check(response, 'This link was used before. Ask Claude for a new one.');
  hasJustChosen = true;
  // The code is used up, so it doesn't have to stay in the address.
  window.history.replaceState(null, '', '#/today');
}

export async function signIn(password: string): Promise<void> {
  const salt = await findSalt();
  const response = await ask('sign-in', {proof: await proofOf(password, salt ?? '')});
  check(response, 'That is not the password. Try again.');
}

export async function signOut(): Promise<void> {
  check(await ask('sign-out', {}), '');
}

let hasJustChosen = false;
/** True once, right after the password was chosen. */
export function isFirstVisit(): boolean {
  const isFirst = hasJustChosen;
  hasJustChosen = false;
  return isFirst;
}

/** Phone keyboards like to add a space, so the ends don't count. */
async function proofOf(password: string, salt: string): Promise<string> {
  const bytes = (text: string) => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey('raw', bytes(password.trim().normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const work = {name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: ROUNDS};
  return hex(new Uint8Array(await crypto.subtle.deriveBits(work, key, 256)));
}

const hex = (bytes: Uint8Array): string => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
