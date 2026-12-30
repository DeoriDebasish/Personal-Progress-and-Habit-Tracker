import {describe, expect, it} from 'vitest';
import {blocks} from '../data/blocks';
import {addDays} from '../data/days';
import {isPlanned, longestStreak, streak} from '../data/insights';
import {todos} from '../data/plan';
import {isAppData} from '../data/types';
import {DONE_AT_START, madeUpProgress} from './progress';

// A whole week, the end of a year, a leap day, and both changes of the clock.
const days = [
  ...Array.from({length: 7}, (_, index) => addDays('2026-12-28', index)),
  ...['2028-02-29', '2027-03-28', '2027-03-29', '2027-10-31', '2027-11-01'],
];

describe('the made-up progress of the demo', () => {
  it.each(days)('looks the same on %s as on any other day', today => {
    const data = madeUpProgress(today);
    expect(isAppData(data)).toBe(true);
    expect(blocks(data).filter(({day}) => day === today)).toHaveLength(DONE_AT_START);
    const cards = todos(data, today);
    expect(cards.filter(card => card.isPlanned)).toHaveLength(4);
    expect(cards[0].title).toBe('First coat');
    expect(new Set(cards.map(({area}) => area))).toEqual(new Set(['projects', 'habits', 'study', 'books']));
  });

  it.each(days)('makes sense on %s', today => {
    const data = madeUpProgress(today);
    expect(blocks(data).every(({day}) => day <= today)).toBe(true);
    for (const habit of data.habits) {
      expect(habit.doneOn).toEqual([...new Set(habit.doneOn)].sort());
      expect(habit.doneOn.every(day => isPlanned(habit, day))).toBe(true);
      expect(streak(habit, today)).toBeGreaterThan(1);
      expect(longestStreak(habit, today)).toBeGreaterThanOrEqual(streak(habit, today));
    }
    for (const {page, pages, log, startedOn, finishedOn} of data.books) {
      expect(log.reduce((sum, entry) => sum + entry.pages, 0)).toBe(page);
      expect(page).toBeLessThanOrEqual(pages);
      expect(Boolean(startedOn)).toBe(page > 0);
      expect(Boolean(finishedOn)).toBe(page === pages);
    }
    for (const list of [data.workouts, data.weights, data.steps]) {
      const dates = list.map(({date}) => date);
      expect(dates).toEqual([...new Set(dates)].sort());
    }
  });
});
