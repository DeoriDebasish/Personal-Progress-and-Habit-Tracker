import type {Call} from './changes';
import type {Saved} from './store';
import {isAppData} from './types';

/** A change that is not saved yet. */
export interface Kept {
  id: string;
  call: Call;
}

/** What a device remembers by itself. */
export interface Keep {
  /** How everything looked when it was last read or saved here. */
  last(): Saved | null;
  remember(saved: Saved): void;
  /** Oldest first. */
  waiting(): Kept[];
  add(changes: Kept[]): void;
  drop(ids: ReadonlySet<string>): void;
  /** Forgets everything but what is still waiting to be sent. */
  forget(): void;
}

const LAST = 'progress-tracker-last';
const WAITING = 'progress-tracker-waiting';

function get(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(name) ?? 'null');
  } catch {
    return null;
  }
}

/** A browser can refuse to keep things. The tracker then works the same, only not without internet. */
function set(name: string, value: unknown): void {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch {}
}

/**
 * Kept in the browser, so that the tracker opens without internet, and nothing
 * you log gets lost when it is closed before it could be sent. All tabs share it.
 */
export const onThisDevice: Keep = {
  last() {
    const last = get(LAST) as Saved | null;
    return typeof last?.rev === 'string' && isAppData(last.data) ? last : null;
  },
  remember: saved => set(LAST, saved),
  waiting() {
    const kept = get(WAITING);
    return Array.isArray(kept) ? kept : [];
  },
  add: changes => set(WAITING, [...onThisDevice.waiting(), ...changes]),
  drop: ids => set(WAITING, onThisDevice.waiting().filter(({id}) => !ids.has(id))),
  forget: () => localStorage.removeItem(LAST),
};
