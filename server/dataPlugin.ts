import type {IncomingMessage, ServerResponse} from 'node:http';
import type {Connect, Plugin} from 'vite';
import {isSaveRequest} from '../src/data/types.ts';
import {openDataFile, UnreadableFile} from './dataFile.ts';

const ADDRESS = '/api/progress';
const LARGEST_BODY = 20 * 1024 * 1024;

/** Lets the website read and write one data file on this computer. */
export function progressData(folder: string): Plugin {
  const store = openDataFile(folder);

  async function answer(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!isFromThisSite(req)) return send(res, 403, {error: 'Only the tracker itself can use this address.'});
    if (req.method === 'GET') return send(res, 200, await store.read());
    if (req.method !== 'PUT') return send(res, 405, {error: 'Use GET or PUT.'});

    const body = await readJson(req);
    if (!isSaveRequest(body)) return send(res, 400, {error: 'That is not progress data.'});
    const result = await store.write(body.rev, body.data);
    return send(res, result.ok ? 200 : 409, result);
  }

  const handler: Connect.NextHandleFunction = (req, res, next) => {
    if (req.url?.split('?')[0] !== ADDRESS) return next();
    answer(req, res).catch((error: unknown) => {
      const isUnreadable = error instanceof UnreadableFile;
      if (!isUnreadable) console.error('[progress data]', error);
      send(res, isUnreadable ? 422 : 500, {error: (error as Error).message, file: store.file, backups: store.backups});
    });
  };

  return {
    name: 'progress-data',
    configureServer: server => void server.middlewares.use(handler),
    configurePreviewServer: server => void server.middlewares.use(handler),
  };
}

/**
 * Other websites open in the same browser can send requests to localhost.
 * They carry their own Origin, or a Host that is not this computer.
 */
export function isFromThisSite(req: Pick<IncomingMessage, 'headers'>): boolean {
  const {host = '', origin} = req.headers;
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
  return origin === undefined || origin === `http://${host}`;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  if (!req.headers['content-type']?.startsWith('application/json')) return null;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > LARGEST_BODY) return null;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
  res.end(JSON.stringify(body));
}
