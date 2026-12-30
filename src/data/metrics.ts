import {addDays, daysBetween, weekStart} from './days';
import {entries, kept} from './insights';
import type {AppData, Day} from './types';

/** How much time one column of a graph covers. */
export type Span = 'day' | 'week' | 'month';

const columns: Record<Span, number> = {day: 30, week: 12, month: 12};

export type Measure = 'habits' | keyof typeof entries;
export const measures: Measure[] = ['habits', 'lessons', 'minutes', 'steps', 'tasks', 'pages'];

export interface Point {
  from: Day;
  to: Day;
  /** Null when there was nothing to measure, such as a week before you started. */
  value: number | null;
}

export interface Metric {
  /** The first day with anything to show, if there is one. */
  first: Day | undefined;
  points: Point[];
  /** For everything the graph covers. */
  total: number | null;
  /** For as many days just before that. Null until your records go back that far. */
  before: number | null;
}

/** The days, weeks or months of a graph, oldest first. The last one ends today. */
export function timeline(today: Day, span: Span): {from: Day; to: Day}[] {
  const startOf = {day: (day: Day) => day, week: weekStart, month: (day: Day) => `${day.slice(0, 7)}-01`}[span];
  const result = [{from: startOf(today), to: today}];
  while (result.length < columns[span]) {
    const to = addDays(result[0].from, -1);
    result.unshift({from: startOf(to), to});
  }
  return result;
}

/**
 * Habits are the share of planned days that were kept, from 0 to 1. Steps are
 * the average of the days they were logged. Everything else is added up.
 */
function read(data: AppData, measure: Measure, from: Day, to: Day, today: Day): number | null {
  if (measure === 'habits') {
    const parts = data.habits.map(habit => kept(habit, from, to, today));
    const planned = parts.reduce((sum, part) => sum + part.planned, 0);
    return planned ? parts.reduce((sum, part) => sum + part.done, 0) / planned : null;
  }
  const found = entries[measure](data).filter(({date}) => date >= from && date <= to);
  const total = found.reduce((sum, {amount}) => sum + amount, 0);
  if (measure !== 'steps') return total;
  return found.length ? total / found.length : null;
}

/** Everything a graph needs: its points, and the figures that go with them. */
export function metric(data: AppData, measure: Measure, span: Span, today: Day): Metric {
  const points = timeline(today, span).map(({from, to}) => ({from, to, value: read(data, measure, from, to, today)}));
  const start = points[0].from;
  const earlier = addDays(start, -daysBetween(start, today) - 1);
  const dates =
    measure === 'habits' ? data.habits.flatMap(({doneOn}) => doneOn.slice(0, 1)) : entries[measure](data).map(({date}) => date);
  const first = dates.sort()[0];
  return {
    first,
    points,
    total: read(data, measure, start, today, today),
    before: first && first <= earlier ? read(data, measure, earlier, addDays(start, -1), today) : null,
  };
}
