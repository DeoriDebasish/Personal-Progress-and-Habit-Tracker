import {readFile} from 'node:fs/promises';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import {getPlatformProxy} from 'wrangler';
import {saveHabit} from '../src/data/changes.ts';
import {type AppData, emptyData} from '../src/data/types.ts';
import worker, {type Env} from './index.ts';

const SITE = 'https://tracker.example';
const CODE = 'the-code-from-the-link';
const SALT = '00112233445566778899aabbccddeeff';
const PROOF = 'a'.repeat(64);
const withHabit = (name: string) => saveHabit({id: name, name, days: [1]})(emptyData);

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let env: Env;

beforeAll(async () => {
  // Cloudflare's own database, running on this computer and only in memory.
  proxy = await getPlatformProxy<Env>({persist: false});
  env = proxy.env;
  const tables = await readFile(new URL('./migrations/0001_tables.sql', import.meta.url), 'utf8');
  const statements = tables.replace(/^--.*$/gm, '').split(';').filter(text => text.trim());
  await env.DB.batch(statements.map(text => env.DB.prepare(text)));
}, 30_000);
afterAll(() => proxy.dispose());

beforeEach(async () => {
  const names = ['progress', 'backups', 'password', 'invitation', 'devices', 'wrong_tries'];
  await env.DB.batch(names.map(name => env.DB.prepare(`DELETE FROM ${name}`)));
  await env.DB.prepare('INSERT INTO invitation (id, code_hash) VALUES (1, ?)').bind(await sha256(CODE)).run();
});

const sha256 = async (text: string) =>
  Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toString('hex');

/** A phone or a computer that keeps the cookie it gets, like a browser does. */
function device(address = '10.0.0.1') {
  let cookie = '';
  return {
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      cookie = value;
    },
    async ask(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
      const isJson = body !== undefined;
      const request = new Request(SITE + path, {
        method,
        headers: {
          'CF-Connecting-IP': address,
          ...(method !== 'GET' && {Origin: SITE}),
          ...(isJson && {'Content-Type': 'application/json'}),
          ...(cookie && {Cookie: cookie}),
          ...headers,
        },
        body: isJson ? JSON.stringify(body) : undefined,
      });
      const response = await worker.fetch(request, env);
      const set = response.headers.get('Set-Cookie');
      if (set) cookie = set.includes('Max-Age=0') ? '' : set.split(';')[0];
      return {status: response.status, body: await response.json(), headers: response.headers};
    },
  };
}

/** The first computer, on which the password was chosen. */
async function owner() {
  const laptop = device();
  expect((await laptop.ask('POST', '/api/password', {code: CODE, salt: SALT, proof: PROOF})).status).toBe(200);
  return laptop;
}

describe('getting in', () => {
  it('shows nothing to a device that is not signed in', async () => {
    const laptop = await owner();
    await laptop.ask('PUT', '/api/progress', {rev: 'none', data: withHabit('secret')});
    const stranger = device();
    for (const cookie of ['', '__Host-progress=', `__Host-progress=${'0'.repeat(64)}`, `other=1; __Host-progress=${"' OR 1=1 --"}`]) {
      stranger.cookie = cookie;
      const seen = await stranger.ask('GET', '/api/progress');
      expect(seen.status).toBe(401);
      expect(JSON.stringify(seen.body)).not.toContain('secret');
      expect((await stranger.ask('PUT', '/api/progress', {rev: 'none', data: withHabit('mine now')})).status).toBe(401);
    }
    expect((await laptop.ask('GET', '/api/progress')).body.data).toEqual(withHabit('secret'));
  });

  it('lets you choose a password once, and only with the code from the link', async () => {
    const stranger = device();
    expect((await stranger.ask('GET', '/api/lock')).body).toEqual({salt: null});
    expect((await stranger.ask('POST', '/api/password', {code: 'a guess', salt: SALT, proof: PROOF})).status).toBe(403);
    expect((await stranger.ask('POST', '/api/password', {salt: SALT, proof: PROOF})).status).toBe(400);
    const laptop = await owner();
    expect((await laptop.ask('GET', '/api/lock')).body).toEqual({salt: SALT});
    expect((await stranger.ask('POST', '/api/password', {code: CODE, salt: SALT, proof: 'b'.repeat(64)})).status).toBe(403);
    expect((await stranger.ask('POST', '/api/sign-in', {proof: 'b'.repeat(64)})).status).toBe(403);
    expect((await stranger.ask('GET', '/api/progress')).status).toBe(401);
  });

  it('lets a phone in with the password, and out again without touching the laptop', async () => {
    const laptop = await owner();
    const phone = device('10.0.0.2');
    expect((await phone.ask('POST', '/api/sign-in', {proof: PROOF})).status).toBe(200);
    expect((await phone.ask('GET', '/api/progress')).status).toBe(200);
    const kept = phone.cookie;
    expect((await phone.ask('POST', '/api/sign-out')).status).toBe(200);
    expect(phone.cookie).toBe('');
    phone.cookie = kept;
    expect((await phone.ask('GET', '/api/progress')).status).toBe(401);
    expect((await laptop.ask('GET', '/api/progress')).status).toBe(200);
  });

  it('gives out a cookie that scripts and other sites cannot use', async () => {
    const answer = await device().ask('POST', '/api/password', {code: CODE, salt: SALT, proof: PROOF});
    expect(answer.headers.get('Set-Cookie')).toMatch(
      /^__Host-progress=[0-9a-f]{64}; Path=\/; Max-Age=34560000; Secure; HttpOnly; SameSite=Strict$/,
    );
    expect(answer.headers.get('Cache-Control')).toBe('no-store');
  });

  it('keeps neither the password nor what a device signs in with', async () => {
    const laptop = await owner();
    const token = laptop.cookie.split('=')[1];
    const rows = await Promise.all(
      ['password', 'devices', 'invitation'].map(async name => (await env.DB.prepare(`SELECT * FROM ${name}`).all()).results),
    );
    const everything = JSON.stringify(rows);
    for (const secret of [PROOF, token, CODE]) expect(everything).not.toContain(secret);
    expect(rows[2]).toEqual([]);
  });

  it('stops someone who keeps guessing, and lets others go on', async () => {
    await owner();
    const guesser = device('10.6.6.6');
    const guess = () => guesser.ask('POST', '/api/sign-in', {proof: 'b'.repeat(64)});
    for (let count = 0; count < 10; count += 1) expect((await guess()).status).toBe(403);
    expect((await guess()).status).toBe(429);
    expect((await guesser.ask('POST', '/api/sign-in', {proof: PROOF})).status).toBe(429);
    expect((await device('10.0.0.3').ask('POST', '/api/sign-in', {proof: PROOF})).status).toBe(200);

    // A quarter of an hour later.
    await env.DB.prepare('UPDATE wrong_tries SET at = at - 901').run();
    expect((await guesser.ask('POST', '/api/sign-in', {proof: PROOF})).status).toBe(200);
  });

  it('stops guessing from many places at once', async () => {
    await owner();
    for (let count = 0; count < 30; count += 1) {
      await device(`10.1.0.${count}`).ask('POST', '/api/sign-in', {proof: 'b'.repeat(64)});
    }
    expect((await device('10.1.1.1').ask('POST', '/api/sign-in', {proof: PROOF})).status).toBe(429);
    // So many tries take a while on a busy computer.
  }, 20_000);

  it('turns away other websites, and addresses that do not exist', async () => {
    const laptop = await owner();
    for (const Origin of ['https://evil.example', 'null', 'http://tracker.example']) {
      const answer = await laptop.ask('PUT', '/api/progress', {rev: 'none', data: withHabit('evil')}, {Origin});
      expect(answer.status).toBe(403);
    }
    expect((await laptop.ask('GET', '/api/devices')).status).toBe(404);
    expect((await laptop.ask('DELETE', '/api/progress')).status).toBe(404);
    expect((await laptop.ask('GET', '/api/progress')).body).toEqual({rev: 'none', data: emptyData});
  });
});

describe('progress', () => {
  it('starts empty and gives back what was saved', async () => {
    const laptop = await owner();
    expect((await laptop.ask('GET', '/api/progress')).body).toEqual({rev: 'none', data: emptyData});
    const data = withHabit('Lesen, पढ़ना, "quotes" \\ and \u2028');
    const {body} = await laptop.ask('PUT', '/api/progress', {rev: 'none', data});
    expect(body).toEqual({ok: true, rev: expect.stringMatching(/^[0-9a-f]{16}$/)});
    expect((await laptop.ask('GET', '/api/progress')).body).toEqual({rev: body.rev, data});
  });

  it('refuses to save over a newer version, and hands that out instead', async () => {
    const laptop = await owner();
    const {rev} = (await laptop.ask('PUT', '/api/progress', {rev: 'none', data: withHabit('a')})).body;
    const newer = (await laptop.ask('PUT', '/api/progress', {rev, data: withHabit('b')})).body;
    const late = await laptop.ask('PUT', '/api/progress', {rev, data: withHabit('c')});
    expect(late.status).toBe(409);
    expect(late.body).toEqual({ok: false, rev: newer.rev, data: withHabit('b')});
    expect((await laptop.ask('PUT', '/api/progress', {rev: 'none', data: withHabit('d')})).status).toBe(409);
  });

  it('lets only one of two saves at the same moment through', async () => {
    const laptop = await owner();
    const {rev} = (await laptop.ask('PUT', '/api/progress', {rev: 'none', data: withHabit('a')})).body;
    const both = await Promise.all(['b', 'c'].map(name => laptop.ask('PUT', '/api/progress', {rev, data: withHabit(name)})));
    expect(both.map(({status}) => status).sort()).toEqual([200, 409]);
  });

  it('keeps one backup a day from before the first change, and the newest 30', async () => {
    const laptop = await owner();
    let {rev} = (await laptop.ask('PUT', '/api/progress', {rev: 'none', data: withHabit('a')})).body;
    for (let day = 1; day <= 30; day += 1) {
      await env.DB.prepare('INSERT INTO backups VALUES (?, ?)').bind(`2026-11-${String(day).padStart(2, '0')}`, '{}').run();
    }
    ({rev} = (await laptop.ask('PUT', '/api/progress', {rev, data: withHabit('b')})).body);
    await laptop.ask('PUT', '/api/progress', {rev, data: withHabit('c')});
    const {results} = await env.DB.prepare('SELECT day, data FROM backups ORDER BY day').all<{day: string; data: string}>();
    expect(results).toHaveLength(30);
    expect(results[0].day).toBe('2026-11-02');
    expect(JSON.parse(results[29].data)).toEqual(withHabit('a'));
  });

  it('refuses anything that is not progress data', async () => {
    const laptop = await owner();
    for (const body of [null, 'text', {rev: 'none'}, {rev: 'none', data: {version: 2}}, {data: emptyData}]) {
      expect((await laptop.ask('PUT', '/api/progress', body)).status).toBe(400);
    }
    const huge = {...emptyData, workouts: [{id: 'w', date: '2026-12-29', type: 'x'.repeat(1_900_000), minutes: 1, note: ''}]};
    expect((await laptop.ask('PUT', '/api/progress', {rev: 'none', data: huge})).status).toBe(400);
    expect((await laptop.ask('GET', '/api/progress')).body.rev).toBe('none');
  });

  it('holds ten years of someone who logs everything', async () => {
    const laptop = await owner();
    const days = Array.from({length: 3650}, (_, index) => new Date(Date.UTC(2027, 0, 1 + index)).toISOString().slice(0, 10));
    const data: AppData = {
      ...emptyData,
      habits: Array.from({length: 6}, (_, index) => ({id: `habit${index}`, name: `Habit ${index}`, days: [1, 2, 3, 4, 5, 6, 7], doneOn: days})),
      workouts: days.map(date => ({id: date, date, type: 'Running', minutes: 30, note: 'Along the river'})),
      weights: days.map(date => ({date, kg: 70.5})),
      steps: days.map(date => ({date, count: 8000})),
    };
    const {status, body} = await laptop.ask('PUT', '/api/progress', {rev: 'none', data});
    expect(status).toBe(200);
    expect((await laptop.ask('GET', '/api/progress')).body).toEqual({rev: body.rev, data});
  });
});
