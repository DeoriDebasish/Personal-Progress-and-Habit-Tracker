import type {D1Database} from '@cloudflare/workers-types';
import {emptyData, isSaveRequest} from '../src/data/types.ts';

/**
 * The part of the tracker that runs at Cloudflare. It keeps the progress in a
 * database and gives it only to devices that are signed in. The pages hold
 * nothing personal, so Cloudflare hands those out without asking here.
 */
export interface Env {
  DB: D1Database;
}

type Route = (request: Request, env: Env) => Promise<Response>;

/** Browsers send it back by themselves. Scripts on a page can't read it. */
const COOKIE = '__Host-progress';
/** The longest a browser keeps a cookie. Every visit starts it anew. */
const COOKIE_DAYS = 400;
const BACKUPS_KEPT = 30;
/** In bytes. The database takes 2 MB in one row, which is more than ten years of progress. */
const LARGEST_BODY = 1_900_000;
const QUARTER_HOUR = 15 * 60;
const TRIES = {fromOneAddress: 10, fromAnywhere: 30};

const routes: Record<string, Route> = {
  'GET /api/progress': read,
  'PUT /api/progress': write,
  'GET /api/lock': lock,
  'POST /api/password': choosePassword,
  'POST /api/sign-in': signIn,
  'POST /api/sign-out': signOut,
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const route = routes[`${request.method} ${new URL(request.url).pathname}`];
    if (!route) return send(404, {error: 'There is nothing here.'});
    if (request.method !== 'GET' && !isFromThisSite(request)) {
      return send(403, {error: 'Only the tracker itself can use this address.'});
    }
    try {
      return await route(request, env);
    } catch (error) {
      console.error(error);
      return send(500, {error: 'Something went wrong. Nothing was changed.'});
    }
  },
};

// Progress

interface Row {
  rev: string;
  data: string;
}

const saved = (env: Env): Promise<Row | null> => env.DB.prepare('SELECT rev, data FROM progress').first<Row>();

async function read(request: Request, env: Env): Promise<Response> {
  const token = await signedIn(request, env);
  if (!token) return locked();
  const row = await saved(env);
  return send(200, row ? inJson(row) : {rev: 'none', data: emptyData}, cookie(token));
}

/** Saves only when the data is still what the device last saw. Otherwise nothing is written and it gets the newer version. */
async function write(request: Request, env: Env): Promise<Response> {
  if (!(await signedIn(request, env))) return locked();
  const body = await readJson(request);
  if (!isSaveRequest(body)) return send(400, {error: 'That is not progress data.'});

  const data = JSON.stringify(body.data);
  const rev = (await fingerprint(data)).slice(0, 16);
  // All of it happens, or none of it.
  const [, result] = await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO backups (day, data) SELECT date(), data FROM progress WHERE rev = ?').bind(body.rev),
    env.DB.prepare(
      `INSERT INTO progress (id, rev, data) VALUES (1, ?1, ?2)
       ON CONFLICT (id) DO UPDATE SET rev = excluded.rev, data = excluded.data WHERE progress.rev = ?3`,
    ).bind(rev, data, body.rev),
    env.DB.prepare('DELETE FROM backups WHERE day NOT IN (SELECT day FROM backups ORDER BY day DESC LIMIT ?)').bind(BACKUPS_KEPT),
  ]);
  if (result.meta.changes) return send(200, {ok: true, rev});
  return send(409, inJson((await saved(env))!, '"ok":false,'));
}

/** The data is in the database as JSON, so it goes out without being read again. */
const inJson = ({rev, data}: Row, more = ''): string => `{${more}"rev":${JSON.stringify(rev)},"data":${data}}`;

// Getting in

/** The first thing a new device asks: how to prove that it knows the password. */
async function lock(_: Request, env: Env): Promise<Response> {
  const row = await env.DB.prepare('SELECT salt FROM password').first<{salt: string}>();
  return send(200, {salt: row?.salt ?? null});
}

/** Works once, with the code from the link. After that there is a password, and the code is gone. */
async function choosePassword(request: Request, env: Env): Promise<Response> {
  const {code, salt, proof} = ((await readJson(request)) ?? {}) as Record<string, unknown>;
  if (!isText(code) || !isText(salt) || !isText(proof)) return send(400, {error: 'Something is missing.'});
  const [result] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO password (id, salt, proof_hash) SELECT 1, ?1, ?2
       WHERE EXISTS (SELECT 1 FROM invitation WHERE code_hash = ?3) AND NOT EXISTS (SELECT 1 FROM password)`,
    ).bind(salt, await fingerprint(proof), await fingerprint(code)),
    env.DB.prepare('DELETE FROM invitation WHERE EXISTS (SELECT 1 FROM password)'),
  ]);
  return result.meta.changes ? welcome(env) : send(403, {error: 'This link was used before.'});
}

async function signIn(request: Request, env: Env): Promise<Response> {
  const {proof} = ((await readJson(request)) ?? {}) as Record<string, unknown>;
  if (!isText(proof)) return send(400, {error: 'Something is missing.'});

  const now = Math.floor(Date.now() / 1000);
  const address = request.headers.get('CF-Connecting-IP') ?? '';
  const tries = await env.DB.prepare(
    'SELECT count(*) AS total, coalesce(sum(address = ?1), 0) AS own FROM wrong_tries WHERE at > ?2',
  )
    .bind(address, now - QUARTER_HOUR)
    .first<{total: number; own: number}>();
  if (tries && (tries.own >= TRIES.fromOneAddress || tries.total >= TRIES.fromAnywhere)) {
    return send(429, {error: 'Too many wrong tries. Wait a quarter of an hour.'});
  }

  const isRight = await env.DB.prepare('SELECT 1 FROM password WHERE proof_hash = ?').bind(await fingerprint(proof)).first();
  if (isRight) return welcome(env);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM wrong_tries WHERE at <= ?').bind(now - QUARTER_HOUR),
    env.DB.prepare('INSERT INTO wrong_tries (at, address) VALUES (?, ?)').bind(now, address),
  ]);
  return send(403, {error: 'That is not the password.'});
}

/** Lets this device in from now on. */
async function welcome(env: Env): Promise<Response> {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare('INSERT INTO devices (token_hash, added_on) VALUES (?, date())').bind(await fingerprint(token)).run();
  return send(200, {ok: true}, cookie(token));
}

async function signOut(request: Request, env: Env): Promise<Response> {
  const token = await signedIn(request, env);
  if (token) await env.DB.prepare('DELETE FROM devices WHERE token_hash = ?').bind(await fingerprint(token)).run();
  return send(200, {ok: true}, cookie('', 0));
}

async function signedIn(request: Request, env: Env): Promise<string | null> {
  const token = request.headers.get('Cookie')?.match(new RegExp(`(?:^|; )${COOKIE}=([0-9a-f]{64})(?:;|$)`))?.[1];
  if (!token) return null;
  const device = await env.DB.prepare('SELECT 1 FROM devices WHERE token_hash = ?').bind(await fingerprint(token)).first();
  return device ? token : null;
}

const cookie = (token: string, days = COOKIE_DAYS): string =>
  `${COOKIE}=${token}; Path=/; Max-Age=${days * 86_400}; Secure; HttpOnly; SameSite=Strict`;

// Small things

const locked = (): Response => send(401, {error: 'This device is not signed in.'});

/** Browsers say which site a request comes from. The laptop's own copy command is not a browser and says nothing. */
function isFromThisSite(request: Request): boolean {
  const origin = request.headers.get('Origin');
  return origin === null || origin === new URL(request.url).origin;
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 200;

async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return null;
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > LARGEST_BODY) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

function send(status: number, body: unknown, setCookie?: string): Response {
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (setCookie) headers.set('Set-Cookie', setCookie);
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {status, headers});
}

const hex = (bytes: Uint8Array): string => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');

async function fingerprint(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}
