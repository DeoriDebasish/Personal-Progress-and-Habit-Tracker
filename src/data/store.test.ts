import {describe, expect, it, vi} from 'vitest';
import {saveBook, saveHabit, setBookPage, setHabitDone} from './changes';
import type {Keep, Kept} from './keep';
import {createStore, type DataFile, Locked, type Saved} from './store';
import {type AppData, emptyData} from './types';

const add = (id: string) => saveHabit({id, name: id, days: [1]});
const names = (data: AppData) => data.habits.map(habit => habit.id);

/** A data file in memory, shared by as many tabs as a test needs. */
function memoryFile() {
  let saved: Saved = {rev: 'none', data: emptyData};
  let version = 0;
  const file = {
    isDown: false,
    get saved() {
      return saved;
    },
    put(data: AppData) {
      saved = {rev: `v${++version}`, data};
    },
    remove() {
      saved = {rev: 'none', data: emptyData};
    },
    read: async () => {
      if (file.isDown) throw new TypeError('Failed to fetch');
      return saved;
    },
    write: async (rev: string, data: AppData) => {
      if (file.isDown) throw new TypeError('Failed to fetch');
      if (saved.rev !== 'none' && saved.rev !== rev) return {ok: false as const, ...saved};
      file.put(data);
      return {ok: true as const, rev: saved.rev};
    },
  } satisfies DataFile & Record<string, unknown>;
  return file;
}

const openTab = async (file: DataFile, keep?: Keep) => {
  const tab = createStore(file, {saveDelay: 1, retryDelay: 5, keep});
  await tab.open();
  return tab;
};
const settled = (tab: ReturnType<typeof createStore>) =>
  vi.waitFor(() => expect(tab.getSnapshot()).toMatchObject({isSaving: false, isCutOff: false}));

describe('store', () => {
  it('shows a change at once and then saves it', async () => {
    const file = memoryFile();
    const tab = await openTab(file);
    tab.change(add('a'));
    expect(names(tab.getSnapshot().data)).toEqual(['a']);
    expect(names(file.saved.data)).toEqual([]);
    await settled(tab);
    expect(names(file.saved.data)).toEqual(['a']);
  });

  it('keeps the changes of two tabs that save over each other', async () => {
    const file = memoryFile();
    const [first, second] = [await openTab(file), await openTab(file)];
    first.change(add('a'));
    second.change(add('b'));
    await Promise.all([settled(first), settled(second)]);
    expect(names(file.saved.data).sort()).toEqual(['a', 'b']);
    await Promise.all([first.refresh(), second.refresh()]);
    expect(first.getSnapshot().data).toEqual(second.getSnapshot().data);
  });

  it('holds on to changes while the tracker is stopped and saves them when it is back', async () => {
    const file = memoryFile();
    const tab = await openTab(file);
    file.isDown = true;
    tab.change(add('a'), setHabitDone('a', '2026-12-28', true));
    await vi.waitFor(() => expect(tab.getSnapshot().isCutOff).toBe(true));
    expect(names(tab.getSnapshot().data)).toEqual(['a']);
    file.isDown = false;
    await settled(tab);
    expect(file.saved.data.habits[0].doneOn).toEqual(['2026-12-28']);
  });

  it('writes the file again if it disappears, instead of showing an empty tracker', async () => {
    const file = memoryFile();
    const tab = await openTab(file);
    tab.change(add('a'));
    await settled(tab);
    file.remove();
    await tab.refresh();
    expect(names(tab.getSnapshot().data)).toEqual(['a']);
    tab.change(add('b'));
    await settled(tab);
    expect(names(file.saved.data)).toEqual(['a', 'b']);
  });

  it('changes nothing when the file could not be opened', async () => {
    const write = vi.fn();
    const tab = createStore({read: () => Promise.reject(new Error('broken')), write}, {saveDelay: 1});
    await tab.open();
    expect(tab.getSnapshot().status).toBe('broken');
    tab.change(add('a'));
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(tab.getSnapshot().data).toEqual(emptyData);
    expect(write).not.toHaveBeenCalled();
  });
});

/** What one phone remembers. It goes through JSON, as it does in a browser. */
function phoneMemory() {
  let last: string | undefined;
  let waiting: Kept[] = [];
  return {
    last: () => (last ? JSON.parse(last) : null),
    remember: saved => void (last = JSON.stringify(saved)),
    waiting: () => waiting,
    add: changes => void (waiting = [...waiting, ...JSON.parse(JSON.stringify(changes))]),
    drop: ids => void (waiting = waiting.filter(({id}) => !ids.has(id))),
    forget: () => void (last = undefined),
  } satisfies Keep;
}

describe('store on a phone', () => {
  it('sends what was logged without internet after the page was closed and opened again', async () => {
    const file = memoryFile();
    const phone = phoneMemory();
    const before = await openTab(file, phone);
    before.change(add('a'));
    await settled(before);
    file.isDown = true;
    before.change(setHabitDone('a', '2026-12-28', true), add('b'));
    expect(phone.waiting()).toHaveLength(2);

    // The first page is gone. Meanwhile the laptop saves something else.
    file.put(add('from the laptop')(file.saved.data));
    file.isDown = false;
    const after = await openTab(file, phone);
    expect(names(after.getSnapshot().data)).toEqual(['a', 'b']);
    await settled(after);
    expect(names(after.getSnapshot().data)).toEqual(['a', 'from the laptop', 'b']);
    expect(names(file.saved.data)).toEqual(['a', 'from the laptop', 'b']);
    expect(file.saved.data.habits[0].doneOn).toEqual(['2026-12-28']);
    expect(phone.waiting()).toEqual([]);
  });

  it('opens without internet with what it saw last, and catches up later', async () => {
    const file = memoryFile();
    const phone = phoneMemory();
    const first = await openTab(file, phone);
    first.change(add('a'));
    await settled(first);

    file.isDown = true;
    const tab = await openTab(file, phone);
    expect(tab.getSnapshot()).toMatchObject({status: 'ready', isCutOff: true});
    expect(names(tab.getSnapshot().data)).toEqual(['a']);
    tab.change(add('b'));
    expect(names(tab.getSnapshot().data)).toEqual(['a', 'b']);

    file.put(add('from the laptop')(file.saved.data));
    file.isDown = false;
    await settled(tab);
    expect(names(file.saved.data)).toEqual(['a', 'from the laptop', 'b']);
  });

  it('catches up by itself even when nothing was logged in the meantime', async () => {
    const file = memoryFile();
    const phone = phoneMemory();
    const first = await openTab(file, phone);
    first.change(add('a'));
    await settled(first);
    file.isDown = true;
    const tab = await openTab(file, phone);
    file.put(add('from the laptop')(file.saved.data));
    file.isDown = false;
    await vi.waitFor(() => expect(names(tab.getSnapshot().data)).toEqual(['a', 'from the laptop']));
    expect(tab.getSnapshot().isCutOff).toBe(false);
  });

  it('knows its own save again when the answer got lost', async () => {
    const file = memoryFile();
    let losesAnswer = false;
    const flaky: DataFile = {
      read: file.read,
      async write(rev, data) {
        const result = await file.write(rev, JSON.parse(JSON.stringify(data)));
        if (!losesAnswer) return result;
        losesAnswer = false;
        throw new TypeError('Failed to fetch');
      },
    };
    const tab = await openTab(flaky, phoneMemory());
    tab.change(saveBook({id: 'b', title: 'Dune', author: '', pages: 400}));
    await settled(tab);
    losesAnswer = true;
    // Made again on top of themselves, these two would credit the pages to the wrong days.
    tab.change(setBookPage('b', 40, '2026-12-28'), setBookPage('b', 55, '2026-12-29'));
    await vi.waitFor(() => expect(losesAnswer).toBe(false));
    tab.change(add('later'));
    await settled(tab);
    expect(file.saved.data.books[0].log).toEqual([{date: '2026-12-28', pages: 40}, {date: '2026-12-29', pages: 15}]);
    expect(names(file.saved.data)).toEqual(['later']);
  });

  it('shows nothing without the password, and keeps unsent changes until it is given', async () => {
    const file = memoryFile();
    const phone = phoneMemory();
    let isLocked = false;
    const guarded: DataFile = {
      read: () => (isLocked ? Promise.reject(new Locked()) : file.read()),
      write: (rev, data) => (isLocked ? Promise.reject(new Locked()) : file.write(rev, data)),
    };
    const tab = await openTab(guarded, phone);
    tab.change(add('a'));
    await settled(tab);
    isLocked = true;
    tab.change(add('b'));
    await vi.waitFor(() => expect(tab.getSnapshot().status).toBe('locked'));
    expect(tab.getSnapshot().data).toEqual(emptyData);
    expect(phone.last()).toBeNull();

    isLocked = false;
    await tab.open();
    await settled(tab);
    expect(names(file.saved.data)).toEqual(['a', 'b']);
  });

  it('leaves nothing on the phone when a save comes back after signing out', async () => {
    const file = memoryFile();
    const phone = phoneMemory();
    const tab = await openTab(file, phone);
    tab.change(add('a'));
    await settled(tab);
    let answer = () => {};
    file.write = () => new Promise(resolve => (answer = () => resolve({ok: true, rev: 'v9'})));
    tab.change(add('b'));
    await new Promise(resolve => setTimeout(resolve, 10));
    tab.lock();
    answer();
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(phone.last()).toBeNull();
    expect(tab.getSnapshot()).toMatchObject({status: 'locked', data: emptyData});
  });

  it('shows how it looked last time while the connection is slow', async () => {
    const file = memoryFile();
    const phone = phoneMemory();
    phone.remember({rev: 'v0', data: add('a')(emptyData)});
    let answer = () => {};
    const slow: DataFile = {read: () => new Promise(resolve => (answer = () => resolve(file.saved))), write: file.write};
    const tab = createStore(slow, {keep: phone});
    const opened = tab.open();
    expect(tab.getSnapshot()).toMatchObject({status: 'ready', isCutOff: false});
    expect(names(tab.getSnapshot().data)).toEqual(['a']);
    file.put(add('from the laptop')(emptyData));
    answer();
    await opened;
    expect(names(tab.getSnapshot().data)).toEqual(['from the laptop']);
  });

  it('opens by itself once another tab has given the password', async () => {
    const file = memoryFile();
    let isLocked = true;
    const guarded: DataFile = {read: () => (isLocked ? Promise.reject(new Locked()) : file.read()), write: file.write};
    const tab = await openTab(guarded, phoneMemory());
    expect(tab.getSnapshot().status).toBe('locked');
    await tab.refresh();
    expect(tab.getSnapshot().status).toBe('locked');
    isLocked = false;
    await tab.refresh();
    expect(tab.getSnapshot().status).toBe('ready');
  });
});
