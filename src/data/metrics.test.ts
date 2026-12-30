import {describe, expect, it} from 'vitest';
import {longestStreak} from './insights';
import {metric, timeline} from './metrics';
import {type AppData, emptyData, type Habit} from './types';

const today = '2026-12-29'; // a Tuesday
const habit = (doneOn: string[], days: Habit['days'] = [1, 2, 3, 4, 5, 6, 7]): Habit => ({id: 'h', name: 'Walk', days, doneOn});
const data = (part: Partial<AppData>): AppData => ({...emptyData, ...part});
const workout = (date: string, minutes: number) => ({id: date, date, type: 'Run', minutes, note: ''});

describe('timeline', () => {
  it('covers 30 days, 12 weeks from Monday, or 12 months, and always ends today', () => {
    const days = timeline(today, 'day');
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({from: '2026-11-30', to: '2026-11-30'});

    const weeks = timeline(today, 'week');
    expect(weeks).toHaveLength(12);
    expect(weeks.slice(-2)).toEqual([
      {from: '2026-12-21', to: '2026-12-27'},
      {from: '2026-12-28', to: today},
    ]);

    const months = timeline(today, 'month');
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({from: '2026-01-01', to: '2026-01-31'});
    expect(months[1]).toEqual({from: '2026-02-01', to: '2026-02-28'});
    expect(months.at(-1)).toEqual({from: '2026-12-01', to: today});
  });

  it('has no gaps and no overlaps', () => {
    for (const span of ['day', 'week', 'month'] as const) {
      const parts = timeline('2028-03-01', span);
      parts.slice(1).forEach((part, index) => {
        const next = new Date(`${parts[index].to}T00:00:00Z`);
        next.setUTCDate(next.getUTCDate() + 1);
        expect(part.from).toBe(next.toISOString().slice(0, 10));
      });
    }
  });
});

describe('metric', () => {
  it('adds up each week and the whole graph', () => {
    const result = metric(
      data({workouts: [workout('2026-12-20', 30), workout('2026-12-21', 20), workout('2026-12-27', 25), workout(today, 40)]}),
      'minutes',
      'week',
      today,
    );
    expect(result.points.slice(-3).map(({value}) => value)).toEqual([30, 45, 40]);
    expect(result.total).toBe(115);
    expect(result.first).toBe('2026-12-20');
  });

  it('counts finished lessons and tasks by the day they were ticked', () => {
    const items = [
      {id: 'a', name: 'A', doneOn: today, due: null},
      {id: 'b', name: 'B', doneOn: '2026-12-28', due: null},
      {id: 'c', name: 'C', doneOn: null, due: null},
    ];
    const both = data({courses: [{id: 'c', name: 'C', lessons: items}], projects: [{id: 'p', name: 'P', tasks: items}]});
    expect(metric(both, 'lessons', 'day', today).points.slice(-3).map(({value}) => value)).toEqual([0, 1, 1]);
    expect(metric(both, 'tasks', 'month', today).total).toBe(2);
  });

  it('averages steps over the days they were logged', () => {
    const steps = [
      {date: '2026-12-28', count: 4000},
      {date: today, count: 9000},
    ];
    const result = metric(data({steps}), 'steps', 'week', today);
    expect(result.points.at(-1)?.value).toBe(6500);
    expect(result.points.at(-2)?.value).toBeNull();
  });

  it('gives habits as the share of planned days, from the first time each was done', () => {
    // Done on Saturday and Monday, missed on Sunday. Today is not over yet.
    const result = metric(data({habits: [habit(['2026-12-26', '2026-12-28'])]}), 'habits', 'week', today);
    expect(result.points.slice(-3).map(({value}) => value)).toEqual([null, 0.5, 1]);
    expect(result.total).toBeCloseTo(2 / 3);
  });

  it('compares with the time before only once the records go back that far', () => {
    // 30 days start on Nov 30, so the 30 before that start on Oct 31.
    const recent = [workout('2026-11-01', 10), workout(today, 40)];
    expect(metric(data({workouts: recent}), 'minutes', 'day', today).before).toBeNull();
    const older = [workout('2026-10-31', 15), ...recent];
    expect(metric(data({workouts: older}), 'minutes', 'day', today).before).toBe(25);
  });

  it('is empty when nothing was logged', () => {
    expect(metric(emptyData, 'pages', 'week', today)).toMatchObject({first: undefined, total: 0, before: null});
    expect(metric(emptyData, 'habits', 'week', today)).toMatchObject({first: undefined, total: null, before: null});
  });
});

describe('longestStreak', () => {
  it('finds the best run, even an old one', () => {
    expect(longestStreak(habit(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-28']), today)).toBe(3);
  });

  it('is not broken by days the habit was not planned for', () => {
    // Mondays and Fridays only.
    expect(longestStreak(habit(['2026-12-18', '2026-12-21', '2026-12-25', '2026-12-28'], [1, 5]), today)).toBe(4);
  });

  it('is 0 for a habit that was never done', () => {
    expect(longestStreak(habit([]), today)).toBe(0);
  });
});
