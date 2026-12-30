import {type Change, setHabitDone, setLessonDone, setTaskDone} from './changes';
import {addDays, count, daysBetween, formatNumber, weekStart} from './days';
import {type Area, entries, isPlanned, shelfOf, streak, tasksToday} from './insights';
import type {AppData, Book, Day, Task} from './types';

/** One card in the stack on the Today page. */
export interface Todo {
  id: string;
  area: Area;
  /** What it is, such as "Habit" or "Next lesson". */
  kind: string;
  title: string;
  note: string;
  /** Planned for today. The others are there for when you have time. */
  isPlanned: boolean;
  /** What ticking it changes. A book has none, because you say which page you reached. */
  finish?: Change;
  book?: Book;
}

const isDue = ({due}: Task, today: Day): boolean => due !== null && due <= today;

function lateness(due: Day, today: Day): string {
  const days = daysBetween(due, today);
  return days ? `${count(days, 'day')} late` : 'due today';
}

/** What is left for today: first what is planned, then a next step for everything else you are in the middle of. */
export function todos(data: AppData, today: Day): Todo[] {
  const tasks = tasksToday(data, today).filter(({task}) => !task.doneOn);
  const task = ({project, task}: (typeof tasks)[number], kind: string, note: string, isPlanned: boolean): Todo => ({
    id: `task ${task.id}`,
    area: 'projects',
    kind,
    title: task.name,
    note,
    isPlanned,
    finish: setTaskDone(project.id, task.id, today),
  });

  return [
    ...tasks
      .filter(row => isDue(row.task, today))
      .map(row => task(row, 'Task', `${row.project.name}, ${lateness(row.task.due!, today)}`, true)),
    ...data.habits
      .filter(habit => isPlanned(habit, today) && !habit.doneOn.includes(today))
      .map((habit): Todo => {
        const run = streak(habit, today);
        return {
          id: `habit ${habit.id}`,
          area: 'habits',
          kind: 'Habit',
          title: habit.name,
          note: run ? `${formatNumber(run)} in a row so far` : 'Start a new run today',
          isPlanned: true,
          finish: setHabitDone(habit.id, today, true),
        };
      }),
    ...data.courses.flatMap((course): Todo[] => {
      const next = course.lessons.find(lesson => !lesson.doneOn);
      if (!next || course.lessons.some(lesson => lesson.doneOn === today)) return [];
      return [
        {
          id: `lesson ${next.id}`,
          area: 'study',
          kind: 'Next lesson',
          title: next.name,
          note: `${course.name}, ${course.lessons.indexOf(next) + 1} of ${course.lessons.length}`,
          isPlanned: false,
          finish: setLessonDone(course.id, next.id, today),
        },
      ];
    }),
    ...data.books
      .filter(book => shelfOf(book) === 'reading' && !book.log.some(({date}) => date === today))
      .map(
        (book): Todo => ({
          id: `book ${book.id}`,
          area: 'books',
          kind: 'Reading now',
          title: book.title,
          note: `Page ${formatNumber(book.page)} of ${formatNumber(book.pages)}`,
          isPlanned: false,
          book,
        }),
      ),
    ...data.projects.flatMap(project => {
      const open = tasks.filter(row => row.project === project);
      if (!open.length || open.some(row => isDue(row.task, today))) return [];
      if (project.tasks.some(({doneOn}) => doneOn === today)) return [];
      return [task(open[0], 'Next task', project.name, false)];
    }),
  ];
}

/** The page a book is likely to be on after today: what you usually read in one go. */
export function likelyPage({page, pages, log}: Book): number {
  const recent = log.slice(-7);
  const usual = recent.length ? recent.reduce((sum, entry) => sum + entry.pages, 0) / recent.length : 20;
  return Math.min(pages, page + Math.max(1, Math.round(usual)));
}

/** The headline of the day in three lines. */
export function headline({done, left}: {done: number; left: number}): [string, string, string] {
  const all = `${formatNumber(done)} of ${formatNumber(done + left)}`;
  if (!done && !left) return ['Clear', 'skies for', 'today.'];
  if (!done) return [all, 'done, ready', 'for takeoff.'];
  if (!left) return [count(done, 'thing'), 'done, now', 'cruising.'];
  if (left === 1) return [all, 'done, nearly', 'there.'];
  return [all, 'done and', 'climbing.'];
}

/** This week so far as parts of one sentence: "kept 14 habits", "read 86 pages". */
export function weekInParts(data: AppData, today: Day): string[] {
  const monday = weekStart(today);
  const isThisWeek = (day: Day) => day >= monday && day <= addDays(monday, 6);
  const sum = (kind: keyof typeof entries) =>
    entries[kind](data).reduce((total, {date, amount}) => (isThisWeek(date) ? total + amount : total), 0);
  const habits = data.habits.reduce((total, {doneOn}) => total + doneOn.filter(isThisWeek).length, 0);
  const minutes = sum('minutes');
  const hours = Math.floor(minutes / 60);
  const time = [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
  return [
    habits && `kept ${count(habits, 'habit')}`,
    sum('lessons') && `finished ${count(sum('lessons'), 'lesson')}`,
    minutes && `moved for ${time}`,
    sum('tasks') && `did ${count(sum('tasks'), 'task')}`,
    sum('pages') && `read ${count(sum('pages'), 'page')}`,
  ].filter((part): part is string => Boolean(part));
}

/** "a, b and c". */
export const inOneLine = (parts: string[]): string =>
  parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? '');
