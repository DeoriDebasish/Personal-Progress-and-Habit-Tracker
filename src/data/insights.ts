import {addDays, count, formatNumber, weekdayOf} from './days';
import type {AppData, Book, Day, Habit, Project, Task} from './types';

// Habits

export const isPlanned = (habit: Habit, day: Day): boolean => habit.days.includes(weekdayOf(day));

/**
 * How many times in a row a habit was done without missing a planned day.
 * Today only counts once it is ticked; until then it does not break the run.
 */
export function streak(habit: Habit, today: Day): number {
  const done = new Set(habit.doneOn);
  const first = habit.doneOn[0];
  if (!first) return 0;
  let run = 0;
  for (let day = done.has(today) ? today : addDays(today, -1); day >= first; day = addDays(day, -1)) {
    if (done.has(day)) run += 1;
    else if (isPlanned(habit, day)) break;
  }
  return run;
}

/** The most times in a row a habit was ever done. */
export function longestStreak(habit: Habit, today: Day): number {
  const done = new Set(habit.doneOn);
  let run = 0;
  let longest = 0;
  for (let day = habit.doneOn[0]; day && day <= today; day = addDays(day, 1)) {
    if (done.has(day)) longest = Math.max(longest, ++run);
    else if (isPlanned(habit, day) && day !== today) run = 0;
  }
  return longest;
}

/**
 * Done and planned days from one day to another, starting no earlier than the
 * first time it was done. Today only counts once it is ticked.
 */
export function kept(habit: Habit, from: Day, to: Day, today: Day): {done: number; planned: number} {
  const done = new Set(habit.doneOn);
  const first = habit.doneOn[0];
  const result = {done: 0, planned: 0};
  if (!first) return result;
  for (let day = first > from ? first : from; day <= to; day = addDays(day, 1)) {
    if (done.has(day)) {
      result.done += 1;
      result.planned += 1;
    } else if (isPlanned(habit, day) && day !== today) {
      result.planned += 1;
    }
  }
  return result;
}

export const lastThirty = (habit: Habit, today: Day) => kept(habit, addDays(today, -29), today, today);

// Projects and study

export const doneCount = (items: {doneOn: Day | null}[]): number => items.filter(item => item.doneOn).length;

export const isFinished = (items: {doneOn: Day | null}[]): boolean =>
  items.length > 0 && items.every(item => item.doneOn);

/** The day the last item was ticked. */
export const finishedOn = (items: {doneOn: Day | null}[]): Day | null =>
  isFinished(items) ? items.reduce<Day>((latest, {doneOn}) => (doneOn! > latest ? doneOn! : latest), '') : null;

/**
 * Open tasks from every project, the nearest due date first. A task ticked
 * today keeps its place until tomorrow, so a slip is easy to undo.
 */
export function tasksToday(data: AppData, today: Day): {project: Project; task: Task}[] {
  return data.projects
    .flatMap(project => project.tasks.map(task => ({project, task})))
    .filter(({task}) => !task.doneOn || task.doneOn === today)
    .sort((a, b) => (a.task.due ?? '9999').localeCompare(b.task.due ?? '9999'));
}

// Books

export type Shelf = 'reading' | 'waiting' | 'finished';

export const shelfOf = (book: Book): Shelf =>
  book.finishedOn ? 'finished' : book.startedOn ? 'reading' : 'waiting';

// What you logged, day by day

interface Entry {
  date: Day;
  amount: number;
}

const ticked = (items: {doneOn: Day | null}[]): Entry[] =>
  items.flatMap(({doneOn}) => (doneOn ? [{date: doneOn, amount: 1}] : []));

export const entries = {
  lessons: ({courses}: AppData): Entry[] => ticked(courses.flatMap(({lessons}) => lessons)),
  minutes: ({workouts}: AppData): Entry[] => workouts.map(({date, minutes}) => ({date, amount: minutes})),
  steps: ({steps}: AppData): Entry[] => steps.map(({date, count}) => ({date, amount: count})),
  tasks: ({projects}: AppData): Entry[] => ticked(projects.flatMap(({tasks}) => tasks)),
  pages: ({books}: AppData): Entry[] => books.flatMap(({log}) => log.map(({date, pages}) => ({date, amount: pages}))),
};

// The squares on the Today page

export const areas = ['habits', 'study', 'fitness', 'projects', 'books'] as const;
export type Area = (typeof areas)[number];
export type Level = 0 | 1 | 2 | 3 | 4;

export interface Square {
  /** 0 is an empty square. 4 is a full one. */
  level: Level;
  /** What was done that day, in words. */
  text: string;
}

/** The level is how many of the four thresholds the value reaches. */
const levelOf = (value: number, thresholds: [number, number, number, number]): Level =>
  thresholds.filter(threshold => value >= threshold).length as Level;

function tally(entries: Entry[]): Map<Day, number> {
  const totals = new Map<Day, number>();
  for (const {date, amount} of entries) totals.set(date, (totals.get(date) ?? 0) + amount);
  return totals;
}

/** One square per area per day. */
export function squares(data: AppData, days: Day[]): Record<Area, Square[]> {
  const ticks = data.habits.map(habit => ({habit, done: new Set(habit.doneOn)}));
  const lessons = tally(entries.lessons(data));
  const tasks = tally(entries.tasks(data));
  const pages = tally(entries.pages(data));
  const minutes = tally(entries.minutes(data));
  const steps = tally(entries.steps(data));

  const square = (level: Level, text: string): Square => (level ? {level, text} : {level, text: 'nothing logged'});

  return {
    habits: days.map(day => {
      const done = ticks.filter(({done}) => done.has(day)).length;
      const planned = ticks.filter(({habit, done}) => done.has(day) || isPlanned(habit, day)).length;
      return square(planned ? levelOf(done / planned, [0.01, 0.34, 0.67, 1]) : 0, `${done} of ${planned} done`);
    }),
    study: days.map(day => {
      const done = lessons.get(day) ?? 0;
      return square(levelOf(done, [1, 1, 2, 3]), count(done, 'lesson'));
    }),
    fitness: days.map(day => {
      const active = minutes.get(day) ?? 0;
      const walked = steps.get(day) ?? 0;
      const level = Math.max(levelOf(active, [1, 20, 40, 60]), levelOf(walked, [1, 5_000, 7_500, 10_000])) as Level;
      const parts = [active && `${formatNumber(active)} min`, walked && `${formatNumber(walked)} steps`];
      return square(level, parts.filter(Boolean).join(', '));
    }),
    projects: days.map(day => {
      const done = tasks.get(day) ?? 0;
      return square(levelOf(done, [1, 1, 2, 3]), count(done, 'task'));
    }),
    books: days.map(day => {
      const read = pages.get(day) ?? 0;
      return square(levelOf(read, [1, 10, 25, 50]), count(read, 'page'));
    }),
  };
}
