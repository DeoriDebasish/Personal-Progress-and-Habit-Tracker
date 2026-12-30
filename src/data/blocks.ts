import {addDays, count, daysBetween, formatDay, formatNumber, lastDays, weekStart} from './days';
import {type Area, doneCount, entries, isFinished, isPlanned, shelfOf, streak} from './insights';
import type {AppData, Day} from './types';

/** One thing you did on a day. On the Today page it is one paper plane. */
export interface Block {
  id: string;
  area: Area;
  day: Day;
}

export function blocks(data: AppData): Block[] {
  const block = (area: Area, id: string, day: Day): Block => ({id: `${area} ${id} ${day}`, area, day});
  const ticked = (area: Area, items: {id: string; doneOn: Day | null}[]) =>
    items.flatMap(({id, doneOn}) => (doneOn ? [block(area, id, doneOn)] : []));
  return [
    ...data.habits.flatMap(({id, doneOn}) => doneOn.map(day => block('habits', id, day))),
    ...ticked('study', data.courses.flatMap(({lessons}) => lessons)),
    ...data.workouts.map(({id, date}) => block('fitness', id, date)),
    ...data.weights.map(({date}) => block('fitness', 'weight', date)),
    ...data.steps.map(({date}) => block('fitness', 'steps', date)),
    ...ticked('projects', data.projects.flatMap(({tasks}) => tasks)),
    ...data.books.flatMap(({id, log}) => log.map(({date}) => block('books', id, date))),
  ];
}

/** Everything done on one day. */
export interface LoggedDay {
  day: Day;
  blocks: Block[];
  /** Every habit planned for that day was kept. */
  isPerfect: boolean;
}

/** One entry for each day, oldest first. It ends today and goes back to the first thing you logged, but at most so many days. */
export function loggedDays(data: AppData, today: Day, least = 30, most = 365): LoggedDay[] {
  const all = new Map<Day, Block[]>();
  for (const block of blocks(data)) all.set(block.day, [...(all.get(block.day) ?? []), block]);
  const first = [...all.keys()].sort()[0] ?? today;
  const length = Math.min(most, Math.max(least, daysBetween(first, today) + 1));
  return lastDays(today, length).map(day => ({day, blocks: all.get(day) ?? [], isPerfect: isPerfect(data, day, today)}));
}

/** A habit counts from the first day it was done, and today it always counts. */
function isPerfect({habits}: AppData, day: Day, today: Day): boolean {
  const planned = habits.filter(
    habit => isPlanned(habit, day) && (day === today || (habit.doneOn[0] && habit.doneOn[0] <= day)),
  );
  return planned.length > 0 && planned.every(({doneOn}) => doneOn.includes(day));
}

/** How many days in a row have at least one block. Today only counts once it has one. */
export function busyRun(data: AppData, today: Day): number {
  const days = new Set(blocks(data).map(({day}) => day));
  let run = 0;
  for (let day = days.has(today) ? today : addDays(today, -1); days.has(day); day = addDays(day, -1)) run += 1;
  return run;
}

/** "3 habits, 1 lesson, 45 min of exercise". */
export function dayInWords(data: AppData, day: Day): string {
  const sum = (kind: keyof typeof entries) =>
    entries[kind](data).reduce((total, {date, amount}) => (date === day ? total + amount : total), 0);
  const habits = data.habits.filter(({doneOn}) => doneOn.includes(day)).length;
  const [lessons, minutes, steps, tasks, pages] = (['lessons', 'minutes', 'steps', 'tasks', 'pages'] as const).map(sum);
  const weight = data.weights.find(({date}) => date === day);
  const parts = [
    habits && count(habits, 'habit'),
    lessons && count(lessons, 'lesson'),
    minutes && `${formatNumber(minutes)} min of exercise`,
    steps && `${formatNumber(steps)} steps`,
    weight && `${formatNumber(weight.kg)} kg`,
    tasks && count(tasks, 'task'),
    pages && count(pages, 'page'),
  ];
  return parts.filter(Boolean).join(', ') || 'Nothing logged';
}

/** Short true facts for the handwritten notes, the one about today first. */
export function notes(data: AppData, today: Day): string[] {
  const all = blocks(data);
  const now = all.filter(({day}) => day === today).length;
  const planned = data.habits.filter(habit => isPlanned(habit, today));
  const left = planned.filter(({doneOn}) => !doneOn.includes(today)).length;

  const facts: string[] = [];
  if (planned.length && !left) facts.push('every habit kept today');
  else if (left) facts.push(`${count(left, 'habit')} to go today`);

  const monday = weekStart(today);
  const week = all.filter(({day}) => day >= monday).length;
  if (week > now) facts.push(`${count(week, 'thing')} done this week`);

  const [best] = data.habits.map(habit => ({name: habit.name, run: streak(habit, today)})).sort((a, b) => b.run - a.run);
  if (best?.run > 2) facts.push(`${best.name}: ${formatNumber(best.run)} in a row`);

  const totals = new Map<Day, number>();
  for (const {day} of all) totals.set(day, (totals.get(day) ?? 0) + 1);
  const [fullest] = [...totals].sort((a, b) => b[1] - a[1]);
  if (fullest?.[1] > 3 && fullest[0] !== today) facts.push(`your best day: ${formatNumber(fullest[1])} things on ${formatDay(fullest[0])}`);

  const [nearest] = data.courses
    .filter(({lessons}) => lessons.length && !isFinished(lessons))
    .map(({name, lessons}) => ({name, left: lessons.length - doneCount(lessons)}))
    .sort((a, b) => a.left - b.left);
  if (nearest) facts.push(`${count(nearest.left, 'lesson')} left in ${nearest.name}`);

  const book = data.books.find(item => shelfOf(item) === 'reading');
  if (book) facts.push(`${count(book.pages - book.page, 'page')} left in ${book.title}`);

  return facts;
}
