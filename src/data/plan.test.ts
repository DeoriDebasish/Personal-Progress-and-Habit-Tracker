import {describe, expect, it} from 'vitest';
import * as changes from './changes';
import {headline, inOneLine, likelyPage, todos, weekInParts} from './plan';
import {type AppData, emptyData, type Weekday} from './types';

const today = '2026-12-29'; // a Tuesday
const everyDay: Weekday[] = [1, 2, 3, 4, 5, 6, 7];
const data: AppData = {
  ...emptyData,
  habits: [
    {id: 'read', name: 'Read', days: everyDay, doneOn: ['2026-12-27', '2026-12-28']},
    {id: 'swim', name: 'Swim', days: [6], doneOn: []},
  ],
  courses: [
    {
      id: 'c',
      name: 'Spanish',
      lessons: [
        {id: 'l1', name: 'One', doneOn: '2026-12-28'},
        {id: 'l2', name: 'Two', doneOn: null},
        {id: 'l3', name: 'Three', doneOn: null},
      ],
    },
  ],
  projects: [
    {
      id: 'p',
      name: 'Bedroom',
      tasks: [
        {id: 't1', name: 'Paint', due: '2026-12-27', doneOn: null},
        {id: 't2', name: 'Curtains', due: null, doneOn: null},
      ],
    },
    {id: 'q', name: 'Garden', tasks: [{id: 't3', name: 'Seeds', due: null, doneOn: null}]},
  ],
  books: [
    {
      id: 'b',
      title: 'Pachinko',
      author: '',
      pages: 490,
      page: 100,
      startedOn: '2026-12-20',
      finishedOn: null,
      log: [
        {date: '2026-12-27', pages: 30},
        {date: '2026-12-28', pages: 20},
      ],
    },
  ],
};

describe('the cards for today', () => {
  it('puts what is planned first, then one next step for everything else', () => {
    expect(todos(data, today).map(({title, isPlanned}) => [title, isPlanned])).toEqual([
      ['Paint', true],
      ['Read', true],
      ['Two', false],
      ['Pachinko', false],
      ['Seeds', false],
    ]);
  });

  it('says why each one is there', () => {
    expect(todos(data, today).map(({note}) => note)).toEqual([
      'Bedroom, 2 days late',
      '2 in a row so far',
      'Spanish, 2 of 3',
      'Page 100 of 490',
      'Garden',
    ]);
  });

  it('takes a card away once it is finished, and offers no second lesson that day', () => {
    let after = data;
    for (const {finish, book} of todos(data, today)) {
      after = (book ? changes.setBookPage(book.id, likelyPage(book), today) : finish!)(after);
    }
    expect(todos(after, today)).toEqual([]);
  });

  it('expects as many pages as you usually read', () => {
    expect(likelyPage(data.books[0])).toBe(125);
    expect(likelyPage({...data.books[0], page: 480})).toBe(490);
    expect(likelyPage({...data.books[0], log: []})).toBe(120);
  });
});

describe('words for the day', () => {
  it('has a headline for every kind of day', () => {
    expect(headline({done: 0, left: 0}).join(' ')).toBe('Clear skies for today.');
    expect(headline({done: 0, left: 4}).join(' ')).toBe('0 of 4 done, ready for takeoff.');
    expect(headline({done: 2, left: 3}).join(' ')).toBe('2 of 5 done and climbing.');
    expect(headline({done: 4, left: 1}).join(' ')).toBe('4 of 5 done, nearly there.');
    expect(headline({done: 1, left: 0}).join(' ')).toBe('1 thing done, now cruising.');
  });

  it('sums up the week in one line', () => {
    expect(inOneLine(weekInParts(data, today))).toBe('kept 1 habit, finished 1 lesson and read 20 pages');
    expect(weekInParts(emptyData, today)).toEqual([]);
    expect(inOneLine(['kept 1 habit'])).toBe('kept 1 habit');
  });
});
