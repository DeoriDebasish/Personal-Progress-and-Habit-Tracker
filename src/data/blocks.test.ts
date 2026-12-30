import {describe, expect, it} from 'vitest';
import {blocks, busyRun, dayInWords, loggedDays, notes} from './blocks';
import * as changes from './changes';
import {formatDay} from './days';
import {type AppData, emptyData, type Weekday} from './types';

const today = '2026-12-29'; // a Tuesday
const everyDay: Weekday[] = [1, 2, 3, 4, 5, 6, 7];
const data: AppData = {
  ...emptyData,
  habits: [
    {id: 'read', name: 'Read', days: everyDay, doneOn: ['2026-12-26', '2026-12-27', '2026-12-28', today]},
    {id: 'run', name: 'Run', days: [1, 2], doneOn: ['2026-12-28']},
  ],
  courses: [
    {
      id: 'c',
      name: 'Spanish',
      lessons: [
        {id: 'l1', name: 'One', doneOn: today},
        {id: 'l2', name: 'Two', doneOn: null},
      ],
    },
  ],
  workouts: [{id: 'w', date: today, type: 'Yoga', minutes: 45, note: ''}],
  weights: [{date: '2026-12-28', kg: 70.5}],
  steps: [{date: '2026-12-28', count: 8000}],
};

describe('blocks', () => {
  it('makes one block for each thing logged', () => {
    expect(blocks(data)).toHaveLength(9);
    expect(blocks(data).filter(({day}) => day === today).map(({area}) => area)).toEqual(['habits', 'study', 'fitness']);
    expect(new Set(blocks(data).map(({id}) => id)).size).toBe(9);
  });

  it('adds one block when something is ticked and takes it away again', () => {
    const ticked = changes.setHabitDone('run', today, true)(data);
    const before = new Set(blocks(data).map(({id}) => id));
    expect(blocks(ticked).filter(({id}) => !before.has(id))).toEqual([{id: `habits run ${today}`, area: 'habits', day: today}]);
    expect(blocks(changes.setHabitDone('run', today, false)(ticked))).toEqual(blocks(data));
  });

  it('counts a day of reading once, however often the page moves', () => {
    const book = {id: 'b', title: 'Pachinko', author: '', pages: 490};
    const added = changes.saveBook(book, today)(data);
    const once = changes.setBookPage('b', 20, today)(added);
    expect(blocks(once)).toHaveLength(blocks(data).length + 1);
    expect(blocks(changes.setBookPage('b', 35, today)(once))).toEqual(blocks(once));
  });
});

describe('day by day', () => {
  it('ends today and shows at least the last 30 days', () => {
    const all = loggedDays(data, today);
    expect(all).toHaveLength(30);
    expect(all[0].day).toBe('2026-11-30');
    expect(all.at(-1)).toMatchObject({day: today, blocks: [{area: 'habits'}, {area: 'study'}, {area: 'fitness'}]});
    expect(loggedDays(emptyData, today)).toHaveLength(30);
  });

  it('goes back to the first thing you logged, but not for ever', () => {
    const since = (date: string) => loggedDays({...data, steps: [{date, count: 1}]}, today);
    expect(since('2026-10-01')[0].day).toBe('2026-10-01');
    expect(since('2020-01-01')).toHaveLength(365);
  });

  it('marks the days when every planned habit was kept', () => {
    const perfect = loggedDays(data, today).filter(({isPerfect}) => isPerfect);
    // On Saturday and Sunday only reading was planned. Running is still open today.
    expect(perfect.map(({day}) => day)).toEqual(['2026-12-26', '2026-12-27', '2026-12-28']);
  });

  it('counts the days in a row with a block', () => {
    expect(busyRun(data, today)).toBe(4);
    expect(busyRun(data, '2026-12-30')).toBe(4);
    expect(busyRun(data, '2026-12-31')).toBe(0);
  });
});

describe('words', () => {
  it('says what a day was made of', () => {
    expect(dayInWords(data, today)).toBe('1 habit, 1 lesson, 45 min of exercise');
    expect(dayInWords(data, '2026-12-28')).toBe('2 habits, 8,000 steps, 70.5 kg');
    expect(dayInWords(data, '2026-12-01')).toBe('Nothing logged');
  });

  it('starts with the habits of today', () => {
    expect(notes(emptyData, today)).toEqual([]);
    expect(notes(data, today)[0]).toBe('1 habit to go today');
    expect(notes(changes.setHabitDone('run', today, true)(data), today)[0]).toBe('every habit kept today');
  });

  it('adds only facts that are true now', () => {
    expect(notes(data, today).slice(1)).toEqual([
      '7 things done this week',
      'Read: 4 in a row',
      `your best day: 4 things on ${formatDay('2026-12-28')}`,
      '1 lesson left in Spanish',
    ]);
  });
});
