import {toDay} from '../data/days';
import type {DataFile, Saved} from '../data/store';
import {madeUpProgress} from './progress';

/** Where the demo has its progress: only in the open page. Every visit starts with the same made-up one. */
export function forgetful(): DataFile {
  let saved: Saved = {rev: '0', data: madeUpProgress(toDay(new Date()))};
  return {
    read: async () => saved,
    write: async (rev, data) => {
      saved = {rev: String(Number(rev) + 1), data};
      return {ok: true, rev: saved.rev};
    },
  };
}
