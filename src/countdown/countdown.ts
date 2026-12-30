import {useSyncExternalStore} from 'react';
import {letGo} from '../sky/PaperPlanes';
import {keepAwake} from './awake';
import {allowChime, chime} from './chime';

/** How long each session takes, in minutes. */
export const sessions = {short: 25, long: 50};
export type Session = keyof typeof sessions;

export interface Countdown {
  session: Session;
  status: 'ready' | 'running' | 'paused' | 'done';
  /** In whole seconds. */
  left: number;
  /** The moment it ends or has ended, in milliseconds. 0 while there is none. */
  endsAt: number;
}

/** What a device remembers once a countdown has started: when it ends, or how much was left when it was paused. */
type Started = {session: Session; endsAt: number} | {session: Session; left: number};

export interface Memory {
  get(): unknown;
  /** Null when there is nothing to go on with. */
  set(started: Started | null): void;
}

/** Whoever comes back later than this sees that it is over, and needs no sound for it. In milliseconds. */
const TOO_LATE = 90_000;

const lengthOf = (session: Session): number => sessions[session] * 60;
const ready = (session: Session): Countdown => ({session, status: 'ready', left: lengthOf(session), endsAt: 0});

export function createCountdown(memory: Memory, ring: () => void) {
  let now = ready('short');
  let nextSecond: ReturnType<typeof setTimeout> | undefined;
  let end: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();

  function show(countdown: Countdown): void {
    now = countdown;
    for (const listener of listeners) listener();
  }

  /** Whatever ran before is over. */
  function change(countdown: Countdown): void {
    clearTimeout(nextSecond);
    clearTimeout(end);
    show(countdown);
  }

  function run(session: Session, endsAt: number): void {
    const time = endsAt - Date.now();
    change({session, status: 'running', left: Math.ceil(time / 1000), endsAt});
    nextSecond = setTimeout(look, time % 1000 || 1000);
    // In a tab out of sight, browsers slow down timers that start each other. This one is on its own, so it stays exact.
    end = setTimeout(look, time);
  }

  /** Compares with the clock instead of counting, so it is right again after any sleep. */
  function look(): void {
    if (now.status !== 'running') return;
    const time = now.endsAt - Date.now();
    if (time <= 0) {
      change({...now, status: 'done', left: 0});
      if (-time < TOO_LATE) ring();
      return;
    }
    const left = Math.ceil(time / 1000);
    if (left !== now.left) show({...now, left});
    clearTimeout(nextSecond);
    nextSecond = setTimeout(look, time % 1000 || 1000);
  }

  /** Goes on with what the device remembers: after the page was loaded again, or after a press in another tab. */
  function recall(): void {
    const started = memory.get();
    if (!isStarted(started)) {
      if (now.status === 'running' || now.status === 'paused') change(ready(now.session));
    } else if ('left' in started) {
      change({session: started.session, status: 'paused', left: started.left, endsAt: 0});
    } else if (started.endsAt > Date.now()) {
      run(started.session, started.endsAt);
    } else if (now.status === 'ready') {
      // Long over. It only tells which session was used last.
      change(ready(started.session));
    }
  }

  return {
    getSnapshot: () => now,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    look,
    recall,
    choose: (session: Session) => change(ready(session)),
    /** From the beginning, or on after a pause. */
    start(): void {
      if (now.status === 'running') return;
      const {session} = now;
      const left = now.status === 'paused' ? now.left : lengthOf(session);
      const endsAt = Date.now() + left * 1000;
      memory.set({session, endsAt});
      run(session, endsAt);
    },
    pause(): void {
      look();
      if (now.status !== 'running') return;
      memory.set({session: now.session, left: now.left});
      change({...now, status: 'paused', endsAt: 0});
    },
    stop(): void {
      memory.set(null);
      change(ready(now.session));
    },
  };
}

/** What is in there could be from an older version, or damaged. */
function isStarted(value: unknown): value is Started {
  const {session, endsAt, left} = (value ?? {}) as Record<string, unknown>;
  if (session !== 'short' && session !== 'long') return false;
  if (left !== undefined) return typeof left === 'number' && left > 0 && left <= lengthOf(session);
  return typeof endsAt === 'number' && endsAt - Date.now() <= lengthOf(session) * 1000;
}

const KEY = 'progress-tracker-countdown';

/** Not part of your progress. It stays on the device, so that a phone can load the page again without losing the countdown. */
const onThisDevice: Memory = {
  get() {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch {
      return null;
    }
  },
  set(started) {
    try {
      if (started) localStorage.setItem(KEY, JSON.stringify(started));
      else localStorage.removeItem(KEY);
    } catch {}
  },
};

/** There is only one, and it goes on while you are on another page. */
export const countdown = createCountdown(onThisDevice, () => {
  chime();
  letGo();
});
export const useCountdown = (): Countdown => useSyncExternalStore(countdown.subscribe, countdown.getSnapshot);

/** How it is going, in a word or two, for everywhere but its own page. It only changes once a minute. */
export const useTimeLeft = (): string | undefined => useSyncExternalStore(countdown.subscribe, timeLeft);

function timeLeft(): string | undefined {
  const {status, left} = countdown.getSnapshot();
  return {ready: undefined, running: `${Math.ceil(left / 60)} min`, paused: 'Paused', done: 'Done'}[status];
}

const isRunning = (): boolean => countdown.getSnapshot().status === 'running';

/** Ties it to the browser, once, when the tracker opens. */
export function followCountdown(): void {
  let wasRunning = false;
  countdown.subscribe(() => {
    if (isRunning() !== wasRunning) keepAwake((wasRunning = isRunning()));
  });
  countdown.recall();
  window.addEventListener('storage', event => event.key === KEY && countdown.recall());
  document.addEventListener('visibilitychange', () => {
    countdown.look();
    keepAwake(isRunning());
  });
  // Once the page was loaded again, the sound needs a new press.
  window.addEventListener('click', () => isRunning() && allowChime());
}
