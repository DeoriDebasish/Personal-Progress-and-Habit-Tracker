import {useSyncExternalStore} from 'react';
import {forgetful} from '../demo/file';
import {isDemo} from '../isDemo';
import {isOnline} from '../isOnline';
import {type Change, fromCall, newId} from './changes';
import {type Keep, onThisDevice} from './keep';
import {type AppData, emptyData} from './types';

export interface Saved {
  rev: string;
  data: AppData;
}

/** What the store needs from wherever the data is. Tests swap in their own. */
export interface DataFile {
  read(): Promise<Saved>;
  /** Refuses with the newer version when the data changed since `rev`. */
  write(rev: string, data: AppData): Promise<{ok: true; rev: string} | ({ok: false} & Saved)>;
}

/** The file exists but cannot be used. The message is for the person reading it. */
export class CannotOpen extends Error {}

/** This device has not given the password yet. */
export class Locked extends Error {}

export interface Snapshot {
  data: AppData;
  /** `broken` means the data could not be opened, so nothing may be changed. */
  status: 'opening' | 'ready' | 'broken' | 'locked';
  problem: string;
  /** True while there are changes that are not saved yet. */
  isSaving: boolean;
  /** True while the data can't be reached. Changes wait until it can. */
  isCutOff: boolean;
}

interface Options {
  saveDelay?: number;
  retryDelay?: number;
  /** Where changes wait when the page is closed too early. Without it they only wait while it is open. */
  keep?: Keep;
}

interface Waiting {
  id: string;
  change: Change;
}

const NO_FILE = 'none';

/** After every failure it waits longer before the next try, up to this many times as long. */
const SLOWEST_RETRY = 10;

export function createStore(file: DataFile, {saveDelay = 200, retryDelay = 3000, keep}: Options = {}) {
  let snapshot: Snapshot = {data: emptyData, status: 'opening', problem: '', isSaving: false, isCutOff: false};
  let rev = NO_FILE;
  /** Changes on screen that are not saved yet, oldest first. */
  let waiting: Waiting[] = [];
  /** Saves that got no answer. They may have arrived all the same. */
  let unanswered: {data: AppData; sent: Waiting[]}[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let isWriting = false;
  let isReading = false;
  const listeners = new Set<() => void>();

  function show(next: Partial<Snapshot>): void {
    snapshot = {...snapshot, ...next};
    listeners.forEach(listener => listener());
  }

  const withWaiting = (data: AppData): AppData => waiting.reduce((result, {change}) => change(result), data);

  /** Takes over what was read, with everything on top that this device has not sent yet. */
  function take(saved: Saved): void {
    rev = saved.rev;
    keep?.remember(saved);
    failures = 0;
    show({data: withWaiting(saved.data), isSaving: waiting.length > 0, isCutOff: false});
  }

  function settle(sent: Waiting[]): void {
    waiting = waiting.filter(item => !sent.includes(item));
    keep?.drop(new Set(sent.map(({id}) => id)));
    unanswered = [];
  }

  async function open(): Promise<void> {
    const last = keep?.last();
    if (last) {
      // How it looked last time is there at once. What is new since then follows.
      start(last);
      return refresh();
    }
    try {
      start(await file.read());
    } catch (error) {
      if (error instanceof Locked) return lock();
      show({status: 'broken', problem: error instanceof CannotOpen ? error.message : ''});
    }
  }

  function start(saved: Saved): void {
    waiting = (keep?.waiting() ?? []).flatMap(({id, call}) => {
      const change = fromCall(call);
      return change ? {id, change} : [];
    });
    take(saved);
    show({status: 'ready', problem: ''});
    if (waiting.length) again(0);
  }

  /** Nothing stays on screen or on the device. Only what was not sent yet waits there for the password. */
  function lock(): void {
    clearTimeout(timer);
    keep?.forget();
    waiting = [];
    rev = NO_FILE;
    show({data: emptyData, status: 'locked', problem: '', isSaving: false, isCutOff: false});
  }

  function change(...changes: Change[]): void {
    if (snapshot.status !== 'ready') return;
    const added = changes.map(change => ({id: newId(), change}));
    waiting.push(...added);
    keep?.add(added.map(({id, change}) => ({id, call: change.call})));
    show({data: changes.reduce((data, apply) => apply(data), snapshot.data), isSaving: true});
    again(saveDelay);
  }

  function cutOff(): void {
    show({isCutOff: true});
    again(retryDelay * Math.min(2 ** failures, SLOWEST_RETRY));
    failures += 1;
  }

  /** Saves what is waiting, or looks for something new when nothing is. */
  function again(delay: number): void {
    clearTimeout(timer);
    timer = setTimeout(() => (waiting.length ? save() : refresh()), delay);
  }

  async function save(): Promise<void> {
    if (isWriting || !waiting.length) return;
    isWriting = true;
    const sent = [...waiting];
    const {data} = snapshot;
    try {
      const result = await file.write(rev, data);
      // Signed out in the meantime.
      if (snapshot.status !== 'ready') return;
      if (result.ok) {
        rev = result.rev;
        failures = 0;
        settle(sent);
        keep?.remember({rev, data});
        show({isSaving: waiting.length > 0, isCutOff: false});
      } else {
        // Another device saved first, or this one did and never heard back. What
        // is saved wins, and whatever is not in there yet goes on top.
        const arrived = unanswered.find(attempt => isSame(attempt.data, result.data));
        if (arrived) settle(arrived.sent);
        take({rev: result.rev, data: result.data});
      }
      if (waiting.length) again(0);
    } catch (error) {
      if (error instanceof Locked) return lock();
      if (unanswered.at(-1)?.data !== data) unanswered.push({data, sent});
      cutOff();
    } finally {
      isWriting = false;
    }
  }

  /** Picks up what another device, tab or program wrote. Called when the page comes back into view. */
  async function refresh(): Promise<void> {
    // Another tab may have given the password in the meantime.
    if (snapshot.status === 'broken' || snapshot.status === 'locked') return open();
    if (snapshot.status !== 'ready' || isReading) return;
    if (waiting.length) return again(0);
    isReading = true;
    try {
      const saved = await file.read();
      if (snapshot.status !== 'ready' || waiting.length || isWriting) return;
      const isMissing = saved.rev === NO_FILE;
      if (isMissing || saved.rev === rev) return void (snapshot.isCutOff && show({isCutOff: false}));
      take(saved);
    } catch (error) {
      if (error instanceof Locked) return lock();
      // What is on screen stays. With several devices it can be old, so then you get to know.
      if (keep || snapshot.isCutOff) cutOff();
    } finally {
      isReading = false;
    }
  }

  return {
    open,
    change,
    refresh,
    lock,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

const isSame = (a: AppData, b: AppData): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Long enough for a slow connection, short enough to go on without one. */
const PATIENCE = {read: 8000, write: 20_000};

const overHttp: DataFile = {
  async read() {
    const response = await fetch('/api/progress', {signal: AbortSignal.timeout(PATIENCE.read)});
    if (response.status === 401) throw new Locked();
    const body = await response.json();
    if (response.status === 422) throw new CannotOpen(body.error);
    if (!response.ok) throw new Error(`Opening failed with ${response.status}`);
    return body;
  },
  async write(rev, data) {
    const response = await fetch('/api/progress', {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({rev, data}),
      signal: AbortSignal.timeout(PATIENCE.write),
    });
    if (response.status === 401) throw new Locked();
    if (!response.ok && response.status !== 409) throw new Error(`Saving failed with ${response.status}`);
    return response.json();
  },
};

export const store = createStore(isDemo ? forgetful() : overHttp, {keep: isOnline ? onThisDevice : undefined});

/** Everything the app shows. */
export const useProgress = (): Snapshot => useSyncExternalStore(store.subscribe, store.getSnapshot);

export const useData = (): AppData => useProgress().data;

/** Applies edits right away and saves them a moment later. */
export const change = store.change;
