import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createCountdown, type Memory} from './countdown';

const MINUTE = 60_000;

/** What one device remembers. It goes through text, as it does in a browser. */
function deviceMemory() {
  let text = 'null';
  return {
    get: () => JSON.parse(text),
    set: started => void (text = JSON.stringify(started)),
    damage: () => void (text = '{"session":"nap","endsAt":"soon"}'),
  } satisfies Memory & Record<string, unknown>;
}

function openTab(memory: Memory = deviceMemory()) {
  const ring = vi.fn();
  const tab = createCountdown(memory, ring);
  tab.recall();
  return {...tab, ring, now: tab.getSnapshot};
}

/** A page that sleeps: time goes by, and none of its timers run. */
const sleep = (time: number) => vi.setSystemTime(Date.now() + time);

beforeEach(() => void vi.useFakeTimers({now: new Date('2026-12-30T09:00:00.400Z')}));
afterEach(() => void vi.useRealTimers());

describe('countdown', () => {
  it('has a short and a long session', () => {
    const tab = openTab();
    expect(tab.now()).toMatchObject({session: 'short', status: 'ready', left: 25 * 60});
    tab.choose('long');
    expect(tab.now()).toMatchObject({session: 'long', status: 'ready', left: 50 * 60});
  });

  it('counts every second down to the end and rings once', () => {
    const tab = openTab();
    const seen: number[] = [];
    tab.subscribe(() => seen.push(tab.now().left));
    tab.start();
    vi.advanceTimersByTime(25 * MINUTE - 1);
    expect(tab.now()).toMatchObject({status: 'running', left: 1});
    expect(tab.ring).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(tab.now()).toMatchObject({status: 'done', left: 0, endsAt: Date.now()});
    vi.advanceTimersByTime(MINUTE);
    expect(tab.ring).toHaveBeenCalledOnce();
    expect(seen).toEqual(Array.from({length: 25 * 60 + 1}, (_, second) => 25 * 60 - second));
  });

  it('stands still while it is paused, and then goes on', () => {
    const tab = openTab();
    tab.start();
    vi.advanceTimersByTime(5 * MINUTE);
    tab.pause();
    vi.advanceTimersByTime(MINUTE * 60);
    expect(tab.now()).toMatchObject({status: 'paused', left: 20 * 60});
    tab.start();
    vi.advanceTimersByTime(20 * MINUTE - 1000);
    expect(tab.now()).toMatchObject({status: 'running', left: 1});
    vi.advanceTimersByTime(1000);
    expect(tab.now().status).toBe('done');
    expect(tab.ring).toHaveBeenCalledOnce();
  });

  it('goes back to the full time when it is stopped, and stays silent', () => {
    const tab = openTab();
    tab.choose('long');
    tab.start();
    vi.advanceTimersByTime(10 * MINUTE);
    tab.stop();
    expect(tab.now()).toMatchObject({session: 'long', status: 'ready', left: 50 * 60});
    vi.advanceTimersByTime(60 * MINUTE);
    expect(tab.ring).not.toHaveBeenCalled();
  });

  it('starts from the full time again after the end', () => {
    const tab = openTab();
    tab.start();
    vi.advanceTimersByTime(25 * MINUTE);
    tab.start();
    expect(tab.now()).toMatchObject({status: 'running', left: 25 * 60});
  });

  it('is right again after the computer or the phone slept', () => {
    const tab = openTab();
    tab.start();
    sleep(10 * MINUTE);
    tab.look();
    expect(tab.now()).toMatchObject({status: 'running', left: 15 * 60});
  });

  it('still rings a little late, but not when you come back much later', () => {
    const [soon, late] = [openTab(), openTab()];
    soon.start();
    sleep(25 * MINUTE + 40_000);
    soon.look();
    expect(soon.now().status).toBe('done');
    expect(soon.ring).toHaveBeenCalledOnce();

    late.start();
    sleep(60 * MINUTE);
    late.look();
    expect(late.now().status).toBe('done');
    expect(late.ring).not.toHaveBeenCalled();
  });

  it('goes on after the page was loaded again', () => {
    const memory = deviceMemory();
    const tab = openTab(memory);
    tab.choose('long');
    tab.start();
    vi.advanceTimersByTime(20 * MINUTE);
    const again = openTab(memory);
    expect(again.now()).toMatchObject({session: 'long', status: 'running', left: 30 * 60});
    again.pause();
    expect(openTab(memory).now()).toMatchObject({session: 'long', status: 'paused', left: 30 * 60});
  });

  it('starts fresh the next day, with the session used last', () => {
    const memory = deviceMemory();
    const tab = openTab(memory);
    tab.choose('long');
    tab.start();
    sleep(24 * 60 * MINUTE);
    const nextDay = openTab(memory);
    expect(nextDay.now()).toMatchObject({session: 'long', status: 'ready', left: 50 * 60});
    vi.advanceTimersByTime(MINUTE);
    expect(nextDay.ring).not.toHaveBeenCalled();
  });

  it('follows what you press in another tab', () => {
    const memory = deviceMemory();
    const [first, second] = [openTab(memory), openTab(memory)];
    first.start();
    second.recall();
    expect(second.now()).toEqual(first.now());
    second.stop();
    first.recall();
    expect(first.now().status).toBe('ready');
    vi.advanceTimersByTime(30 * MINUTE);
    expect(first.ring).not.toHaveBeenCalled();
    expect(second.ring).not.toHaveBeenCalled();
  });

  it('ignores a damaged memory', () => {
    const memory = deviceMemory();
    memory.damage();
    expect(openTab(memory).now()).toMatchObject({session: 'short', status: 'ready', left: 25 * 60});
  });
});
